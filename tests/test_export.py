"""산출 JSON 골든 테스트 (T5).

SPEC §2의 검증 수치를 파이프라인이 재현하는지 고정한다. 여기서 값이 흔들리면
파이프라인 어딘가가 바뀐 것이므로, 먼저 원인을 확인하고 SPEC을 갱신해야 한다.
"""

from typing import Any

import pytest

from pipeline.export import build_payloads
from pipeline.main import build
from pipeline.region import NON_METRO_STATIONS, filter_metro


@pytest.fixture(scope="module")
def payloads() -> dict[str, dict[str, Any]]:
    data = build()
    return build_payloads(
        daily=filter_metro(data.daily),
        lines=data.lines,
        coords=data.coords.found,
        missing_coords=data.coords.missing,
        excluded_stations=sorted(NON_METRO_STATIONS),
    )


def test_station_count(payloads: dict[str, Any]) -> None:
    assert payloads["meta"]["counts"]["stations"] == 459
    assert payloads["meta"]["counts"]["compared"] == 426


def test_saturday_index_range(payloads: dict[str, Any]) -> None:
    """SPEC §2.1 — 토요일지수 0.32 ~ 4.74."""
    sat = [row["sat"] for row in payloads["stations"]["stations"]]
    assert min(sat) == pytest.approx(0.320, abs=0.005)
    assert max(sat) == pytest.approx(4.741, abs=0.005)


def test_station_type_distribution(payloads: dict[str, Any]) -> None:
    """SPEC §5 — 평일 우위형에 크게 쏠린다는 사실 자체를 고정한다."""
    counts: dict[str, int] = {}
    for row in payloads["stations"]["stations"]:
        counts[row["type"]] = counts.get(row["type"], 0) + 1
    assert counts == {
        "평일 집중형": 36,
        "평일 우위형": 328,
        "요일 균형형": 81,
        "주말 우위형": 12,
        "주말 집중형": 2,
    }


def _median(values: list[float]) -> float:
    ordered = sorted(values)
    mid = len(ordered) // 2
    return ordered[mid] if len(ordered) % 2 else (ordered[mid - 1] + ordered[mid]) / 2


@pytest.mark.parametrize(
    ("column", "expected"),
    [("d_mon", -0.0103), ("d_fri", -0.0103), ("d_sat", -0.0080), ("d_sun", -0.0015)],
)
def test_weekday_shift_medians(
    payloads: dict[str, Any], column: str, expected: float
) -> None:
    """SPEC §2.3 — 2019 상반기 대비 2026 상반기 Δ요일지수."""
    values = [row[column] for row in payloads["weekday_shift"]["stations"]]
    assert _median(values) == pytest.approx(expected, abs=0.001)


def test_monday_decline_is_consistent(payloads: dict[str, Any]) -> None:
    """발견 1 — 크기는 작아도 방향이 전역적으로 일관되어야 한다."""
    values = [row["d_mon"] for row in payloads["weekday_shift"]["stations"]]
    declined = sum(1 for v in values if v < 0) / len(values)
    assert declined > 0.80, f"월요일 하락 역 비율이 {declined:.1%}로 떨어졌다"


def test_leisure_stations_gained_on_friday(payloads: dict[str, Any]) -> None:
    """발견 3 — 여가 거점의 금요일 강화."""
    rows = {row["name"]: row for row in payloads["weekday_shift"]["stations"]}
    assert rows["올림픽공원"]["d_fri"] > 0.4
    assert rows["경마공원"]["d_fri"] > 0.4


def test_university_stations_all_declined_on_friday(payloads: dict[str, Any]) -> None:
    """발견 2 — 크기는 작지만 대학 인접역은 모두 하락한다."""
    universities = ["이대", "한양대", "안암", "신촌", "서울대입구", "고려대", "인하대"]
    rows = {row["name"]: row for row in payloads["weekday_shift"]["stations"]}
    rising = [name for name in universities if rows[name]["d_fri"] >= 0]
    assert not rising, f"금요일지수가 오른 대학역: {rising}"


def test_missing_values_are_null_not_zero(payloads: dict[str, Any]) -> None:
    """PLAN §3 — 결측을 0으로 대체하지 않는다."""
    series = payloads["station_monthly"]["series"]
    has_null = any(None in values for values in series.values())
    assert has_null, "개통 전 구간이 null이 아니라 0으로 채워졌을 수 있다"


def test_every_slug_is_ascii(payloads: dict[str, Any]) -> None:
    for row in payloads["stations"]["stations"]:
        assert row["id"].isascii() and row["id"]


def test_meta_records_exclusions(payloads: dict[str, Any]) -> None:
    excluded = payloads["meta"]["excluded"]
    assert "천안" in excluded["non_metro"]
    assert excluded["missing_coords"] == ["초성리"]
