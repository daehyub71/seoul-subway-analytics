"""파이프라인 진입점 (F6.1).

M1 시점에서는 원본을 읽어 역-일자 단위 정규화 테이블을 만들고 요약을 보고한다.
JSON 산출은 M2에서 붙인다.

    python -m pipeline.main
"""

import argparse
import logging
import time
from dataclasses import dataclass
from pathlib import Path

import pandas as pd

from pipeline import paths
from pipeline.aggregate import aggregate_station_daily, station_lines, weekday_daily_mean
from pipeline.did.report import build_did_payload
from pipeline.export import ExportResult, build_payloads, write_payloads
from pipeline.io.coords import CoordJoin, join_coords
from pipeline.io.loader import load_card_data
from pipeline.region import NON_METRO_STATIONS, filter_metro

logger = logging.getLogger("pipeline")


@dataclass(frozen=True)
class NormalizedData:
    """이후 모든 분석의 단일 출처가 되는 중간 산출물."""

    daily: pd.DataFrame
    lines: dict[str, list[str]]
    coords: CoordJoin
    source_rows: int


def build(files: list[Path] | None = None) -> NormalizedData:
    """원본 CSV를 읽어 역-일자 단위 정규화 테이블을 만든다.

    권역 필터(R9)는 여기서 적용하지 않는다. 이 테이블은 손실 없는 단일 출처로 두고,
    분석 모집단 한정은 지표 산출 단계에서 한다.
    """
    raw = load_card_data(files)
    daily = aggregate_station_daily(raw)
    return NormalizedData(
        daily=daily,
        lines=station_lines(raw),
        coords=join_coords(daily["station"].unique()),
        source_rows=len(raw),
    )


def export(data: NormalizedData) -> ExportResult:
    """수도권으로 한정한 뒤 사전집계 JSON을 산출한다."""
    metro = filter_metro(data.daily)
    payloads = build_payloads(
        daily=metro,
        lines=data.lines,
        coords=data.coords.found,
        missing_coords=data.coords.missing,
        excluded_stations=sorted(NON_METRO_STATIONS),
    )
    payloads["did_uisinseol"] = build_did_payload(metro, data.coords.found)
    return write_payloads(payloads, paths.OUTPUT_DIR)


def report(data: NormalizedData, elapsed: float) -> str:
    """실행 요약을 사람이 읽을 수 있는 형태로 만든다."""
    daily, means = data.daily, weekday_daily_mean(data.daily)
    lines = [
        "=== 파이프라인 요약 ===",
        f"원본 행         {data.source_rows:,}",
        f"역-일자 행      {len(daily):,}",
        f"역 수           {daily['station'].nunique():,}",
        f"노선 수         {len({ln for lns in data.lines.values() for ln in lns}):,}",
        f"기간            {daily['date'].min():%Y-%m-%d} ~ {daily['date'].max():%Y-%m-%d}",
        f"좌표 매칭       {len(data.coords.found):,} / 미매칭 {len(data.coords.missing):,}",
        f"평일 5천명 이상 {int((means >= 5000).sum()):,}개 역",
        f"실행 시간       {elapsed:.1f}초",
    ]
    if data.coords.missing:
        lines.append("미매칭 역: " + ", ".join(data.coords.missing))
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="서울 지하철 승하차 데이터 파이프라인")
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="원본 파일 중 앞에서 N개만 처리 (개발용)",
    )
    parser.add_argument(
        "--no-export",
        action="store_true",
        help="JSON 산출 없이 요약만 출력",
    )
    args = parser.parse_args()

    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    files = paths.card_files()
    if args.limit is not None:
        files = files[: args.limit]

    started = time.perf_counter()
    data = build(files)
    summary = report(data, time.perf_counter() - started)

    if not args.no_export:
        result = export(data)
        total = sum(result.files.values())
        lines = [f"  {name}.json {size / 1024:>8,.0f} KB" for name, size in result.files.items()]
        summary += "\n=== 산출 JSON ===\n" + "\n".join(lines)
        summary += f"\n  합계          {total / 1024:>8,.0f} KB"
        summary += f"\n  수록 역 {result.station_count} · 비교 가능 역 {result.compared_count}"

    print(summary)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
