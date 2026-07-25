"""처치군·대조군 선정 (SPEC M7, F3.2).

우이신설선(2017-09-02) 개통을 자연실험으로 본다. 코로나 오염을 피하기 위해
분석 구간은 2015-01 ~ 2019-12로 한정한다 (사전 32개월 / 사후 28개월).

- **처치군**: 신설역에서 반경 R 이내에 있던 **기존역**. 새 노선이 나란히 달리며
  같은 수요를 두고 경쟁한다.
- **대조군**: 신설역에서 멀고(기본 4km 이상) 사전기간 규모가 처치군과 비슷한 역.
- **환승 접점역**: 기존 노선과 우이신설선이 만나는 역. 수요를 뺏기는 쪽이 아니라
  받는 쪽이므로 처치군과 분리해 따로 본다.
"""

import datetime as dt
import math
from dataclasses import dataclass

import pandas as pd

OPENING = dt.date(2017, 9, 2)
WINDOW_START = dt.date(2015, 1, 1)
WINDOW_END = dt.date(2019, 12, 31)

# 순수 신설역 (개통과 함께 처음 생긴 역)
NEW_STATIONS = [
    "북한산우이", "솔밭공원", "4.19민주묘지", "가오리", "화계",
    "삼양", "삼양사거리", "솔샘", "북한산보국문", "정릉",
]
# 기존 노선과 만나는 접점역
TRANSFER_STATIONS = ["성신여대입구", "보문", "신설동"]

DEFAULT_TREAT_RADIUS_KM = 1.2
CONTROL_MIN_DISTANCE_KM = 4.0
CONTROL_SIZE_TOLERANCE = (0.6, 1.4)
EARTH_RADIUS_KM = 6371.0


@dataclass(frozen=True)
class Groups:
    """DiD 그룹 구성."""

    treated: list[str]
    control: list[str]
    transfer: list[str]
    radius_km: float
    distances: dict[str, float]


def haversine_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    """두 좌표 사이 거리(km)."""
    lat1, lon1, lat2, lon2 = map(math.radians, [a[0], a[1], b[0], b[1]])
    inner = (
        math.sin((lat2 - lat1) / 2) ** 2
        + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    )
    return EARTH_RADIUS_KM * 2 * math.asin(math.sqrt(inner))


def window(daily: pd.DataFrame) -> pd.DataFrame:
    """분석 구간(2015-01 ~ 2019-12)으로 자른다."""
    dates = daily["date"].dt.date
    inside = (dates >= WINDOW_START) & (dates <= WINDOW_END)
    result: pd.DataFrame = daily[inside].reset_index(drop=True)
    return result


def monthly_panel(daily: pd.DataFrame) -> pd.DataFrame:
    """역 × 연월 통행량 패널. 전 기간 관측이 있는 역만 남긴다.

    개통으로 새로 생긴 역을 0으로 채우지 않기 위해, 60개월이 모두 관측된 역만 쓴다.
    """
    monthly = window(daily).assign(ym=lambda d: d["date"].dt.to_period("M"))
    panel = monthly.groupby(["station", "ym"], as_index=False)["total"].sum()
    counts = panel.groupby("station")["ym"].nunique()
    full = counts[counts == counts.max()].index
    result: pd.DataFrame = panel[panel["station"].isin(full)].reset_index(drop=True)
    return result


def select_groups(
    panel: pd.DataFrame,
    coords: dict[str, tuple[float, float]],
    radius_km: float = DEFAULT_TREAT_RADIUS_KM,
) -> Groups:
    """반경 기준으로 처치군을, 규모 매칭으로 대조군을 고른다."""
    new_points = [coords[s] for s in NEW_STATIONS if s in coords]
    if not new_points:
        raise ValueError("신설역 좌표를 찾지 못했다")

    excluded = set(NEW_STATIONS) | set(TRANSFER_STATIONS)
    candidates = [s for s in panel["station"].unique() if s not in excluded and s in coords]
    distances = {s: min(haversine_km(coords[s], p) for p in new_points) for s in candidates}

    treated = sorted(s for s in candidates if distances[s] <= radius_km)
    if not treated:
        raise ValueError(f"반경 {radius_km}km 안에 기존역이 없다")

    pre = panel[panel["ym"].dt.to_timestamp().dt.date < OPENING]
    pre_mean = pre.groupby("station")["total"].mean()

    sizes = sorted(pre_mean[s] for s in treated)
    low = sizes[0] * CONTROL_SIZE_TOLERANCE[0]
    high = sizes[-1] * CONTROL_SIZE_TOLERANCE[1]
    control = sorted(
        s
        for s in candidates
        if distances[s] >= CONTROL_MIN_DISTANCE_KM and low <= pre_mean.get(s, 0) <= high
    )

    transfer = sorted(s for s in TRANSFER_STATIONS if s in set(panel["station"]))
    return Groups(
        treated=treated,
        control=control,
        transfer=transfer,
        radius_km=radius_km,
        distances=distances,
    )
