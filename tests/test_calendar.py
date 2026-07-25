"""공휴일 테이블 테스트 (SPEC R7 / T6).

테이블은 수기 작성이므로 오류 위험이 있다(PLAN R-6). 실제 통행량으로 양방향
교차 검증한다 — 테이블의 항목이 실제로 급감을 보이는지, 그리고 테이블에 없는데
급감한 평일이 있는지.
"""

import datetime as dt

import pandas as pd
import pytest

from pipeline.calendar import HOLIDAYS, exclude_holidays, is_holiday
from pipeline.main import build
from pipeline.region import filter_metro

WINDOW_DAYS = 28


@pytest.fixture(scope="module")
def weekday_ratio() -> pd.DataFrame:
    """평일별 '같은 요일 전후 4주 중앙값 대비 통행량 비율'."""
    daily = filter_metro(build().daily)
    total = daily.groupby("date")["total"].sum().sort_index()

    df = pd.DataFrame({"total": total})
    df["dow"] = df.index.dayofweek
    ratios = {}
    for day, row in df.iterrows():
        same_dow = df[(df["dow"] == row["dow"]) & (abs((df.index - day).days) <= WINDOW_DAYS)]
        ratios[day] = row["total"] / same_dow["total"].median()
    df["ratio"] = pd.Series(ratios)
    return df[df["dow"] <= 4]


@pytest.mark.parametrize(
    "day",
    [
        dt.date(2026, 2, 17),  # 설날
        dt.date(2026, 3, 2),  # 삼일절 대체
        dt.date(2025, 5, 6),  # 어린이날·부처님오신날 겹침 대체
        dt.date(2020, 8, 17),  # 임시공휴일
        dt.date(2024, 10, 1),  # 국군의날 임시공휴일
        dt.date(2022, 6, 1),  # 지방선거
        dt.date(2019, 5, 1),  # 근로자의날
    ],
)
def test_known_holidays_are_listed(day: dt.date) -> None:
    assert is_holiday(day)


@pytest.mark.parametrize("day", [dt.date(2026, 6, 10), dt.date(2019, 11, 5)])
def test_ordinary_weekdays_are_not_holidays(day: dt.date) -> None:
    assert not is_holiday(day)


def test_table_covers_the_whole_data_period() -> None:
    years = {d.year for d in HOLIDAYS}
    assert years >= set(range(2015, 2027))


def test_every_listed_weekday_shows_a_traffic_drop(weekday_ratio: pd.DataFrame) -> None:
    """테이블의 평일 항목은 모두 실제로 통행량이 눈에 띄게 줄어야 한다."""
    listed = weekday_ratio[[is_holiday(d.date()) for d in weekday_ratio.index]]
    suspicious = listed[listed["ratio"] > 0.85]
    assert suspicious.empty, (
        "공휴일로 등록했으나 통행량이 정상인 날 — 날짜가 틀렸을 수 있다:\n"
        f"{suspicious['ratio'].round(2).to_string()}"
    )


def test_no_unexplained_weekday_slump(weekday_ratio: pd.DataFrame) -> None:
    """급감했는데 테이블에 없는 평일이 있으면 공휴일을 빠뜨린 것이다."""
    unlisted = weekday_ratio[[not is_holiday(d.date()) for d in weekday_ratio.index]]
    missed = unlisted[unlisted["ratio"] < 0.55]
    assert missed.empty, (
        "통행량이 급감했는데 공휴일 테이블에 없는 평일:\n"
        f"{missed['ratio'].round(2).to_string()}"
    )


def test_exclude_holidays_drops_listed_dates() -> None:
    df = pd.DataFrame(
        {
            "date": pd.to_datetime(["20260101", "20260105", "20260216"]),
            "total": [1, 2, 3],
        }
    )
    kept = exclude_holidays(df)
    assert list(kept["date"]) == [pd.Timestamp("2026-01-05")]
