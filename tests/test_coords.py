"""좌표 조인 테스트 (SPEC R6 / T4, F6.4)."""

import logging

from pipeline.io.coords import CoordJoin, join_coords, load_coords


def test_load_coords_uses_normalized_names() -> None:
    coords = load_coords()
    assert "구의" in coords
    assert "구의(광진구청)" not in coords


def test_load_coords_returns_plausible_seoul_coordinates() -> None:
    lat, lng = load_coords()["강남"]
    assert 37.0 < lat < 38.5
    assert 126.0 < lng < 128.0


def test_join_coords_reports_missing_stations(caplog) -> None:  # type: ignore[no-untyped-def]
    with caplog.at_level(logging.WARNING):
        result = join_coords(["강남", "없는역이름"])

    assert isinstance(result, CoordJoin)
    assert result.missing == ["없는역이름"]
    assert "강남" in result.found
    assert "없는역이름" not in result.found
    assert "없는역이름" in caplog.text, "미매칭은 조용히 넘어가면 안 된다 (F6.4)"


def test_join_coords_is_silent_when_nothing_is_missing(caplog) -> None:  # type: ignore[no-untyped-def]
    with caplog.at_level(logging.WARNING):
        result = join_coords(["강남", "역삼"])

    assert result.missing == []
    assert caplog.text == ""
