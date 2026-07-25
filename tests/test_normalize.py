"""역명·노선명 정규화 테스트 (SPEC R2, R4 / T3)."""

import csv

import pytest

from pipeline import paths
from pipeline.normalize import normalize_line, normalize_station


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("구의(광진구청)", "구의"),
        ("교대(법원.검찰청)", "교대"),
        ("동대문역사문화공원(DDP)", "동대문역사문화공원"),
        ("성신여대입구(돈암)", "성신여대입구"),
        ("서울대입구(관악구청)", "서울대입구"),
        ("총신대입구(이수)", "총신대입구"),
        ("남한산성입구(성남법원.검찰청)", "남한산성입구"),
    ],
)
def test_normalize_station_strips_secondary_name(raw: str, expected: str) -> None:
    assert normalize_station(raw) == expected


def test_normalize_station_keeps_plain_name() -> None:
    assert normalize_station("강남") == "강남"
    assert normalize_station("4.19민주묘지") == "4.19민주묘지"


def test_normalize_station_trims_whitespace() -> None:
    assert normalize_station(" 강남 ") == "강남"


def test_normalize_station_removes_inner_whitespace() -> None:
    """원본에 공백이 들어간 역명은 `동두천 중앙` 하나뿐이며 좌표 파일은 붙여 쓴다 (Q7)."""
    assert normalize_station("동두천 중앙") == "동두천중앙"


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("인천국제공항", "인천공항1터미널"),  # 2018년 개명
        ("쌍용동", "쌍용"),
    ],
)
def test_normalize_station_applies_rename_aliases(raw: str, expected: str) -> None:
    assert normalize_station(raw) == expected


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("9호선2단계", "9호선(연장)"),
        ("9호선2~3단계", "9호선(연장)"),
        ("2호선", "2호선"),
        ("공항철도 1호선", "공항철도 1호선"),
    ],
)
def test_normalize_line_maps_extension_variants(raw: str, expected: str) -> None:
    assert normalize_line(raw) == expected


def test_normalize_covers_every_station_in_a_recent_month() -> None:
    """최근 월 파일의 모든 역명이 정규화 후 좌표 파일 역명 집합에 들어가야 한다."""
    coords_path = paths.DATA_DIR / paths.COORDS_CANONICAL
    with coords_path.open(encoding="utf-8-sig") as f:
        known = {normalize_station(r["station"]) for r in csv.DictReader(f)}

    card = paths.DATA_DIR / "CARD_SUBWAY_MONTH_202606.csv"
    with card.open(encoding="utf-8-sig") as f:
        rows = [r for r in csv.reader(f) if len(r) >= 5 and r[0].isdigit()]
    seen = {normalize_station(r[2]) for r in rows}

    missing = sorted(seen - known)
    assert not missing, f"정규화 후에도 좌표 파일에 없는 역: {missing}"
