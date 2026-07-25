"""역-일자 집계 테스트 (SPEC R3, R8 / T1, T7).

T1은 이 프로젝트에서 가장 중요한 회귀 테스트다. 환승역을 노선별로 나뉜 채
집계하면 신촌 +1.31 같은 실재하지 않는 급변이 나타난다 (SPEC §3.3).
"""

import pandas as pd
import pytest

from pipeline import paths
from pipeline.aggregate import (
    aggregate_station_daily,
    filter_min_volume,
    station_lines,
    weekday_daily_mean,
)
from pipeline.io.loader import read_card_file


@pytest.fixture
def transfer_fixture() -> pd.DataFrame:
    """고속터미널(3·7·9호선)이 하루에 3행으로 나뉘어 있는 상황."""
    return pd.DataFrame(
        {
            "date": pd.to_datetime(["20260601"] * 3 + ["20260602"] * 3),
            "line": ["3호선", "7호선", "9호선"] * 2,
            "station": ["고속터미널"] * 6,
            "boarding": [1000, 2000, 3000, 1100, 2100, 3100],
            "alighting": [1500, 2500, 3500, 1600, 2600, 3600],
        }
    )


def test_transfer_station_is_summed_across_lines(transfer_fixture: pd.DataFrame) -> None:
    daily = aggregate_station_daily(transfer_fixture)

    assert len(daily) == 2, "역-일자당 한 행이어야 한다"
    first = daily[daily["date"] == pd.Timestamp("2026-06-01")].iloc[0]
    assert first["boarding"] == 6000
    assert first["alighting"] == 7500
    assert first["total"] == 13500


def test_station_lines_collects_every_line(transfer_fixture: pd.DataFrame) -> None:
    assert station_lines(transfer_fixture) == {"고속터미널": ["3호선", "7호선", "9호선"]}


def test_real_data_has_one_row_per_station_and_date() -> None:
    """실데이터 회귀 — 집계 후 (역, 일자) 조합이 중복되면 안 된다."""
    raw = read_card_file(paths.DATA_DIR / "CARD_SUBWAY_MONTH_202606.csv")
    daily = aggregate_station_daily(raw)

    assert not daily.duplicated(subset=["station", "date"]).any()
    assert len(daily) == raw.groupby(["station", "date"]).ngroups


def test_real_transfer_station_totals_match_raw_sum() -> None:
    """신촌은 2호선·경의선 2개 행으로 나뉘어 있다 — 합산 결과가 원본 합과 같아야 한다."""
    raw = read_card_file(paths.DATA_DIR / "CARD_SUBWAY_MONTH_202606.csv")
    day = pd.Timestamp("2026-06-01")

    raw_rows = raw[(raw["station"] == "신촌") & (raw["date"] == day)]
    assert len(raw_rows) > 1, "신촌이 여러 노선으로 나뉘어 있어야 이 테스트가 의미 있다"

    daily = aggregate_station_daily(raw)
    agg_row = daily[(daily["station"] == "신촌") & (daily["date"] == day)]
    assert len(agg_row) == 1
    assert agg_row.iloc[0]["boarding"] == raw_rows["boarding"].sum()


def test_aggregate_does_not_fill_missing_dates_with_zero() -> None:
    """신설역은 개통 전 데이터가 없다. 0으로 채우면 개통 효과가 과대 추정된다 (T7)."""
    df = pd.DataFrame(
        {
            "date": pd.to_datetime(["20260601", "20260602", "20260602"]),
            "line": ["2호선", "2호선", "우이신설선"],
            "station": ["강남", "강남", "솔밭공원"],
            "boarding": [100, 200, 300],
            "alighting": [110, 210, 310],
        }
    )
    daily = aggregate_station_daily(df)

    solbat = daily[daily["station"] == "솔밭공원"]
    assert len(solbat) == 1, "관측이 없는 날짜에 0 행을 만들면 안 된다"
    assert solbat.iloc[0]["date"] == pd.Timestamp("2026-06-02")
    assert (daily["total"] > 0).all()


def test_weekday_daily_mean_excludes_weekend() -> None:
    # 2026-06-05(금), 06-06(토), 06-08(월)
    daily = pd.DataFrame(
        {
            "station": ["강남"] * 3,
            "date": pd.to_datetime(["20260605", "20260606", "20260608"]),
            "boarding": [100, 900, 200],
            "alighting": [0, 0, 0],
            "total": [100, 900, 200],
        }
    )
    assert weekday_daily_mean(daily)["강남"] == 150.0


def test_filter_min_volume_drops_small_stations() -> None:
    daily = pd.DataFrame(
        {
            "station": ["큰역", "작은역"],
            "date": pd.to_datetime(["20260601", "20260601"]),
            "boarding": [6000, 100],
            "alighting": [0, 0],
            "total": [6000, 100],
        }
    )
    kept = filter_min_volume(daily, threshold=5000)
    assert set(kept["station"]) == {"큰역"}
