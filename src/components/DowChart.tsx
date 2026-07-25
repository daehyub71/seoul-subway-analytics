"use client";

/**
 * 요일 프로파일 2계열 그룹 막대 (DESIGN §4.2 — `/weekday`와 `/station/[id]` 공용).
 *
 * 차트 라이브러리를 쓰지 않고 인라인 SVG로 그린다. 색은 전부 globals.css의 토큰이다.
 *
 * 지켜야 할 것:
 * - **y축은 0에서 시작한다. 자르지 않는다** (N6). 이 페이지의 효과는 −1% 수준이라
 *   축을 자르는 순간 과장이 된다.
 * - 맞닿는 막대 사이 2px는 서피스가 비치는 간격이지 테두리가 아니다 (DESIGN §4.1).
 * - 결측 계열을 0으로 대체하지 않는다. 그린 계열만 그리고 없는 쪽은 글로 밝힌다.
 * - 모든 값은 "표로 보기"로도 도달할 수 있어야 한다 (N4).
 *
 * 애니메이션·트랜지션을 두지 않으므로 `prefers-reduced-motion`에서 줄일 동작이 없다.
 */

import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { formatCount, formatIndex } from "@/lib/format";

export interface DowChartProps {
  /** 7개 값 (월~일). 해당 기간에 관측이 없으면 null */
  base: number[] | null;
  /** 7개 값 (월~일) */
  now: number[] | null;
  baseLabel: string;
  nowLabel: string;
  caption?: string;
  /** true면 각 계열을 자기 평일 평균으로 나눠 지수로 보여준다 */
  normalize?: boolean;
}

const DOW = ["월", "화", "수", "목", "금", "토", "일"] as const;
const WEEKDAY_COUNT = 5; // 월~금

const BAR = 24; // 막대 두께 상한 (DESIGN §4.1)
const BAR_GAP = 2; // 맞닿는 막대 사이 서피스 간격
const GROUP_GAP = 14;
const GROUP_WIDTH = BAR * 2 + BAR_GAP;

const PAD_LEFT = 46;
const PAD_RIGHT = 10;
const PAD_TOP = 10;
const PLOT_H = 160;
const AXIS_BAND = 22;

const PLOT_W = DOW.length * GROUP_WIDTH + (DOW.length - 1) * GROUP_GAP;
const WIDTH = PAD_LEFT + PLOT_W + PAD_RIGHT;
const HEIGHT = PAD_TOP + PLOT_H + AXIS_BAND;
const CORNER = 4;

const figureStyle: CSSProperties = { margin: 0 };

const captionStyle: CSSProperties = {
  margin: "0 0 8px",
  fontSize: 13,
  color: "var(--ink2)",
};

const headRowStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  marginBottom: 6,
};

const toggleStyle: CSSProperties = {
  font: "inherit",
  fontSize: 13,
  color: "var(--ink)",
  background: "var(--page)",
  border: "1px solid var(--border)",
  borderRadius: 6,
  padding: "4px 12px",
  cursor: "pointer",
};

const legendListStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 14,
  listStyle: "none",
  margin: "8px 0 0",
  padding: 0,
  fontSize: 12,
  color: "var(--ink2)",
};

const legendItemStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
};

const noteStyle: CSSProperties = {
  margin: "6px 0 0",
  fontSize: 12,
  color: "var(--muted)",
};

const cellStyle: CSSProperties = {
  padding: "6px 12px",
  fontSize: 13,
  textAlign: "left",
  borderBottom: "1px solid var(--grid)",
};

const numCellStyle: CSSProperties = {
  ...cellStyle,
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
};

/** 윗변만 둥글고 baseline 쪽은 각진 막대 path. */
function barPath(x: number, top: number, width: number, height: number): string {
  const bottom = top + height;
  const r = Math.min(CORNER, width / 2, height);
  return [
    `M ${x} ${bottom}`,
    `L ${x} ${top + r}`,
    `Q ${x} ${top} ${x + r} ${top}`,
    `L ${x + width - r} ${top}`,
    `Q ${x + width} ${top} ${x + width} ${top + r}`,
    `L ${x + width} ${bottom}`,
    "Z",
  ].join(" ");
}

/** 0에서 시작하는 깔끔한 눈금. 마지막 눈금이 축 상한이 된다. */
function niceTicks(max: number, count = 5): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? 10 * magnitude;
  const top = Math.ceil(max / step) * step;

  const ticks: number[] = [];
  for (let i = 0; i * step <= top + step / 2; i += 1) {
    ticks.push(Number((i * step).toPrecision(12)));
  }
  return ticks;
}

/** 자기 평일(월~금) 평균으로 나눠 지수화한다. 평균이 0이면 그대로 둔다. */
function toIndex(values: number[]): number[] {
  const weekdays = values.slice(0, WEEKDAY_COUNT);
  const mean = weekdays.reduce((sum, v) => sum + v, 0) / WEEKDAY_COUNT;
  if (!(mean > 0)) return values;
  return values.map((v) => v / mean);
}

/** 7개 값이 모두 유한한 배열만 계열로 인정한다. */
function toSeries(values: number[] | null, normalize: boolean): number[] | null {
  if (!values || values.length < DOW.length) return null;
  const sliced = values.slice(0, DOW.length);
  if (!sliced.every((v) => Number.isFinite(v))) return null;
  return normalize ? toIndex(sliced) : sliced;
}

