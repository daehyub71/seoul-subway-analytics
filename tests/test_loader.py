"""원본 CSV 로드 테스트 (SPEC R1, R5 / T2)."""

import pandas as pd

from pipeline import paths
from pipeline.io.loader import detect_encoding, read_card_file

# SPEC §3.3 Q1 — 파일명으로 추론할 수 없다. 연간 파일 8개 + 월간 파일 2개.
EXPECTED_CP949 = {
    "CARD_SUBWAY_MONTH_2015.csv",
    "CARD_SUBWAY_MONTH_2016.csv",
    "CARD_SUBWAY_MONTH_2017.csv",
    "CARD_SUBWAY_MONTH_2018.csv",
    "CARD_SUBWAY_MONTH_2019.csv",
    "CARD_SUBWAY_MONTH_2020.csv",
    "CARD_SUBWAY_MONTH_2021.csv",
    "CARD_SUBWAY_MONTH_2022.csv",
    "CARD_SUBWAY_MONTH_202402.csv",
    "CARD_SUBWAY_MONTH_202502.csv",
}


def test_detect_encoding_finds_every_cp949_file() -> None:
    found = {p.name for p in paths.card_files() if detect_encoding(p) == "cp949"}
    assert found == EXPECTED_CP949


def test_detect_encoding_marks_the_rest_as_utf8() -> None:
    for path in paths.card_files():
        if path.name not in EXPECTED_CP949:
            assert detect_encoding(path) == "utf-8-sig", path.name


def test_read_card_file_parses_float_strings_as_int() -> None:
    """2015년 파일은 승객수가 `"14586.0"` 형태의 문자열 실수다 (SPEC Q5)."""
    df = read_card_file(paths.DATA_DIR / "CARD_SUBWAY_MONTH_2015.csv")
    assert df["boarding"].dtype.kind == "i"
    assert df["alighting"].dtype.kind == "i"
    assert df["boarding"].min() >= 0


def test_read_card_file_ignores_trailing_empty_column() -> None:
    """2023년 이후 파일에는 7번째 빈 필드가 있다 (SPEC Q6)."""
    df = read_card_file(paths.DATA_DIR / "CARD_SUBWAY_MONTH_202606.csv")
    assert list(df.columns) == ["date", "line", "station", "boarding", "alighting"]
    assert len(df) == 18512


def test_read_card_file_normalizes_names() -> None:
    df = read_card_file(paths.DATA_DIR / "CARD_SUBWAY_MONTH_202606.csv")
    assert "구의(광진구청)" not in set(df["station"])
    assert "구의" in set(df["station"])


def test_read_card_file_parses_dates() -> None:
    df = read_card_file(paths.DATA_DIR / "CARD_SUBWAY_MONTH_202606.csv")
    # pandas 3.0은 datetime64[us], 2.x는 [ns] — 해상도에 의존하지 않는다
    assert df["date"].dtype.kind == "M"
    assert df["date"].min() == pd.Timestamp("2026-06-01")
    assert df["date"].max() == pd.Timestamp("2026-06-30")


def test_read_card_file_reads_cp949_without_mojibake() -> None:
    df = read_card_file(paths.DATA_DIR / "CARD_SUBWAY_MONTH_202402.csv")
    assert "강남" in set(df["station"])
    assert "2호선" in set(df["line"])
