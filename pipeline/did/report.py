"""개통 효과 분석 결과를 프론트엔드용 payload로 만든다 (F3.1~F3.6).

**추정치를 하나만 내보내지 않는다.** 병행추세 가정이 기각되는 상황이라
기본 추정과 추세 보정 추정, 반경 감도분석, 이벤트 스터디를 함께 실어
독자가 결과의 안정성을 직접 판단할 수 있게 한다 (PLAN R-1).
"""

from typing import Any

import pandas as pd

from pipeline import schema
from pipeline.did.estimate import (
    DidEstimate,
    estimate_did,
    estimate_did_trend_adjusted,
    event_study,
    group_index,
    parallel_trend,
)
from pipeline.did.groups import (
    DEFAULT_TREAT_RADIUS_KM,
    NEW_STATIONS,
    OPENING,
    WINDOW_END,
    WINDOW_START,
    monthly_panel,
    select_groups,
)

SENSITIVITY_RADII = [1.2, 2.0, 3.0]
PARALLEL_TREND_ALPHA = 0.05


def _estimate_dict(estimate: DidEstimate) -> dict[str, Any]:
    return {
        "effect_pct": round(estimate.effect_pct, 2),
        "ci_low_pct": round(estimate.ci_low_pct, 2),
        "ci_high_pct": round(estimate.ci_high_pct, 2),
        "p_value": round(estimate.p_value, 4),
        "n_treated": estimate.n_treated,
        "n_control": estimate.n_control,
        "n_observations": estimate.n_observations,
    }


def build_did_payload(
    daily: pd.DataFrame,
    coords: dict[str, tuple[float, float]],
) -> dict[str, Any]:
    """우이신설선 개통 효과 payload."""
    panel = monthly_panel(daily)
    groups = select_groups(panel, coords, DEFAULT_TREAT_RADIUS_KM)

    primary = estimate_did(panel, groups.treated, groups.control)
    adjusted = estimate_did_trend_adjusted(panel, groups.treated, groups.control)
    transfer = estimate_did(panel, groups.transfer, groups.control)
    trend = parallel_trend(panel, groups.treated, groups.control)

    study = event_study(panel, groups.treated, groups.control)
    opening_period = pd.Period(OPENING, freq="M")
    study_rows = [
        {
            "rel": int(row["rel"]),
            "ym": str(opening_period + int(row["rel"])),
            "coef_pct": round(float(row["coef"]) * 100, 2),
            "ci_low_pct": round(float(row["ci_low"]) * 100, 2),
            "ci_high_pct": round(float(row["ci_high"]) * 100, 2),
        }
        for _, row in study.iterrows()
    ]

    index = group_index(panel, groups)
    index_rows = [
        {
            "rel": int(row["rel"]),
            "ym": str(row["ym"]),
            "treated": round(float(row["treated"]), 2),
            "control": round(float(row["control"]), 2),
            "transfer": round(float(row["transfer"]), 2),
        }
        for _, row in index.iterrows()
    ]

    sensitivity = []
    for radius in SENSITIVITY_RADII:
        alt = select_groups(panel, coords, radius)
        plain = estimate_did(panel, alt.treated, alt.control)
        adj = estimate_did_trend_adjusted(panel, alt.treated, alt.control)
        alt_trend = parallel_trend(panel, alt.treated, alt.control)
        sensitivity.append(
            {
                "radius_km": radius,
                "treated": alt.treated,
                "n_treated": len(alt.treated),
                "n_control": len(alt.control),
                "effect_pct": round(plain.effect_pct, 2),
                "trend_adjusted_pct": round(adj.effect_pct, 2),
                "parallel_trend_p": round(alt_trend["p_value"], 4),
            }
        )

    trend_holds = trend["p_value"] >= PARALLEL_TREND_ALPHA
    return {
        "schema_version": schema.SCHEMA_VERSION,
        "event": {
            "line": "우이신설선",
            "opening": OPENING.isoformat(),
            "window": {"from": WINDOW_START.isoformat(), "to": WINDOW_END.isoformat()},
            "new_stations": NEW_STATIONS,
        },
        "groups": {
            "radius_km": groups.radius_km,
            "treated": groups.treated,
            "transfer": groups.transfer,
            "n_control": len(groups.control),
            "distances_km": {s: round(groups.distances[s], 2) for s in groups.treated},
        },
        "estimates": {
            "primary": _estimate_dict(primary),
            "trend_adjusted": _estimate_dict(adjusted),
            "transfer": _estimate_dict(transfer),
        },
        "parallel_trend": {
            "slope_pct_per_month": round(trend["slope_pct_per_month"], 4),
            "p_value": round(trend["p_value"], 4),
            "months": trend["months"],
            "holds": trend_holds,
        },
        "event_study": study_rows,
        "group_index": index_rows,
        "sensitivity": sensitivity,
        "caveats": [
            "처치군이 3개 역뿐이라 통계적 검정력이 제한적이다.",
            "병행추세 가정이 기각된다 — 처치군은 개통 전부터 대조군 대비 완만히 하락하고 있었다.",
            "추정치가 반경 설정에 민감하다. 기본 추정과 추세 보정 추정을 함께 봐야 한다.",
            "이 결론은 우이신설선 사례에 한정되며 다른 노선으로 일반화할 수 없다.",
        ],
    }
