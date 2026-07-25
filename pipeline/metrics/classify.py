"""역 유형 분류 (SPEC M3).

토요일지수를 의미 기준(1.0 = 토요일과 평일이 같음)으로 구간화한다.

**유형명은 토지이용이 아니라 측정 내용을 가리킨다.** 지수는 "토요일 통행량이
평일 대비 얼마인가"일 뿐이어서 토지이용으로 이름 붙이면 과잉 주장이 된다 —
강남(0.72)이 "평일 우위형"으로 분류되던 문제가 그것이다 (U6, 2026-07-25).

실측 분포는 평일 우위형에 71%가 쏠린다 — "서울은 압도적으로 평일의 도시"라는
사실의 반영이며, 범례에 실제 분위 경계를 함께 표시해 보완한다 (SPEC §5, D-10).
"""

import pandas as pd

# (상한, 유형) — 낮은 쪽부터
_BOUNDS = [
    (0.55, "평일 집중형"),
    (0.85, "평일 우위형"),
    (1.15, "요일 균형형"),
    (1.60, "주말 우위형"),
]
STATION_TYPES = [name for _, name in _BOUNDS] + ["주말 집중형"]


def classify_station(sat_index: float) -> str:
    """토요일지수로 역 유형을 정한다."""
    for upper, name in _BOUNDS:
        if sat_index < upper:
            return name
    return STATION_TYPES[-1]


def classify_all(sat_index: "pd.Series[float]") -> "pd.Series[str]":
    """역별 토요일지수 시리즈를 유형으로 바꾼다."""
    return sat_index.map(classify_station)
