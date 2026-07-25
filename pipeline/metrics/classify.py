"""역 유형 분류 (SPEC M3).

토요일지수를 의미 기준(1.0 = 토요일과 평일이 같음)으로 구간화한다.
실측 분포는 주거형에 74%가 쏠린다 — "서울은 압도적으로 평일의 도시"라는
사실의 반영이며, 범례에 실제 분위 경계를 함께 표시해 보완한다 (SPEC §5, D-10).
"""

import pandas as pd

# (상한, 유형) — 낮은 쪽부터
_BOUNDS = [
    (0.55, "업무·산업형"),
    (0.85, "주거형"),
    (1.15, "도심혼합형"),
    (1.60, "상권형"),
]
STATION_TYPES = [name for _, name in _BOUNDS] + ["여가·관광형"]


def classify_station(sat_index: float) -> str:
    """토요일지수로 역 유형을 정한다."""
    for upper, name in _BOUNDS:
        if sat_index < upper:
            return name
    return STATION_TYPES[-1]


def classify_all(sat_index: "pd.Series[float]") -> "pd.Series[str]":
    """역별 토요일지수 시리즈를 유형으로 바꾼다."""
    return sat_index.map(classify_station)
