"""지표 계산 테스트 (SPEC M1~M6)."""

import pandas as pd
import pytest

from pipeline.metrics.classify import STATION_TYPES, classify_station
from pipeline.metrics.dow import dow_indices, dow_profile
from pipeline.metrics.inflow import net_inflow_rate
from pipeline.metrics.recovery import recovery_rate


def make_daily(rows: list[tuple[str, str, int, int]]) -> pd.DataFrame:
    df = pd.DataFrame(rows, columns=["station", "date", "boarding", "alighting"])
    df["date"] = pd.to_datetime(df["date"])
    df["total"] = df["boarding"] + df["alighting"]
    return df


@pytest.fixture
def two_weeks() -> pd.DataFrame:
    """2026-06-01(월) ~ 06-14(일), 평일 100 / 토 50 / 일 40 인 역."""
    rows = []
    for day in pd.date_range("2026-06-01", "2026-06-14"):
        value = {5: 50, 6: 40}.get(day.weekday(), 100)
        rows.append(("테스트역", day.strftime("%Y%m%d"), value, value))
    return make_daily(rows)


def test_dow_profile_uses_median_per_weekday(two_weeks: pd.DataFrame) -> None:
    profile = dow_profile(two_weeks)
    assert profile.loc["테스트역", "mon"] == 200
    assert profile.loc["테스트역", "sat"] == 100
    assert profile.loc["테스트역", "sun"] == 80


def test_dow_profile_excludes_holidays() -> None:
    """2026-06-03은 지방선거 공휴일이다. 수요일 중앙값에 들어가면 안 된다."""
    days = pd.date_range("2026-06-01", "2026-06-30")
    rows = [("역", d.strftime("%Y%m%d"), 100, 100) for d in days]
    rows = [(s, d, 1, 1) if d == "20260603" else (s, d, b, a) for s, d, b, a in rows]
    profile = dow_profile(make_daily(rows))
    assert profile.loc["역", "wed"] == 200


def test_dow_indices_normalize_against_weekday_mean(two_weeks: pd.DataFrame) -> None:
    idx = dow_indices(dow_profile(two_weeks))
    assert idx.loc["테스트역", "sat"] == pytest.approx(0.5)
    assert idx.loc["테스트역", "sun"] == pytest.approx(0.4)
    assert idx.loc["테스트역", "mon"] == pytest.approx(1.0)
    assert idx.loc["테스트역", "weekday_base"] == pytest.approx(200.0)


def test_dow_indices_use_midweek_base_for_weekday_slots() -> None:
    """월·금 지수는 화·수·목 평균을 기준으로 한다 (M2)."""
    rows = []
    for day in pd.date_range("2026-06-01", "2026-06-28"):
        value = {0: 80, 4: 120}.get(day.weekday(), 100)
        rows.append(("역", day.strftime("%Y%m%d"), value, 0))
    idx = dow_indices(dow_profile(make_daily(rows)))
    assert idx.loc["역", "mon"] == pytest.approx(0.8)
    assert idx.loc["역", "fri"] == pytest.approx(1.2)


def test_dow_profile_drops_stations_missing_a_weekday() -> None:
    partial = make_daily([("역", "20260601", 10, 10), ("역", "20260602", 10, 10)])
    assert dow_profile(partial).empty


@pytest.mark.parametrize(
    ("sat_index", "expected"),
    [
        (0.34, "평일 집중형"),
        (0.54, "평일 집중형"),
        (0.55, "평일 우위형"),
        (0.84, "평일 우위형"),
        (0.85, "요일 균형형"),
        (1.14, "요일 균형형"),
        (1.15, "주말 우위형"),
        (1.59, "주말 우위형"),
        (1.60, "주말 집중형"),
        (4.78, "주말 집중형"),
    ],
)
def test_classify_station_boundaries(sat_index: float, expected: str) -> None:
    assert classify_station(sat_index) == expected


def test_station_types_are_ordered_low_to_high() -> None:
    assert STATION_TYPES[0] == "평일 집중형"
    assert STATION_TYPES[-1] == "주말 집중형"


def test_net_inflow_rate() -> None:
    daily = make_daily([("역", "20260601", 100, 150), ("역", "20260602", 100, 150)])
    assert net_inflow_rate(daily)["역"] == pytest.approx(0.2)


def test_net_inflow_rate_is_zero_when_balanced() -> None:
    daily = make_daily([("역", "20260601", 100, 100)])
    assert net_inflow_rate(daily)["역"] == pytest.approx(0.0)


def test_recovery_rate_compares_same_months() -> None:
    rows = [("역", d.strftime("%Y%m%d"), 50, 50) for d in pd.date_range("2019-01-01", "2019-06-30")]
    later = pd.date_range("2026-01-01", "2026-06-30")
    rows += [("역", d.strftime("%Y%m%d"), 25, 25) for d in later]
    rate = recovery_rate(make_daily(rows), base_year=2019, current_year=2026, months=range(1, 7))
    assert rate["역"] == pytest.approx(0.5, abs=0.02)
