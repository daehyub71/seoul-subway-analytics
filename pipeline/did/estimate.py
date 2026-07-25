"""이중차분 추정 (SPEC M7, F3.1~F3.4).

`log(월 통행량) ~ 처치×사후 + 역 고정효과 + 연월 고정효과`, 표준오차는 역 단위로
클러스터링한다. 처치군이 3개 역뿐이라 검정력이 제한적이므로(PLAN R-1) 이벤트
스터디와 반경 감도분석을 함께 산출해 결과의 안정성을 보여준다.
"""

from dataclasses import dataclass
from typing import Any

import numpy as np
import pandas as pd
import statsmodels.formula.api as smf

from pipeline.did.events import UISINSEOL, EventSpec
from pipeline.did.groups import Groups

REFERENCE_MONTH = -1  # 개통 직전 달을 기준으로 삼는다


@dataclass(frozen=True)
class DidEstimate:
    """처치효과 추정 결과."""

    coefficient: float
    effect_pct: float
    stderr: float
    ci_low_pct: float
    ci_high_pct: float
    p_value: float
    n_treated: int
    n_control: int
    n_observations: int


def _relative_month(ym: "pd.Series[Any]", event: EventSpec) -> "pd.Series[int]":
    """사후 첫 달을 0으로 하는 상대 월 인덱스."""
    origin = pd.Period(event.post_from, freq="M")
    result: pd.Series[int] = (ym - origin).apply(lambda x: x.n)
    return result


def regression_frame(
    panel: pd.DataFrame,
    treated: list[str],
    control: list[str],
    event: EventSpec = UISINSEOL,
) -> pd.DataFrame:
    """처치군·대조군만 남기고 회귀에 필요한 변수를 붙인다."""
    frame = panel[panel["station"].isin(treated + control)].copy()
    frame["log_total"] = np.log(frame["total"])
    frame["treated"] = frame["station"].isin(treated).astype(int)
    frame["rel"] = _relative_month(frame["ym"], event)
    frame["post"] = (frame["rel"] >= 0).astype(int)
    frame["did"] = frame["treated"] * frame["post"]
    frame["ym_key"] = frame["ym"].astype(str)
    return frame


def estimate_did(
    panel: pd.DataFrame,
    treated: list[str],
    control: list[str],
    event: EventSpec = UISINSEOL,
) -> DidEstimate:
    """이중차분 처치효과를 추정한다."""
    frame = regression_frame(panel, treated, control, event)
    model = smf.ols("log_total ~ did + C(station) + C(ym_key)", data=frame)
    fit = model.fit(cov_type="cluster", cov_kwds={"groups": frame["station"]})

    coef = float(fit.params["did"])
    stderr = float(fit.bse["did"])
    low, high = fit.conf_int().loc["did"]
    return DidEstimate(
        coefficient=coef,
        effect_pct=float(np.expm1(coef) * 100),
        stderr=stderr,
        ci_low_pct=float(np.expm1(low) * 100),
        ci_high_pct=float(np.expm1(high) * 100),
        p_value=float(fit.pvalues["did"]),
        n_treated=len(treated),
        n_control=len(control),
        n_observations=len(frame),
    )


def estimate_did_trend_adjusted(
    panel: pd.DataFrame,
    treated: list[str],
    control: list[str],
    event: EventSpec = UISINSEOL,
) -> DidEstimate:
    """사전 추세를 함께 추정해 보정한 처치효과.

    병행추세 가정이 기각될 때 쓰는 보완 추정이다. 처치군 고유의 선형 추세를
    모형에 넣어, 개통 시점의 수준 변화만 처치효과로 남긴다.
    """
    frame = regression_frame(panel, treated, control, event)
    frame["treated_trend"] = frame["treated"] * frame["rel"]
    fit = smf.ols(
        "log_total ~ did + treated_trend + C(station) + C(ym_key)", data=frame
    ).fit(cov_type="cluster", cov_kwds={"groups": frame["station"]})

    coef = float(fit.params["did"])
    low, high = fit.conf_int().loc["did"]
    return DidEstimate(
        coefficient=coef,
        effect_pct=float(np.expm1(coef) * 100),
        stderr=float(fit.bse["did"]),
        ci_low_pct=float(np.expm1(low) * 100),
        ci_high_pct=float(np.expm1(high) * 100),
        p_value=float(fit.pvalues["did"]),
        n_treated=len(treated),
        n_control=len(control),
        n_observations=len(frame),
    )


def parallel_trend(
    panel: pd.DataFrame,
    treated: list[str],
    control: list[str],
    event: EventSpec = UISINSEOL,
) -> dict[str, float]:
    """사전기간에서 처치군과 대조군의 추세가 평행한지 검정한다 (F3.2)."""
    frame = regression_frame(panel, treated, control, event)
    pre = frame[frame["rel"] < 0].copy()
    pre["treated_trend"] = pre["treated"] * pre["rel"]

    fit = smf.ols("log_total ~ treated_trend + C(station) + C(ym_key)", data=pre).fit(
        cov_type="cluster", cov_kwds={"groups": pre["station"]}
    )
    slope = float(fit.params["treated_trend"])
    return {
        "slope_pct_per_month": slope * 100,
        "p_value": float(fit.pvalues["treated_trend"]),
        "months": int(pre["rel"].nunique()),
    }


def event_study(
    panel: pd.DataFrame,
    treated: list[str],
    control: list[str],
    event: EventSpec = UISINSEOL,
) -> pd.DataFrame:
    """상대 월별 처치효과 계수와 95% 신뢰구간 (F3.3)."""
    frame = regression_frame(panel, treated, control, event)
    periods = sorted(p for p in frame["rel"].unique() if p != REFERENCE_MONTH)

    columns = {}
    for period in periods:
        name = f"lead_{abs(period)}" if period < 0 else f"lag_{period}"
        columns[name] = frame["treated"] * (frame["rel"] == period)
    design = frame.assign(**columns)

    terms = " + ".join(columns)
    fit = smf.ols(f"log_total ~ {terms} + C(station) + C(ym_key)", data=design).fit(
        cov_type="cluster", cov_kwds={"groups": design["station"]}
    )

    conf = fit.conf_int()
    rows = [{"rel": REFERENCE_MONTH, "coef": 0.0, "ci_low": 0.0, "ci_high": 0.0}]
    for period, name in zip(periods, columns, strict=True):
        rows.append(
            {
                "rel": int(period),
                "coef": float(fit.params[name]),
                "ci_low": float(conf.loc[name, 0]),
                "ci_high": float(conf.loc[name, 1]),
            }
        )
    return pd.DataFrame(rows).sort_values("rel", ignore_index=True)


def group_index(
    panel: pd.DataFrame, groups: Groups, event: EventSpec = UISINSEOL
) -> pd.DataFrame:
    """그룹별 월별 평균 log 통행량을 사전기간 평균으로 정규화한 지수 (F3.1)."""
    members = {
        "treated": groups.treated,
        "control": groups.control,
        "transfer": groups.transfer,
    }
    frame = panel.copy()
    frame["log_total"] = np.log(frame["total"])
    frame["rel"] = _relative_month(frame["ym"], event)

    series = {}
    for name, stations in members.items():
        subset = frame[frame["station"].isin(stations)]
        monthly = subset.groupby("rel")["log_total"].mean()
        baseline = monthly[monthly.index < 0].mean()
        series[name] = (monthly - baseline) * 100

    result = pd.DataFrame(series).reset_index()
    origin = pd.Period(event.post_from, freq="M")
    result["ym"] = [str(origin + int(r)) for r in result["rel"]]
    return result
