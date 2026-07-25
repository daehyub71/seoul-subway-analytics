"""회복률 (SPEC M6).

계절성을 없애기 위해 같은 달끼리 비교한다. 비평일은 양쪽 기간에서 모두 제외해
연도별 공휴일 위치 차이가 결과를 흔들지 않게 한다.
"""

from collections.abc import Iterable

import pandas as pd

from pipeline.calendar import exclude_holidays


def _daily_mean(daily: pd.DataFrame, year: int, months: Iterable[int]) -> "pd.Series[float]":
    window = daily[(daily["date"].dt.year == year) & (daily["date"].dt.month.isin(list(months)))]
    mean: pd.Series[float] = window.groupby("station")["total"].mean()
    return mean


def recovery_rate(
    daily: pd.DataFrame,
    base_year: int,
    current_year: int,
    months: Iterable[int],
) -> "pd.Series[float]":
    """기준 연도 동월 대비 현재 연도의 일평균 통행량 비율."""
    df = exclude_holidays(daily)
    month_list = list(months)
    base = _daily_mean(df, base_year, month_list)
    current = _daily_mean(df, current_year, month_list)
    common = base.index.intersection(current.index)
    rate: pd.Series[float] = current.loc[common] / base.loc[common]
    return rate
