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
from pipeline.did.events import EVENTS, UISINSEOL, EventSpec
from pipeline.did.groups import (
    DEFAULT_TREAT_RADIUS_KM,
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
    event: EventSpec = UISINSEOL,
) -> dict[str, Any]:
    """한 개통 사건의 효과 payload."""
    panel = monthly_panel(daily, event)
    groups = select_groups(panel, coords, DEFAULT_TREAT_RADIUS_KM, event)

    primary = estimate_did(panel, groups.treated, groups.control, event)
    adjusted = estimate_did_trend_adjusted(panel, groups.treated, groups.control, event)
    transfer = estimate_did(panel, groups.transfer, groups.control, event)
    trend = parallel_trend(panel, groups.treated, groups.control, event)

    study = event_study(panel, groups.treated, groups.control, event)
    opening_period = pd.Period(event.post_from, freq="M")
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

    index = group_index(panel, groups, event)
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
        alt = select_groups(panel, coords, radius, event)
        plain = estimate_did(panel, alt.treated, alt.control, event)
        adj = estimate_did_trend_adjusted(panel, alt.treated, alt.control, event)
        alt_trend = parallel_trend(panel, alt.treated, alt.control, event)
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
            "key": event.key,
            "line": event.line,
            "opening": event.opening.isoformat(),
            "window": {
                "from": event.window_start.isoformat(),
                "to": event.window_end.isoformat(),
            },
            "post_from": event.post_from,
            "new_stations": list(event.new_stations),
            "is_primary": event.key == UISINSEOL.key,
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
        "caveats": list(event.caveats),
    }


def build_all_did_payloads(
    daily: pd.DataFrame,
    coords: dict[str, tuple[float, float]],
) -> dict[str, dict[str, Any]]:
    """모든 개통 사건의 payload를 `did_{key}` 이름으로 만든다."""
    return {f"did_{event.key}": build_did_payload(daily, coords, event) for event in EVENTS}
