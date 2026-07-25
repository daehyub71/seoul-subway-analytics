"use client";

/**
 * 개통 효과 (F3) — 페이지 본문.
 *
 * 이 화면의 규칙은 U7이다. 병행추세 가정이 기각되었으므로(우이신설선 p=0.019)
 * **단일 히어로 수치를 두지 않는다.** 기본 추정과 추세 보정 추정을 나란히 놓고,
 * 병행추세 기각 사실을 수치 **바로 아래**에 배치한다 (SPEC §2.4, DESIGN D-6·U7).
 *
 * 문장 규칙: "개통이 −13.6%를 유발했다"처럼 단일 인과 수치를 쓰지 않는다.
 * 이 페이지가 주장하는 것은 크기가 아니라 **패턴**이다 — 인접역은 꺾였고, 감소 폭은
 * 거리와 함께 줄며, 환승 접점역은 반대로 늘었다.
 *
 * 차트 규칙: 3계열 선 그래프는 범례를 항상 두고, light 모드에서 대비 2.74:1로 WARN인
 * 환승 접점역 계열(aqua)에는 **직접 끝 라벨 + 표 보기**를 반드시 붙인다 (DESIGN §3.1, 해제 불가).
 * y축은 0을 포함하고 자르지 않는다 (N6).
 */

