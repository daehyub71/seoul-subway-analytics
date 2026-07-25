"""역-일자 단위 집계 (SPEC R3, R8).

**집계 단위는 (정규화 역명, 날짜)다.** 환승역은 노선 수만큼 행이 나뉘어 있으므로
반드시 합산한 뒤 지표를 계산한다. 합산을 누락하면 서로 규모가 다른 노선 행이
섞여 통계가 요동친다 (SPEC §3.3 Q3).

관측이 없는 날짜에 0 행을 만들지 않는다. 신설역의 개통 전 구간을 0으로 채우면
개통 효과가 과대 추정된다 (PLAN §3).
"""

import pandas as pd

WEEKDAY_MAX = 4  # 월(0) ~ 금(4)


def aggregate_station_daily(df: pd.DataFrame) -> pd.DataFrame:
    """노선별 행을 역-일자 단위로 합산한다."""
    daily = (
        df.groupby(["station", "date"], as_index=False)[["boarding", "alighting"]]
        .sum()
        .sort_values(["station", "date"], ignore_index=True)
    )
    daily["total"] = daily["boarding"] + daily["alighting"]
    return daily


def station_lines(df: pd.DataFrame) -> dict[str, list[str]]:
    """역별 소속 노선 목록을 만든다."""
    grouped = df.groupby("station")["line"].unique()
    return {str(station): sorted(lines) for station, lines in grouped.items()}


def weekday_daily_mean(daily: pd.DataFrame) -> "pd.Series[float]":
    """역별 평일 일평균 통행량."""
    weekdays = daily[daily["date"].dt.weekday <= WEEKDAY_MAX]
    result: pd.Series[float] = weekdays.groupby("station")["total"].mean()
    return result


def filter_min_volume(daily: pd.DataFrame, threshold: int = 5000) -> pd.DataFrame:
    """평일 일평균이 기준 미만인 역을 제외한다 (SPEC §5 최소 규모 필터)."""
    means = weekday_daily_mean(daily)
    kept = means[means >= threshold].index
    return daily[daily["station"].isin(kept)].reset_index(drop=True)
