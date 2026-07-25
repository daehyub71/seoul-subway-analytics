"""권역 필터 테스트 (SPEC R9)."""

import pandas as pd
import pytest

from pipeline.io.loader import load_card_data
from pipeline.region import NON_METRO_STATIONS, filter_metro


@pytest.fixture(scope="module")
def all_stations() -> set[str]:
    return set(load_card_data()["station"])


@pytest.mark.parametrize("station", ["천안", "두정", "직산", "성환", "아산", "신창", "쌍용"])
def test_chungnam_stations_are_excluded(station: str) -> None:
    assert station in NON_METRO_STATIONS


@pytest.mark.parametrize("station", ["춘천", "남춘천", "김유정", "강촌", "백양리", "굴봉산"])
def test_gangwon_stations_are_excluded(station: str) -> None:
    assert station in NON_METRO_STATIONS


@pytest.mark.parametrize(
    "station",
    ["평택", "가평", "여주", "연천", "소요산", "지평", "인천공항1터미널", "청평", "강남"],
)
def test_metro_stations_are_kept(station: str) -> None:
    """경기·인천 역은 제외하지 않는다 — bbox 자동 판정의 오제외를 막는 것이 R9의 요지."""
    assert station not in NON_METRO_STATIONS


def test_exclusion_list_has_no_typos(all_stations: set[str]) -> None:
    """제외 목록의 모든 이름이 실제 데이터에 존재해야 한다 (오타 방지)."""
    unknown = sorted(NON_METRO_STATIONS - all_stations)
    assert not unknown, f"데이터에 없는 역명이 제외 목록에 있다: {unknown}"


def test_filter_metro_drops_excluded_rows() -> None:
    daily = pd.DataFrame(
        {
            "station": ["강남", "천안", "평택"],
            "date": pd.to_datetime(["20260601"] * 3),
            "boarding": [100, 200, 300],
            "alighting": [0, 0, 0],
            "total": [100, 200, 300],
        }
    )
    kept = filter_metro(daily)
    assert set(kept["station"]) == {"강남", "평택"}
