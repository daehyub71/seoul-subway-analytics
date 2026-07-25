"""요일지수 (SPEC M1, M2, M4).

요일 대푯값은 평균이 아니라 **중앙값**을 쓴다. 특정일의 행사·사고 같은 단발
이상치에 흔들리지 않기 위해서다. 비평일(공휴일·근로자의날)은 미리 제외한다.
"""

import pandas as pd

from pipeline.calendar import exclude_holidays

DOW_NAMES = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
WEEKDAYS = ["mon", "tue", "wed", "thu", "fri"]
MIDWEEK = ["tue", "wed", "thu"]
INDEX_COLUMNS = ["sat", "sun", "mon", "fri"]


def dow_profile(daily: pd.DataFrame) -> pd.DataFrame:
    """역 × 요일 통행량 중앙값. 7개 요일이 모두 관측된 역만 남긴다."""
    df = exclude_holidays(daily)
    df = df.assign(dow=df["date"].dt.weekday)
    profile = (
        df.groupby(["station", "dow"])["total"]
        .median()
        .unstack("dow")
        .reindex(columns=range(len(DOW_NAMES)))
    )
    profile.columns = pd.Index(DOW_NAMES)
    return profile.dropna()


def dow_indices(profile: pd.DataFrame) -> pd.DataFrame:
    """요일 프로파일을 지수로 바꾼다.

    주말 지수는 평일 5일 중앙값의 평균을, 월·금 지수는 화·수·목 평균을 기준으로 한다.
    월·금을 화수목에 견주는 이유는 주 초·주 말의 편차를 그 자체로 보기 위해서다.
    """
    weekday_base = profile[WEEKDAYS].mean(axis=1)
    midweek_base = profile[MIDWEEK].mean(axis=1)
    return pd.DataFrame(
        {
            "weekday_base": weekday_base,
            "sat": profile["sat"] / weekday_base,
            "sun": profile["sun"] / weekday_base,
            "mon": profile["mon"] / midweek_base,
            "fri": profile["fri"] / midweek_base,
        }
    )


def dow_shift(base: pd.DataFrame, current: pd.DataFrame) -> pd.DataFrame:
    """두 기간의 요일지수 차이 (M4). 양 기간 모두 관측된 역만 비교한다."""
    common = base.index.intersection(current.index)
    shift = current.loc[common, INDEX_COLUMNS] - base.loc[common, INDEX_COLUMNS]
    shift.columns = pd.Index([f"d_{c}" for c in INDEX_COLUMNS])
    return shift.join(base.loc[common, INDEX_COLUMNS].add_prefix("base_")).join(
        current.loc[common, INDEX_COLUMNS].add_prefix("now_")
    )
