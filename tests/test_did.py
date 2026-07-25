"""DiD 추정 테스트 (SPEC M7 / T8).

합성 데이터로 알려진 효과를 복원하는지 먼저 확인한다 — 실데이터 결과를 믿기 전에
추정기 자체가 옳은지 검증하는 것이 순서다.
"""

import numpy as np
import pandas as pd
import pytest

from pipeline.did.estimate import (
    estimate_did,
    estimate_did_trend_adjusted,
    event_study,
    parallel_trend,
)
from pipeline.did.groups import OPENING, haversine_km

TRUE_EFFECT = -0.1054  # log 계수 → 약 −10%


def synthetic_panel(
    n_treated: int = 5,
    n_control: int = 20,
    effect: float = TRUE_EFFECT,
    pre_trend: float = 0.0,
) -> tuple[pd.DataFrame, list[str], list[str]]:
    """역·월 고정효과와 알려진 처치효과를 심은 패널을 만든다."""
    rng = np.random.default_rng(20260725)
    months = pd.period_range("2015-01", "2019-12", freq="M")
    opening = pd.Period(OPENING, freq="M")

    treated = [f"T{i}" for i in range(n_treated)]
    control = [f"C{i}" for i in range(n_control)]

    rows = []
    month_shock = {m: rng.normal(0, 0.05) for m in months}
    for station in treated + control:
        level = rng.normal(10, 0.4)
        is_treated = station in treated
        for month in months:
            rel = (month - opening).n
            log_total = level + month_shock[month] + rng.normal(0, 0.02)
            if is_treated:
                log_total += pre_trend * rel
                if rel >= 0:
                    log_total += effect
            rows.append({"station": station, "ym": month, "total": float(np.exp(log_total))})
    return pd.DataFrame(rows), treated, control


def test_estimate_did_recovers_known_effect() -> None:
    panel, treated, control = synthetic_panel()
    result = estimate_did(panel, treated, control)

    assert result.coefficient == pytest.approx(TRUE_EFFECT, abs=0.01)
    assert result.effect_pct == pytest.approx(-10.0, abs=1.0)
    assert result.p_value < 0.01
    assert result.n_treated == 5
    assert result.n_control == 20


def test_estimate_did_finds_nothing_when_there_is_no_effect() -> None:
    panel, treated, control = synthetic_panel(effect=0.0)
    result = estimate_did(panel, treated, control)

    assert result.effect_pct == pytest.approx(0.0, abs=1.5)
    assert result.p_value > 0.05


def test_parallel_trend_is_flat_without_a_pre_trend() -> None:
    panel, treated, control = synthetic_panel()
    result = parallel_trend(panel, treated, control)

    assert result["slope_pct_per_month"] == pytest.approx(0.0, abs=0.02)
    assert result["p_value"] > 0.05
    assert result["months"] == 32


def test_parallel_trend_detects_an_injected_pre_trend() -> None:
    panel, treated, control = synthetic_panel(pre_trend=-0.002)
    result = parallel_trend(panel, treated, control)

    assert result["slope_pct_per_month"] == pytest.approx(-0.2, abs=0.05)
    assert result["p_value"] < 0.01


def test_trend_adjusted_estimate_removes_the_pre_trend_bias() -> None:
    """추세가 섞여 있으면 기본 DiD는 편향되고, 보정 추정은 참값에 가까워야 한다."""
    panel, treated, control = synthetic_panel(pre_trend=-0.002)

    plain = estimate_did(panel, treated, control)
    adjusted = estimate_did_trend_adjusted(panel, treated, control)

    assert adjusted.coefficient == pytest.approx(TRUE_EFFECT, abs=0.02)
    assert abs(adjusted.coefficient - TRUE_EFFECT) < abs(plain.coefficient - TRUE_EFFECT)


def test_event_study_pins_reference_month_to_zero() -> None:
    panel, treated, control = synthetic_panel()
    study = event_study(panel, treated, control)

    reference = study[study["rel"] == -1].iloc[0]
    assert reference["coef"] == 0.0
    assert study["rel"].min() == -32
    assert study["rel"].max() == 27


def test_event_study_shows_the_break_at_opening() -> None:
    panel, treated, control = synthetic_panel()
    study = event_study(panel, treated, control).set_index("rel")

    assert study.loc[-12, "coef"] == pytest.approx(0.0, abs=0.05)
    assert study.loc[12, "coef"] == pytest.approx(TRUE_EFFECT, abs=0.05)


def test_haversine_matches_a_known_distance() -> None:
    seoul_station = (37.5547, 126.9707)
    gangnam = (37.4980, 127.0279)
    assert haversine_km(seoul_station, gangnam) == pytest.approx(8.2, abs=0.4)
