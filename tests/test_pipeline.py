"""파이프라인 통합 테스트 (M1 완료 기준).

원본 50개 파일을 전량 읽으므로 느리다. 파이프라인의 정확성 앵커이므로
기본 실행에 포함한다 (실측 약 4초).
"""

import pandas as pd
import pytest

from pipeline.main import NormalizedData, build, report

# 좌표 파일 3종 어디에도 없는 역 (SPEC Q9). 해결 불가이므로 기대값으로 고정한다.
KNOWN_MISSING_COORDS = ["초성리"]


@pytest.fixture(scope="module")
def data() -> NormalizedData:
    return build()


def test_loads_every_source_row(data: NormalizedData) -> None:
    assert data.source_rows == 2_480_294


def test_covers_the_full_period(data: NormalizedData) -> None:
    assert data.daily["date"].min() == pd.Timestamp("2015-01-01")
    assert data.daily["date"].max() == pd.Timestamp("2026-06-30")


def test_station_and_date_pairs_are_unique(data: NormalizedData) -> None:
    """T1 회귀 — 환승역이 합산되지 않으면 여기서 중복이 잡힌다."""
    assert not data.daily.duplicated(subset=["station", "date"]).any()


def test_every_station_has_coordinates_except_known_gaps(data: NormalizedData) -> None:
    assert data.coords.missing == KNOWN_MISSING_COORDS


def test_no_zero_total_rows(data: NormalizedData) -> None:
    """관측이 없는 날을 0으로 채우지 않으므로 total이 0인 행이 대량으로 생기면 안 된다."""
    zero_ratio = (data.daily["total"] == 0).mean()
    assert zero_ratio < 0.001, f"total=0 행 비율이 비정상적으로 높다: {zero_ratio:.4%}"


def test_report_mentions_key_figures(data: NormalizedData) -> None:
    text = report(data, elapsed=1.0)
    assert "2,480,294" in text
    assert "2015-01-01 ~ 2026-06-30" in text
