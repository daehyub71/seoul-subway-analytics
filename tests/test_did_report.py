"""실데이터 DiD 결과 골든 테스트 (M3 완료 기준).

SPEC §2.4의 검증 수치를 재현하는지, 그리고 **결과의 한계가 payload에 실려 있는지**
함께 고정한다. 한계 문구가 빠진 채 배포되면 인과 주장을 과장하게 된다.
"""

from typing import Any

import pytest

from pipeline.did.events import SILLIM
from pipeline.did.report import build_did_payload
from pipeline.main import build
from pipeline.region import filter_metro


@pytest.fixture(scope="module")
def payload() -> dict[str, Any]:
    data = build()
    return build_did_payload(filter_metro(data.daily), data.coords.found)


def test_treated_group_matches_verification(payload: dict[str, Any]) -> None:
    assert payload["groups"]["treated"] == ["길음", "미아", "수유"]
    assert payload["groups"]["transfer"] == ["보문", "성신여대입구", "신설동"]
    # 규모 매칭의 사전기간을 회귀의 사후 정의와 일치시키면서 1개 줄었다.
    # 개통일이 2017-09-02이므로 2017-09월은 사후로 센다 (M6, 2026-07-25).
    assert payload["groups"]["n_control"] == 187


def test_primary_effect_is_a_clear_decline(payload: dict[str, Any]) -> None:
    """SPEC §2.4 — 인접 기존역의 통행량 감소."""
    primary = payload["estimates"]["primary"]
    assert primary["effect_pct"] == pytest.approx(-13.6, abs=0.5)
    assert primary["ci_high_pct"] < 0, "신뢰구간 상단이 0을 넘으면 감소라 말할 수 없다"
    assert primary["p_value"] < 0.01


def test_transfer_stations_gained(payload: dict[str, Any]) -> None:
    """거울상 — 환승 접점역은 반대로 늘어난다."""
    transfer = payload["estimates"]["transfer"]
    assert transfer["effect_pct"] == pytest.approx(9.6, abs=0.5)
    assert transfer["ci_low_pct"] > 0


def test_trend_adjusted_effect_is_smaller_but_negative(payload: dict[str, Any]) -> None:
    plain = payload["estimates"]["primary"]["effect_pct"]
    adjusted = payload["estimates"]["trend_adjusted"]["effect_pct"]
    assert adjusted == pytest.approx(-9.6, abs=0.5)
    assert plain < adjusted < 0


def test_parallel_trend_is_recorded_as_rejected(payload: dict[str, Any]) -> None:
    """병행추세는 기각된다. 이 사실이 payload에 남아 있어야 한다."""
    trend = payload["parallel_trend"]
    assert trend["slope_pct_per_month"] == pytest.approx(-0.108, abs=0.01)
    assert trend["p_value"] < 0.05
    assert trend["holds"] is False
    assert trend["months"] == 32


def test_event_study_covers_the_whole_window(payload: dict[str, Any]) -> None:
    rels = [row["rel"] for row in payload["event_study"]]
    assert min(rels) == -32
    assert max(rels) == 27
    reference = next(row for row in payload["event_study"] if row["rel"] == -1)
    assert reference["coef_pct"] == 0.0


def test_sensitivity_covers_three_radii(payload: dict[str, Any]) -> None:
    radii = [row["radius_km"] for row in payload["sensitivity"]]
    assert radii == [1.2, 2.0, 3.0]


def test_effect_decays_with_distance(payload: dict[str, Any]) -> None:
    """반경을 넓히면 약하게 처치된 역이 섞여 추정치가 작아진다."""
    effects = [row["effect_pct"] for row in payload["sensitivity"]]
    assert effects[0] < effects[1] < effects[2] < 0


def test_caveats_are_present(payload: dict[str, Any]) -> None:
    """한계 문구가 빠진 채 배포되면 안 된다 (F3.5)."""
    text = " ".join(payload["caveats"])
    assert "검정력" in text
    assert "병행추세" in text
    assert "일반화" in text


@pytest.fixture(scope="module")
def sillim() -> dict[str, Any]:
    """보조 사례 — 신림선 (2022-05-28)."""
    data = build()
    return build_did_payload(filter_metro(data.daily), data.coords.found, SILLIM)


def test_sillim_points_the_same_way(sillim: dict[str, Any]) -> None:
    """보조 사례의 값어치는 방향이 주 사례와 일치하는지에 있다."""
    assert sillim["estimates"]["primary"]["effect_pct"] < 0
    assert sillim["estimates"]["primary"]["p_value"] < 0.01


def test_sillim_identification_is_weaker(sillim: dict[str, Any]) -> None:
    """코로나 회복기 개통이라 병행추세가 더 강하게 깨진다 — 이 사실을 고정한다."""
    trend = sillim["parallel_trend"]
    assert trend["holds"] is False
    assert trend["p_value"] < 0.01
    assert abs(trend["slope_pct_per_month"]) > 0.2


def test_sillim_effect_also_decays_with_distance(sillim: dict[str, Any]) -> None:
    effects = [row["effect_pct"] for row in sillim["sensitivity"]]
    assert effects[0] < effects[1] < effects[2] < 0


def test_sillim_caveats_name_the_covid_confound(sillim: dict[str, Any]) -> None:
    text = " ".join(sillim["caveats"])
    assert "코로나" in text
    assert "보조" in text


def test_seohae_is_not_analysed() -> None:
    """서해선은 신설역이 원종 1개뿐이라 사례에서 제외했다 (U4 재확정)."""
    from pipeline.did.events import EVENTS

    assert [event.key for event in EVENTS] == ["uisinseol", "sillim"]