export default function DowChart({
  base,
  now,
  baseLabel,
  nowLabel,
  caption,
  normalize = false,
}: DowChartProps) {
  const [asTable, setAsTable] = useState(false);

  const baseSeries = useMemo(() => toSeries(base, normalize), [base, normalize]);
  const nowSeries = useMemo(() => toSeries(now, normalize), [now, normalize]);

  // 지수화하면 값이 1 언저리이므로 소수 2자리, 원값이면 천 단위 콤마
  const format = useMemo(
    () => (v: number) => (normalize ? formatIndex(v, 2) : formatCount(v)),
    [normalize],
  );

  const present = useMemo(
    () =>
      [
        { key: "base", label: baseLabel, color: "var(--series-1)", values: baseSeries },
        { key: "now", label: nowLabel, color: "var(--series-2)", values: nowSeries },
      ].filter(
        (s): s is { key: string; label: string; color: string; values: number[] } =>
          s.values !== null,
      ),
    [baseSeries, nowSeries, baseLabel, nowLabel],
  );

  const missingLabels = [
    baseSeries === null ? baseLabel : null,
    nowSeries === null ? nowLabel : null,
  ].filter((v): v is string => v !== null);

  const ticks = useMemo(() => {
    const max = Math.max(0, ...present.flatMap((s) => s.values));
    return niceTicks(max);
  }, [present]);
  const top = ticks[ticks.length - 1];

  const title = caption ?? `요일 프로파일 ${baseLabel} vs ${nowLabel}`;

  if (present.length === 0) {
    return (
      <figure style={figureStyle}>
        {caption ? <figcaption style={captionStyle}>{caption}</figcaption> : null}
        <p style={noteStyle}>
          {baseLabel}·{nowLabel} 모두 관측이 없어 표시하지 않았습니다.
        </p>
      </figure>
    );
  }

  const y = (v: number) => PAD_TOP + PLOT_H - (v / top) * PLOT_H;

  return (
    <figure style={figureStyle}>
      {caption ? <figcaption style={captionStyle}>{caption}</figcaption> : null}

      <div style={headRowStyle}>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>
          {normalize ? "각 계열의 평일 평균 = 1.00" : "일평균 통행량(명)"}
        </span>
        <button type="button" style={toggleStyle} onClick={() => setAsTable((v) => !v)}>
          {asTable ? "차트로 보기" : "표로 보기"}
        </button>
      </div>

      {asTable ? (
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
              {title}
            </caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  style={{ ...cellStyle, borderBottom: "1px solid var(--axis)" }}
                >
                  요일
                </th>
                {present.map((s) => (
                  <th
                    key={s.key}
                    scope="col"
                    style={{ ...numCellStyle, borderBottom: "1px solid var(--axis)" }}
                  >
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DOW.map((day, i) => (
                <tr key={day}>
                  <th scope="row" style={{ ...cellStyle, fontWeight: 400 }}>
                    {day}
                  </th>
                  {present.map((s) => (
                    <td key={s.key} style={numCellStyle}>
                      {format(s.values[i])}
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
          aria-label={title}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="xMidYMid meet"
          style={{ display: "block", width: "100%", height: "auto" }}
        >
          <title>{title}</title>

          {/* 그리드 — 1px 실선 hairline. 점선 금지 (DESIGN §4.1) */}
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD_LEFT}
                x2={PAD_LEFT + PLOT_W}
                y1={y(tick)}
                y2={y(tick)}
                stroke="var(--grid)"
                strokeWidth={1}
              />
              <text
                x={PAD_LEFT - 8}
                y={y(tick) + 3}
                textAnchor="end"
                fontSize={10}
                fill="var(--muted)"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {format(tick)}
              </text>
            </g>
          ))}

          {/* 0 기준선 — 축은 절대 자르지 않는다 (N6) */}
          <line
            x1={PAD_LEFT}
            x2={PAD_LEFT + PLOT_W}
            y1={y(0)}
            y2={y(0)}
            stroke="var(--axis)"
            strokeWidth={1}
          />

          {DOW.map((day, i) => {
            const groupX = PAD_LEFT + i * (GROUP_WIDTH + GROUP_GAP);
            // 한 계열만 그릴 때는 그룹 가운데에 둔다 (빈 자리를 0으로 채우지 않는다)
            const offset = present.length === 1 ? (GROUP_WIDTH - BAR) / 2 : 0;

            return (
              <g key={day}>
                {present.map((s, si) => {
                  const value = s.values[i];
                  const height = top > 0 ? Math.max(0, (value / top) * PLOT_H) : 0;
                  const x = groupX + offset + si * (BAR + BAR_GAP);
                  if (height <= 0) return null;
                  return (
                    <path
                      key={s.key}
                      d={barPath(x, PAD_TOP + PLOT_H - height, BAR, height)}
                      fill={s.color}
                    >
                      {/* 마크 단위 호버 (DESIGN §4.3) — 값은 표 보기로도 도달한다 */}
                      <title>{`${day} · ${s.label} ${format(value)}`}</title>
                    </path>
                  );
                })}
                <text
                  x={groupX + GROUP_WIDTH / 2}
                  y={PAD_TOP + PLOT_H + 15}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--muted)"
                >
                  {day}
                </text>
              </g>
            );
          })}
        </svg>
      )}

      {/* 범례 — 계열의 정체는 글자 색이 아니라 옆의 색 조각이 알려준다 (DESIGN §4.1) */}
      <ul style={legendListStyle}>
        {present.map((s) => (
          <li key={s.key} style={legendItemStyle}>
            <span
              aria-hidden="true"
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                background: s.color,
                display: "inline-block",
              }}
            />
            {s.label}
          </li>
        ))}
      </ul>

      {missingLabels.length > 0 ? (
        <p style={noteStyle}>
          {missingLabels.join("·")} 기간은 관측이 없어 표시하지 않았습니다 (0으로 채우지
          않습니다).
        </p>
      ) : null}
    </figure>
  );
}
