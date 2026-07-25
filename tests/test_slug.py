"""역명 슬러그 테스트.

정적 생성 시 라우트 파라미터가 파일명이 되므로 슬러그는 반드시 ASCII여야 한다
(워크스페이스 규칙 — 한글 파일명은 macOS/Linux 정규화 차이로 배포를 깨뜨린다).
"""

import pytest

from pipeline.main import build
from pipeline.slug import make_slug, make_slug_map


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("강남", "gangnam"),
        ("역삼", "yeoksam"),
        ("신촌", "sinchon"),
        # 합성어 ㄴ첨가(서울+역 → 서울력)는 형태소 경계가 필요하므로 적용하지 않는다
        ("서울역", "seoulyeok"),
        ("올림픽공원", "ollimpikgongwon"),
        ("4.19민주묘지", "4-19minjumyoji"),
    ],
)
def test_make_slug_romanizes(name: str, expected: str) -> None:
    assert make_slug(name) == expected


def test_make_slug_is_ascii_and_url_safe() -> None:
    for name in ["강남", "4.19민주묘지", "동대문역사문화공원"]:
        slug = make_slug(name)
        assert slug.isascii()
        assert all(c.islower() or c.isdigit() or c == "-" for c in slug)


def test_make_slug_map_is_unique_for_every_real_station() -> None:
    stations = sorted(set(build().daily["station"]))
    slugs = make_slug_map(stations)

    assert len(set(slugs.values())) == len(stations), "슬러그가 충돌한다"
    assert all(s.isascii() and s for s in slugs.values())


def test_make_slug_map_disambiguates_collisions() -> None:
    slugs = make_slug_map(["가", "가"])
    assert len(set(slugs.values())) == 1  # 같은 이름은 같은 슬러그


def test_make_slug_map_is_stable_regardless_of_input_order() -> None:
    names = ["강남", "역삼", "신촌"]
    assert make_slug_map(names) == make_slug_map(list(reversed(names)))
