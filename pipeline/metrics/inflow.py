"""순유입률 (SPEC M5).

**보조 지표다.** 일별 총계에서는 왕복 통행이 하루 안에 상쇄되어 신호가 약하다
(평일 중앙값 -0.009, 사분위 -0.028~+0.010). 노출할 때는 항상 주의 문구를 함께 둔다.
"""

import pandas as pd

from pipeline.calendar import exclude_holidays


def net_inflow_rate(daily: pd.DataFrame, weekday_only: bool = True) -> "pd.Series[float]":
    """(하차 - 승차) / (하차 + 승차)."""
    df = exclude_holidays(daily)
    if weekday_only:
        df = df[df["date"].dt.weekday <= 4]
    agg = df.groupby("station")[["boarding", "alighting"]].sum()
    total = agg["boarding"] + agg["alighting"]
    rate: pd.Series[float] = (agg["alighting"] - agg["boarding"]) / total
    return rate
