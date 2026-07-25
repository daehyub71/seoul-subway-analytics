"""사전집계 JSON 산출 (F6.1, SPEC §7.2).

프론트엔드가 소비하는 유일한 경계 산출물이다. 원본 데이터는 브라우저로 보내지
않는다. `meta.json`의 갱신일은 벽시계가 아니라 **데이터의 마지막 날짜**를 쓴다 —
같은 입력이면 같은 출력이 나와야 하기 때문이다 (N5 재현성).
"""

import json
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pandas as pd

from pipeline import schema
from pipeline.aggregate import filter_min_volume
from pipeline.metrics.classify import classify_station
from pipeline.metrics.dow import DOW_NAMES, dow_indices, dow_profile, dow_shift
from pipeline.metrics.inflow import net_inflow_rate
from pipeline.metrics.recovery import recovery_rate
from pipeline.slug import make_slug_map

BASE_YEAR = 2019
CURRENT_YEAR = 2026
MONTHS = range(1, 7)
MIN_VOLUME = 5000


@dataclass(frozen=True)
class ExportResult:
    """산출 결과 요약."""

    files: dict[str, int]
    station_count: int
    compared_count: int


def _round(value: Any, digits: int = 4) -> float | None:
    """결측은 0으로 대체하지 않고 null로 내보낸다 (PLAN §3)."""
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return None
    return round(float(value), digits)


def _period(daily: pd.DataFrame, year: int) -> pd.DataFrame:
    window = daily[(daily["date"].dt.year == year) & (daily["date"].dt.month.isin(list(MONTHS)))]
    return filter_min_volume(window, MIN_VOLUME)


def build_payloads(
    daily: pd.DataFrame,
    lines: dict[str, list[str]],
    coords: dict[str, tuple[float, float]],
    missing_coords: list[str],
    excluded_stations: list[str],
) -> dict[str, dict[str, Any]]:
    """산출 JSON 5종을 만든다."""
    current = _period(daily, CURRENT_YEAR)
    indices = dow_indices(dow_profile(current))
    base_indices = dow_indices(dow_profile(_period(daily, BASE_YEAR)))
    shift = dow_shift(base_indices, indices)
    recovery = recovery_rate(daily, BASE_YEAR, CURRENT_YEAR, MONTHS)
    inflow = net_inflow_rate(current)

    stations = sorted(indices.index)
    slugs = make_slug_map(stations)

    station_rows = []
    for name in stations:
        point = coords.get(name)
        row = indices.loc[name]
        station_rows.append(
            {
                "id": slugs[name],
                "name": name,
                "lines": lines.get(name, []),
                "lat": _round(point[0], 6) if point else None,
                "lng": _round(point[1], 6) if point else None,
                "type": classify_station(float(row["sat"])),
                "sat": _round(row["sat"]),
                "sun": _round(row["sun"]),
                "mon": _round(row["mon"]),
                "fri": _round(row["fri"]),
                "weekday_avg": _round(row["weekday_base"], 0),
                "recovery": _round(recovery.get(name)),
                "inflow": _round(inflow.get(name)),
            }
        )

    # 월별 시계열 — 전 기간
    monthly = daily.assign(month=daily["date"].dt.strftime("%Y%m"))
    monthly = monthly.groupby(["station", "month"])["total"].sum().unstack("month")
    monthly = monthly.reindex(index=stations)
    months = [str(c) for c in monthly.columns]

    # 요일 프로파일 — 연도별
    by_year = daily.assign(year=daily["date"].dt.year)
    dow_rows: dict[str, list[float | None]] = {}
    years = sorted(by_year["year"].unique().tolist())
    profiles = {year: dow_profile(by_year[by_year["year"] == year]) for year in years}
    for name in stations:
        flat: list[float | None] = []
        for year in years:
            profile = profiles[year]
            if name in profile.index:
                flat.extend(_round(profile.loc[name, col], 0) for col in DOW_NAMES)
            else:
                flat.extend([None] * len(DOW_NAMES))
        dow_rows[slugs[name]] = flat

    shift_rows = [
        {
            "id": slugs[name],
            "name": name,
            **{col: _round(shift.loc[name, col]) for col in shift.columns},
        }
        for name in shift.index
    ]

    return {
        "stations": {"schema_version": schema.SCHEMA_VERSION, "stations": station_rows},
        "station_monthly": {
            "schema_version": schema.SCHEMA_VERSION,
            "months": months,
            "series": {
                slugs[name]: [_round(v, 0) for v in monthly.loc[name]] for name in stations
            },
        },
        "station_dow": {
            "schema_version": schema.SCHEMA_VERSION,
            "years": [str(y) for y in years],
            "dow": DOW_NAMES,
            "series": dow_rows,
        },
        "weekday_shift": {"schema_version": schema.SCHEMA_VERSION, "stations": shift_rows},
        "meta": {
            "schema_version": schema.SCHEMA_VERSION,
            "source": "서울열린데이터광장 — 지하철 역별 일별 승하차 인원 (교통카드 기준)",
            "period": {
                "from": f"{daily['date'].min():%Y-%m-%d}",
                "to": f"{daily['date'].max():%Y-%m-%d}",
                "base_year": BASE_YEAR,
                "current_year": CURRENT_YEAR,
                "months": list(MONTHS),
            },
            "counts": {
                "stations": len(station_rows),
                "compared": len(shift_rows),
                "min_weekday_volume": MIN_VOLUME,
            },
            "excluded": {
                "non_metro": sorted(excluded_stations),
                "missing_coords": sorted(missing_coords),
            },
            "notes": {
                "transfer": "환승역은 노선을 합산한 역 단위 값이다",
                "holidays": "요일지수는 공휴일·대체·임시공휴일·근로자의날을 제외하고 계산했다",
                "inflow": "순유입률은 신호가 약한 보조 지표다 (평일 중앙값 −0.009)",
            },
        },
    }


def write_payloads(payloads: dict[str, dict[str, Any]], output_dir: Path) -> ExportResult:
    """검증을 통과한 payload만 파일로 쓴다."""
    schema.validate_stations(payloads["stations"])
    schema.validate_series(payloads["station_monthly"], "months")
    schema.validate_series(payloads["station_dow"], "years", stride=len(DOW_NAMES))
    schema.validate_shift(payloads["weekday_shift"])
    schema.validate_meta(payloads["meta"])
    for name, payload in payloads.items():
        if name.startswith("did_"):
            schema.validate_did(payload)

    output_dir.mkdir(parents=True, exist_ok=True)
    sizes = {}
    for name, payload in payloads.items():
        path = output_dir / f"{name}.json"
        path.write_text(
            json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        sizes[name] = path.stat().st_size

    return ExportResult(
        files=sizes,
        station_count=len(payloads["stations"]["stations"]),
        compared_count=len(payloads["weekday_shift"]["stations"]),
    )