import { useId, useMemo, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";

import CaveatBanner from "./CaveatBanner";
import OpeningEventStudy, { niceExtent } from "./OpeningEventStudy";
import type { EventStudyPoint } from "./OpeningEventStudy";
import StatTile from "./StatTile";

import { formatCount, formatDeltaPercent, formatIndex } from "@/lib/format";

/* ------------------------------------------------------------------ *
 * 산출 JSON 타입 (`public/data/did_*.json`, schema_version 1)
 * ------------------------------------------------------------------ */

export interface DidEventInfo {
  key: string;
  line: string;
  /** 개통일 (YYYY-MM-DD) */
  opening: string;
  window: { from: string; to: string };
  /** 사후 구간의 첫 연월 (YYYY-MM) */
  post_from: string;
  new_stations: string[];
  is_primary: boolean;
}

export interface DidGroups {
  radius_km: number;
  treated: string[];
  transfer: string[];
  n_control: number;
  /** 처치군 역 → 가장 가까운 신설역까지의 거리(km) */
  distances_km: Record<string, number>;
}

export interface DidEstimate {
  effect_pct: number;
  ci_low_pct: number;
  ci_high_pct: number;
  p_value: number;
  n_treated: number;
  n_control: number;
  n_observations: number;
}

export interface DidParallelTrend {
  slope_pct_per_month: number;
  p_value: number;
  months: number;
  holds: boolean;
}

/** 그룹별 월별 지수 (사전 평균 = 0, 단위: %). */
export interface GroupIndexPoint {
  rel: number;
  ym: string;
  treated: number;
  control: number;
  transfer: number;
}

export interface SensitivityRow {
  radius_km: number;
  treated: string[];
  n_treated: number;
  n_control: number;
  effect_pct: number;
  trend_adjusted_pct: number;
  parallel_trend_p: number;
}

export interface DidPayload {
  schema_version: number;
  event: DidEventInfo;
  groups: DidGroups;
  estimates: {
    primary: DidEstimate;
    trend_adjusted: DidEstimate;
    transfer: DidEstimate;
  };
  parallel_trend: DidParallelTrend;
  event_study: EventStudyPoint[];
  group_index: GroupIndexPoint[];
  sensitivity: SensitivityRow[];
  caveats: string[];
}

export interface OpeningViewProps {
  /** 주 사례 — 우이신설선 */
  primary: DidPayload;
  /** 보조 사례 — 신림선 */
  auxiliary: DidPayload;
}

/* ------------------------------------------------------------------ *
 * 서식 헬퍼
 * ------------------------------------------------------------------ */

/** 백분율 값(이미 % 단위인 값)을 부호와 함께 쓴다. */
function pct(value: number, digits = 1): string {
  return formatDeltaPercent(value / 100, digits);
}

/** p-value — 0.001 미만은 자릿수를 늘리지 않고 부등호로 쓴다. */
function formatP(value: number): string {
  return value < 0.001 ? "p < 0.001" : `p = ${formatIndex(value, 3)}`;
}

/** 95% 신뢰구간 문구. */
function ciText(estimate: DidEstimate): string {
  return `95% CI ${pct(estimate.ci_low_pct)} ~ ${pct(estimate.ci_high_pct)}`;
}

/** "2017-09-02" → "2017년 9월 2일" */
function koreanDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${year}년 ${Number(month)}월 ${Number(day)}일`;
}

/** "2015-01-01" → "2015-01" (분석 구간 표기는 월 단위다) */
function toMonth(iso: string): string {
  return iso.slice(0, 7);
}

/* ------------------------------------------------------------------ *
 * 공통 스타일
 * ------------------------------------------------------------------ */

const MAIN: CSSProperties = {
  flex: 1,
  width: "100%",
  maxWidth: 1280,
  margin: "0 auto",
  padding: "32px 16px 48px",
};

const CARD: CSSProperties = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  padding: 24,
};

const H2: CSSProperties = { margin: "0 0 4px", fontSize: 20, fontWeight: 600 };

const H3: CSSProperties = { margin: "0 0 4px", fontSize: 15, fontWeight: 600 };

const CAPTION: CSSProperties = { margin: 0, fontSize: 13, color: "var(--muted)" };

const BODY: CSSProperties = { margin: "8px 0 0", color: "var(--ink2)" };

const CELL: CSSProperties = {
  padding: "6px 12px",
  fontSize: 13,
  textAlign: "left",
  borderBottom: "1px solid var(--grid)",
};

const NUM_CELL: CSSProperties = {
  ...CELL,
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
};

const HEAD_CELL: CSSProperties = { ...CELL, borderBottom: "1px solid var(--axis)" };

const NUM_HEAD_CELL: CSSProperties = {
  ...NUM_CELL,
  borderBottom: "1px solid var(--axis)",
};

const TOGGLE: CSSProperties = {
  font: "inherit",
  fontSize: 13,
  color: "var(--ink)",
  background: "var(--page)",
  border: "1px solid var(--border)",
  borderRadius: 6,
  padding: "4px 12px",
  cursor: "pointer",
};

const NOTE: CSSProperties = {
  margin: "8px 0 0",
  fontSize: 12,
  lineHeight: 1.6,
  color: "var(--muted)",
};

/* ------------------------------------------------------------------ *
 * 그룹 추이 차트 (F3.1)
 * ------------------------------------------------------------------ */

type SeriesKey = "treated" | "control" | "transfer";

interface SeriesDef {
  key: SeriesKey;
  label: string;
  color: string;
}

/** 계열은 3개까지만 만든다 (DESIGN D-5). 색은 전부 토큰에서 온다. */
const SERIES: SeriesDef[] = [
  { key: "treated", label: "처치군", color: "var(--series-1)" },
  { key: "control", label: "대조군", color: "var(--series-2)" },
  { key: "transfer", label: "환승 접점역", color: "var(--series-3)" },
];

const G_PAD_LEFT = 54;
const G_PAD_RIGHT = 132; // 끝 라벨 자리 — aqua 계열 대비 완화 채널이라 줄이지 않는다
const G_PAD_TOP = 20;
const G_PLOT_W = 560;
const G_PLOT_H = 240;
const G_AXIS_BAND = 24;

const G_WIDTH = G_PAD_LEFT + G_PLOT_W + G_PAD_RIGHT;
const G_HEIGHT = G_PAD_TOP + G_PLOT_H + G_AXIS_BAND;

interface GroupTrendChartProps {
  points: GroupIndexPoint[];
  /** 개통 연월 (예: "2017-09") */
  openingLabel: string;
  caption: string;
}

/**
 * 끝 라벨이 서로 겹치지 않도록 최소 간격을 확보한 y 좌표.
 *
 * @param values 계열별 마지막 점의 y 좌표
 * @param minGap 라벨 사이 최소 간격(px)
 * @param bottom 라벨이 넘어서면 안 되는 아래쪽 경계 — 넘치면 전체를 위로 민다
 */
function spreadLabels(values: number[], minGap: number, bottom: number): number[] {
  const order = values
    .map((value, index) => ({ value, index }))
    .sort((a, b) => a.value - b.value);

  let previous = Number.NEGATIVE_INFINITY;
  const placed = new Array<number>(values.length).fill(0);
  for (const item of order) {
    const y = Math.max(item.value, previous + minGap);
    placed[item.index] = y;
    previous = y;
  }

  const overflow = Math.max(0, previous - bottom);
  return overflow > 0 ? placed.map((value) => value - overflow) : placed;
}

/**
 * 3그룹 월별 지수 추이 (F3.1).
 *
 * 사전 평균을 0으로 둔 지수이므로 y축은 0을 포함한다. 환승 접점역 계열은 끝 라벨을
 * 반드시 붙인다 — light 모드 대비 WARN의 완화 채널이며 해제할 수 없다 (DESIGN §3.1).
 */
function GroupTrendChart({ points, openingLabel, caption }: GroupTrendChartProps) {
  const [asTable, setAsTable] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const readoutId = useId();

  const ticks = useMemo(() => {
    const values = points.flatMap((p) => [p.treated, p.control, p.transfer]);
    return niceExtent(Math.min(0, ...values), Math.max(0, ...values));
  }, [points]);

  const count = points.length;

  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];

  const x = (index: number) =>
    count <= 1 ? G_PAD_LEFT + G_PLOT_W / 2 : G_PAD_LEFT + (index / (count - 1)) * G_PLOT_W;
  const y = (value: number) =>
    G_PAD_TOP + G_PLOT_H - ((value - lo) / (hi - lo)) * G_PLOT_H;
  const baseline = G_PAD_TOP + G_PLOT_H;

  const postIndex = points.findIndex((p) => p.rel >= 0);
  const openingX = postIndex <= 0 ? x(0) : (x(postIndex - 1) + x(postIndex)) / 2;

  const last = points[count - 1];
  // 계산이 가벼우므로 메모하지 않는다 — 계열 3개의 y 좌표를 매 렌더 정렬할 뿐이다
  const endLabelY = last
    ? spreadLabels(
        SERIES.map((series) => y(last[series.key])),
        13,
        baseline,
      )
    : [];

  const activePoint = active === null ? null : points[active];

  const moveActive = (next: number) => {
    setActive(Math.min(count - 1, Math.max(0, next)));
  };

  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    const px = ((event.clientX - rect.left) / rect.width) * G_WIDTH;
    moveActive(Math.round(((px - G_PAD_LEFT) / G_PLOT_W) * (count - 1)));
  };

  const handleKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const current = active ?? 0;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      moveActive(current + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveActive(current - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      moveActive(count - 1);
    } else if (event.key === "Escape") {
      setActive(null);
    }
  };

  if (count === 0) {
    return <p style={CAPTION}>관측이 없어 표시하지 않았습니다.</p>;
  }

  const linePath = (key: SeriesKey) =>
    points
      .map((point, index) => `${index === 0 ? "M" : "L"} ${x(index)} ${y(point[key])}`)
      .join(" ");

  return (
    <figure style={{ margin: 0 }}>
      <figcaption style={{ margin: "0 0 8px", fontSize: 13, color: "var(--ink2)" }}>
        {caption}
      </figcaption>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          marginBottom: 6,
        }}
      >
        <p
          id={readoutId}
          aria-live="polite"
          style={{
            margin: 0,
            minHeight: 20,
            fontSize: 12,
            color: "var(--muted)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {activePoint
            ? `${activePoint.ym} · 처치군 ${pct(activePoint.treated)} · 대조군 ${pct(
                activePoint.control,
              )} · 환승 접점역 ${pct(activePoint.transfer)}`
            : "차트에 마우스를 올리거나, 포커스를 두고 ←→ 키로 이동하세요"}
        </p>
        <button type="button" style={TOGGLE} onClick={() => setAsTable((v) => !v)}>
          {asTable ? "차트로 보기" : "표로 보기"}
        </button>
      </div>

      {asTable ? (
        <div style={{ overflowX: "auto", maxHeight: 340 }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <caption
              style={{
                captionSide: "top",
                textAlign: "left",
                fontSize: 12,
                color: "var(--muted)",
                paddingBottom: 6,
              }}
            >
              {caption} · 개통은 {openingLabel}이다
            </caption>
            <thead>
              <tr>
                <th scope="col" style={HEAD_CELL}>
                  월
                </th>
                {SERIES.map((series) => (
                  <th key={series.key} scope="col" style={NUM_HEAD_CELL}>
                    {series.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.ym}>
                  <th scope="row" style={{ ...CELL, fontWeight: 400 }}>
                    {point.ym}
                    {point.rel === 0 ? (
                      <span style={{ marginLeft: 6, color: "var(--muted)" }}>개통</span>
                    ) : null}
                  </th>
                  {SERIES.map((series) => (
                    <td key={series.key} style={NUM_CELL}>
                      {pct(point[series.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <svg
          role="img"
          tabIndex={0}
          aria-label={`${caption} — 처치군·대조군·환승 접점역 3계열`}
          aria-describedby={readoutId}
          viewBox={`0 0 ${G_WIDTH} ${G_HEIGHT}`}
          preserveAspectRatio="xMidYMid meet"
          style={{ display: "block", width: "100%", height: "auto", touchAction: "none" }}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((prev) => prev ?? 0)}
          onBlur={() => setActive(null)}
          onKeyDown={handleKeyDown}
        >
          <title>{caption}</title>

          {/* 그리드 — 0선만 축선 색으로 강조한다 */}
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={G_PAD_LEFT}
                x2={G_PAD_LEFT + G_PLOT_W}
                y1={y(tick)}
                y2={y(tick)}
                stroke={tick === 0 ? "var(--axis)" : "var(--grid)"}
                strokeWidth={1}
              />
              <text
                x={G_PAD_LEFT - 8}
                y={y(tick) + 3}
                textAnchor="end"
                fontSize={10}
                fill="var(--muted)"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {pct(tick, 0)}
              </text>
            </g>
          ))}

          {/* 개통 시점 세로 hairline */}
          <line
            x1={openingX}
            x2={openingX}
            y1={G_PAD_TOP}
            y2={baseline}
            stroke="var(--axis)"
            strokeWidth={1}
          />
          <text
            x={openingX}
            y={G_PAD_TOP - 6}
            textAnchor="middle"
            fontSize={10}
            fill="var(--muted)"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            개통 {openingLabel}
          </text>

          {/* 선 — 2px, 둥근 조인 */}
          {SERIES.map((series) => (
            <path
              key={series.key}
              d={linePath(series.key)}
              fill="none"
              stroke={series.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

          {/*
            직접 끝 라벨 — light 모드 aqua(2.74:1 WARN)의 완화 채널이다 (DESIGN §3.1).
            글자는 잉크 색으로 두고, 계열과의 연결은 짧은 연결선과 점이 맡는다.
          */}
          {last
            ? SERIES.map((series, index) => {
                const endY = y(last[series.key]);
                const labelY = endLabelY[index];
                return (
                  <g key={`end-${series.key}`}>
                    <circle
                      cx={x(count - 1)}
                      cy={endY}
                      r={3.5}
                      fill={series.color}
                      stroke="var(--surface)"
                      strokeWidth={2}
                    />
                    <line
                      x1={x(count - 1) + 4}
                      x2={G_PAD_LEFT + G_PLOT_W + 10}
                      y1={endY}
                      y2={labelY}
                      stroke={series.color}
                      strokeWidth={1}
                    />
                    <text
                      x={G_PAD_LEFT + G_PLOT_W + 13}
                      y={labelY + 3}
                      fontSize={11}
                      fill="var(--ink2)"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {series.label} {pct(last[series.key])}
                    </text>
                  </g>
                );
              })
            : null}

          {/* x축 — 연 눈금만 */}
          <line
            x1={G_PAD_LEFT}
            x2={G_PAD_LEFT + G_PLOT_W}
            y1={baseline}
            y2={baseline}
            stroke="var(--axis)"
            strokeWidth={1}
          />
          {points.map((point, index) =>
            point.ym.endsWith("-01") ? (
              <g key={`tick-${point.ym}`}>
                <line
                  x1={x(index)}
                  x2={x(index)}
                  y1={baseline}
                  y2={baseline + 4}
                  stroke="var(--axis)"
                  strokeWidth={1}
                />
                <text
                  x={x(index)}
                  y={baseline + 16}
                  textAnchor="middle"
                  fontSize={10}
                  fill="var(--muted)"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {point.ym.slice(0, 4)}
                </text>
              </g>
            ) : null,
          )}

          {/* 크로스헤어 — 세 계열 값을 동시에 읽는다 (DESIGN §4.3) */}
          {activePoint && active !== null ? (
            <g pointerEvents="none">
              <line
                x1={x(active)}
                x2={x(active)}
                y1={G_PAD_TOP}
                y2={baseline}
                stroke="var(--axis)"
                strokeWidth={1}
              />
              {SERIES.map((series) => (
                <circle
                  key={`cross-${series.key}`}
                  cx={x(active)}
                  cy={y(activePoint[series.key])}
                  r={3.5}
                  fill={series.color}
                  stroke="var(--surface)"
                  strokeWidth={2}
                />
              ))}
            </g>
          ) : null}
        </svg>
      )}

      {/* 범례 — 계열이 2개 이상이면 항상 둔다 (DESIGN §4.1) */}
      <ul
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "6px 16px",
          listStyle: "none",
          margin: "10px 0 0",
          padding: 0,
          fontSize: 13,
          color: "var(--ink2)",
        }}
      >
        {SERIES.map((series) => (
          <li key={series.key} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              aria-hidden="true"
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                flex: "0 0 10px",
                background: series.color,
                boxShadow: "0 0 0 1px var(--border)",
              }}
            />
            {series.label}
          </li>
        ))}
      </ul>

      <p style={NOTE}>
        사전 구간 평균을 0으로 둔 지수다. 세로선이 개통 시점({openingLabel})이며, 각 선의
        끝에는 계열 이름과 마지막 값을 직접 붙였다. 같은 값을 표 보기로도 볼 수 있다.
      </p>
    </figure>
  );
}

/* ------------------------------------------------------------------ *
 * 감도분석 표 (F3.4)
 * ------------------------------------------------------------------ */

function SensitivityTable({ rows }: { rows: SensitivityRow[] }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <caption
          style={{
            captionSide: "top",
            textAlign: "left",
            fontSize: 12,
            color: "var(--muted)",
            paddingBottom: 6,
          }}
        >
          처치군 반경을 바꿔가며 같은 모형을 다시 추정한 결과
        </caption>
        <thead>
          <tr>
            <th scope="col" style={HEAD_CELL}>
              반경
            </th>
            <th scope="col" style={NUM_HEAD_CELL}>
              처치군
            </th>
            <th scope="col" style={NUM_HEAD_CELL}>
              대조군
            </th>
            <th scope="col" style={NUM_HEAD_CELL}>
              기본 추정
            </th>
            <th scope="col" style={NUM_HEAD_CELL}>
              추세 보정
            </th>
            <th scope="col" style={NUM_HEAD_CELL}>
              병행추세 p
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.radius_km}>
              <th
                scope="row"
                style={{ ...CELL, fontWeight: 400, fontVariantNumeric: "tabular-nums" }}
              >
                {formatIndex(row.radius_km, 1)}km
              </th>
              <td style={NUM_CELL}>{formatCount(row.n_treated)}개 역</td>
              <td style={NUM_CELL}>{formatCount(row.n_control)}개 역</td>
              <td style={NUM_CELL}>{pct(row.effect_pct)}</td>
              <td style={NUM_CELL}>{pct(row.trend_adjusted_pct)}</td>
              <td style={NUM_CELL}>
                {row.parallel_trend_p < 0.001 ? "< 0.001" : formatIndex(row.parallel_trend_p, 3)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * 한계 목록 — payload의 caveats를 한 줄도 빠뜨리지 않고 그대로 쓴다
 * ------------------------------------------------------------------ */

function CaveatList({ items, label }: { items: string[]; label: string }) {
  return (
    <div>
      <p style={CAPTION}>{label}</p>
      <ul
        style={{
          margin: "6px 0 0",
          paddingLeft: 18,
          fontSize: 13,
          lineHeight: 1.7,
          color: "var(--ink2)",
        }}
      >
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * 그룹 명부 (F3.6)
 *
 * StationMap은 발산 5단계 지표 색으로 마커를 칠하는 컴포넌트라 "그룹 구분"이라는
 * 카테고리 색 요구에 맞지 않는다. 억지로 끼워 넣는 대신 거리·역명을 그대로 읽히는
 * 목록으로 둔다 (StationMap.tsx는 건드리지 않는다).
 * ------------------------------------------------------------------ */

function GroupRoster({ groups, event }: { groups: DidGroups; event: DidEventInfo }) {
  const treated = [...groups.treated].sort(
    (a, b) => (groups.distances_km[a] ?? 0) - (groups.distances_km[b] ?? 0),
  );

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))",
        gap: 20,
        marginTop: 12,
      }}
    >
      <div>
        <h3 style={H3}>처치군 — 신설역 반경 {formatIndex(groups.radius_km, 1)}km 이내</h3>
        <ul
          style={{
            margin: "6px 0 0",
            paddingLeft: 18,
            fontSize: 13,
            lineHeight: 1.8,
            color: "var(--ink2)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {treated.map((name) => {
            // 거리 표가 비어 있을 수 있으므로 없는 값은 —로 남긴다 (0으로 채우지 않는다)
            const distance: number | undefined = groups.distances_km[name];
            return (
              <li key={name}>
                {name}{" "}
                <span style={{ color: "var(--muted)" }}>
                  {distance === undefined ? "—" : `${formatIndex(distance, 2)}km`}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <h3 style={H3}>환승 접점역</h3>
        <p style={{ ...BODY, fontSize: 13, lineHeight: 1.8 }}>
          {groups.transfer.join(" · ")}
        </p>
        <p style={NOTE}>
          새 노선의 수요를 받는 쪽이므로 처치군과 분리해 따로 추정한다.
        </p>
      </div>

      <div>
        <h3 style={H3}>신설역 {formatCount(event.new_stations.length)}개</h3>
        <p style={{ ...BODY, fontSize: 13, lineHeight: 1.8 }}>
          {event.new_stations.join(" · ")}
        </p>
        <p style={NOTE}>
          대조군은 신설역에서 4km 이상 떨어지고 사전기간 규모가 맞는{" "}
          {formatCount(groups.n_control)}개 역이다.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * 본문
 * ------------------------------------------------------------------ */

export default function OpeningView({ primary, auxiliary }: OpeningViewProps) {
  const { event, groups, estimates, parallel_trend: trend } = primary;
  const openingMonth = event.post_from;
  const windowText = `${toMonth(event.window.from)} ~ ${toMonth(event.window.to)}`;

  const auxEvent = auxiliary.event;
  const auxTrend = auxiliary.parallel_trend;
  const auxRows: { label: string; estimate: DidEstimate }[] = [
    { label: "기본 DiD 추정", estimate: auxiliary.estimates.primary },
    { label: "추세 보정 추정", estimate: auxiliary.estimates.trend_adjusted },
    { label: "환승 접점역", estimate: auxiliary.estimates.transfer },
  ];

  return (
    <main style={MAIN}>
      <h1 style={{ margin: 0, fontSize: 28, fontWeight: 600 }}>개통 효과</h1>
      <p style={{ margin: "8px 0 24px", color: "var(--ink2)" }}>
        {event.line} · {koreanDate(event.opening)} 개통 · 분석 구간 {windowText} (사전{" "}
        {formatCount(trend.months)}개월 / 사후{" "}
        {formatCount(primary.event_study.filter((p) => p.rel >= 0).length)}개월)
      </p>

      {/* U7 — 히어로 수치 없음. 두 추정치를 같은 크기로 나란히 둔다 */}
      <section aria-labelledby="estimates-heading">
        <h2 id="estimates-heading" style={H2}>
          두 개의 추정치
        </h2>
        <p style={{ ...BODY, marginTop: 0 }}>
          이 페이지는 개통 효과를 하나의 숫자로 제시하지 않는다. 병행추세 가정이 기각되어
          개통의 효과와 처치군이 이미 갖고 있던 추세를 깨끗이 나눌 수 없기 때문이다. 그래서
          기본 추정과 사전 추세를 보정한 추정을 같은 크기로 나란히 놓는다.
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))",
            gap: 16,
            marginTop: 16,
          }}
        >
          <StatTile
            label={`처치군 — 기본 DiD 추정 (${formatCount(estimates.primary.n_treated)}개 역)`}
            value={pct(estimates.primary.effect_pct)}
            note={`${ciText(estimates.primary)} · ${formatP(estimates.primary.p_value)}`}
            caveat="사전 추세를 그대로 둔 값이다. 이 크기 전부를 개통이 만든 변화로 읽을 수 없다."
          />
          <StatTile
            label="처치군 — 사전 추세를 보정한 추정"
            value={pct(estimates.trend_adjusted.effect_pct)}
            note={`${ciText(estimates.trend_adjusted)} · ${formatP(
              estimates.trend_adjusted.p_value,
            )}`}
            caveat="사전 추세를 선형으로 가정하고 빼낸 값이다. 가정이 달라지면 값도 달라진다."
          />
          <StatTile
            label={`환승 접점역 (${formatCount(groups.transfer.length)}개 역)`}
            value={pct(estimates.transfer.effect_pct)}
            note={`${ciText(estimates.transfer)} · ${formatP(estimates.transfer.p_value)}`}
          />
        </div>
      </section>

      {/* U7 — 경고는 수치 바로 아래다. 페이지 맨 아래가 아니다 */}
      <div style={{ marginTop: 16 }}>
        <CaveatBanner>
          병행추세 가정이 기각되었습니다. 사전 {formatCount(trend.months)}개월 동안 처치군은
          대조군 대비 월 {pct(trend.slope_pct_per_month, 3)}씩 이미 움직이고 있었고, 이
          기울기가 0이라는 가설은 {formatP(trend.p_value)}로 기각됩니다. 위 두 수치는 개통이
          유발한 변화량이 아니라 <strong>대조군 대비 차이</strong>이며, 그중 얼마가 개통
          때문인지는 이 데이터로 분리할 수 없습니다.
        </CaveatBanner>
      </div>

      <section style={{ ...CARD, marginTop: 24 }} aria-labelledby="claim-heading">
        <h2 id="claim-heading" style={H2}>
          말할 수 있는 것과 말할 수 없는 것
        </h2>
        <p style={BODY}>
          <strong>말할 수 있는 것</strong> — 개통 시점에 인접 기존역의 통행량이 대조군 대비
          꺾였고, 감소 폭은 신설역에서 멀어질수록 작아지며, 환승 접점역은 반대로 늘었다.
          잠식과 반사이익이라는 <strong>패턴</strong>은 세 반경, 두 사례에서 방향이 같다.
        </p>
        <p style={BODY}>
          <strong>말할 수 없는 것</strong> — &ldquo;개통이 {pct(estimates.primary.effect_pct)}를
          유발했다&rdquo;는 식의 단일 인과 수치. 병행추세가 기각되고 처치군이{" "}
          {formatCount(estimates.primary.n_treated)}개 역뿐이라 크기를 하나의 값으로 못박을 수
          없다. 이 결론은 {event.line} 사례에 한정되며 다른 노선으로 일반화할 수 없다.
        </p>
      </section>

      {/* F3.1 — 그룹 추이 */}
      <section style={{ ...CARD, marginTop: 24 }} aria-labelledby="trend-heading">
        <h2 id="trend-heading" style={H2}>
          그룹별 통행량 지수
        </h2>
        <p style={CAPTION}>
          처치군 {formatCount(groups.treated.length)}개 역 · 대조군{" "}
          {formatCount(groups.n_control)}개 역 · 환승 접점역{" "}
          {formatCount(groups.transfer.length)}개 역
        </p>
        <div style={{ marginTop: 12 }}>
          <GroupTrendChart
            points={primary.group_index}
            openingLabel={openingMonth}
            caption="사전 구간 평균을 0으로 둔 월별 지수 (축을 자르지 않았다)"
          />
        </div>
      </section>

      {/* F3.3 — 이벤트 스터디 */}
      <section style={{ ...CARD, marginTop: 24 }} aria-labelledby="event-study-heading">
        <h2 id="event-study-heading" style={H2}>
          이벤트 스터디
        </h2>
        <p style={CAPTION}>
          개통 전 계수가 0 근처에 머무는지 눈으로 확인하는 그림이다. 여기서는 그렇지 않다.
        </p>
        <div style={{ marginTop: 12 }}>
          <OpeningEventStudy
            points={primary.event_study}
            openingLabel={openingMonth}
            caption="개통 기준 상대 월별 계수와 95% 신뢰구간"
          />
        </div>
        <p style={BODY}>
          개통 직후 계수가 뚜렷하게 내려가는 것은 사실이지만, 개통 한참 전의 계수도 0을
          비켜 있다. 구조 변화의 시점은 읽히되 그 크기 전부를 개통에 돌릴 수는 없다는 뜻이며,
          이것이 위에서 두 추정치를 함께 둔 이유다.
        </p>
      </section>

      {/* F3.4 — 감도분석 */}
      <section style={{ ...CARD, marginTop: 24 }} aria-labelledby="sensitivity-heading">
        <h2 id="sensitivity-heading" style={H2}>
          반경 감도분석
        </h2>
        <p style={CAPTION}>추정치가 처치군 반경 설정에 얼마나 민감한지 보는 표다.</p>
        <div style={{ marginTop: 12 }}>
          <SensitivityTable rows={primary.sensitivity} />
        </div>
        <p style={BODY}>
          반경을 넓히면 새 노선에서 먼, 약하게 처치된 역이 처치군에 섞이므로 추정치가 작아지는
          것이 자연스럽다 — 따라서 넓은 반경에서 값이 작다는 사실 자체는 이 발견을 반박하지
          않는다. 다만 세 반경 모두에서 병행추세는 기각되며, 방향이 음수로 일관된다는 점이
          여기서 읽어야 할 전부다.
        </p>
      </section>

      {/* F3.2 · F3.6 — 그룹 선정 기준과 명부 */}
      <section style={{ ...CARD, marginTop: 24 }} aria-labelledby="groups-heading">
        <h2 id="groups-heading" style={H2}>
          누구를 비교했나
        </h2>
        <p style={CAPTION}>
          처치군은 거리로, 대조군은 거리와 사전기간 규모 매칭으로 정했다. 모형은 log(월
          통행량) ~ 처치 × 사후 + 역 고정효과 + 연월 고정효과이고, 표준오차는 역 단위로
          클러스터링했다 (관측 {formatCount(estimates.primary.n_observations)}건).
        </p>
        <GroupRoster groups={groups} event={event} />
      </section>

      {/* F3.5 — 한계. payload의 caveats를 전부 그대로 옮긴다 */}
      <section style={{ ...CARD, marginTop: 24 }} aria-labelledby="caveats-heading">
        <h2 id="caveats-heading" style={H2}>
          이 분석의 한계
        </h2>
        <div style={{ marginTop: 12 }}>
          <CaveatList items={primary.caveats} label={`${event.line} 사례`} />
        </div>
      </section>

      {/* F3.7 — 보조 사례. 주 사례보다 명확히 아래에 둔다 */}
      <section
        style={{ ...CARD, marginTop: 32, background: "var(--page)" }}
        aria-labelledby="aux-heading"
      >
        <p style={{ ...CAPTION, marginBottom: 2 }}>보조 사례</p>
        <h2 id="aux-heading" style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>
          {auxEvent.line} — {koreanDate(auxEvent.opening)} 개통
        </h2>
        <p style={{ ...BODY, fontSize: 14 }}>
          주 분석은 위의 {event.line} 사례이며, 이 절은 두 사례가 같은 방향을 가리키는지만
          본다. {auxEvent.line}의 <strong>식별은 더 약하다</strong> — 사전 추세가 월{" "}
          {pct(auxTrend.slope_pct_per_month, 3)}로 더 가파르고({formatP(auxTrend.p_value)}),
          병행추세 검정에 쓰인 사전 관측도 {formatCount(auxTrend.months)}개월로 짧다. 환승
          접점역 효과는 통계적으로
          유의하지 않다({formatP(auxiliary.estimates.transfer.p_value)}). 개통 시점이 코로나
          회복 국면이라 사전·사후 양쪽에 회복 추세가 섞여 있다는 점도 함께 봐야 한다.
        </p>

        <div style={{ overflowX: "auto", marginTop: 16 }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <caption
              style={{
                captionSide: "top",
                textAlign: "left",
                fontSize: 12,
                color: "var(--muted)",
                paddingBottom: 6,
              }}
            >
              {auxEvent.line} 추정 결과 · 분석 구간 {toMonth(auxEvent.window.from)} ~{" "}
              {toMonth(auxEvent.window.to)}
            </caption>
            <thead>
              <tr>
                <th scope="col" style={HEAD_CELL}>
                  대상
                </th>
                <th scope="col" style={NUM_HEAD_CELL}>
                  추정치
                </th>
                <th scope="col" style={NUM_HEAD_CELL}>
                  95% 신뢰구간
                </th>
                <th scope="col" style={NUM_HEAD_CELL}>
                  p
                </th>
              </tr>
            </thead>
            <tbody>
              {auxRows.map((row) => (
                <tr key={row.label}>
                  <th scope="row" style={{ ...CELL, fontWeight: 400 }}>
                    {row.label}
                  </th>
                  <td style={NUM_CELL}>{pct(row.estimate.effect_pct)}</td>
                  <td style={NUM_CELL}>
                    {pct(row.estimate.ci_low_pct)} ~ {pct(row.estimate.ci_high_pct)}
                  </td>
                  <td style={NUM_CELL}>
                    {row.estimate.p_value < 0.001
                      ? "< 0.001"
                      : formatIndex(row.estimate.p_value, 3)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: 20 }}>
          <h3 style={H3}>
            처치군 {formatCount(auxiliary.groups.treated.length)}개 역 ·{" "}
            {auxiliary.groups.treated.join(" · ")}
          </h3>
          <p style={NOTE}>
            신설역 반경 {formatIndex(auxiliary.groups.radius_km, 1)}km 이내 · 대조군{" "}
            {formatCount(auxiliary.groups.n_control)}개 역 · 환승 접점역{" "}
            {auxiliary.groups.transfer.join(" · ")}
          </p>
        </div>

        <div style={{ marginTop: 20 }}>
          <GroupTrendChart
            points={auxiliary.group_index}
            openingLabel={auxEvent.post_from}
            caption={`${auxEvent.line} — 사전 구간 평균을 0으로 둔 월별 지수`}
          />
        </div>

        <div style={{ marginTop: 24 }}>
          <OpeningEventStudy
            points={auxiliary.event_study}
            openingLabel={auxEvent.post_from}
            caption={`${auxEvent.line} — 개통 기준 상대 월별 계수와 95% 신뢰구간`}
          />
        </div>

        <div style={{ marginTop: 24 }}>
          <SensitivityTable rows={auxiliary.sensitivity} />
        </div>

        <div style={{ marginTop: 24 }}>
          <CaveatList items={auxiliary.caveats} label={`${auxEvent.line} 사례의 한계`} />
        </div>
      </section>
    </main>
  );
}
