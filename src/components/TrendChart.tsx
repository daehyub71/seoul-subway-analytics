"use client";

/**
 * 월별 통행량 시계열 (DESIGN §4.2 — `/station/[id]`).
 *
 * 단일 계열이므로 범례 상자를 두지 않는다. 캡션이 무엇을 그린 것인지 말한다 (DESIGN §4.1).
 *
 * 지켜야 할 것:
 * - **결측은 선을 끊는다.** 사이를 이어 그리지도, 0으로 대체하지도 않는다 —
 *   아직 개통하지 않은 역이 "통행량 0"으로 읽히면 안 된다 (CLAUDE.md 3).
 * - y축은 0에서 시작한다 (N6). 눈금은 천 단위 콤마.
 * - 호버 크로스헤어와 **키보드 포커스가 같은 정보를 보여준다** (DESIGN §4.3).
 * - 툴팁은 값에 이르는 유일한 경로가 아니다 — "표로 보기" 쌍둥이를 함께 둔다 (N4).
 *
 * 애니메이션·트랜지션을 두지 않으므로 `prefers-reduced-motion`에서 줄일 동작이 없다.
 */

import { useId, useMemo, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";

import { formatCount } from "@/lib/format";
import { isCovidMonth } from "@/lib/station";
import type { MonthlyPoint } from "@/lib/station";

export interface TrendChartProps {
  points: MonthlyPoint[];
  caption?: string;
}

const PAD_LEFT = 62; // "1,200,000" 같은 눈금이 들어가는 폭
const PAD_RIGHT = 12;
const PAD_TOP = 16;
const PLOT_W = 660;
const PLOT_H = 180;
const AXIS_BAND = 22;

const WIDTH = PAD_LEFT + PLOT_W + PAD_RIGHT;
const HEIGHT = PAD_TOP + PLOT_H + AXIS_BAND;

const TIP_W = 100;
const TIP_H = 36;

const DASH = "—";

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

const readoutStyle: CSSProperties = {
  margin: 0,
  minHeight: 20,
  fontSize: 12,
  color: "var(--muted)",
  fontVariantNumeric: "tabular-nums",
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

/** "202003" → "2020-03" */
function monthLabel(month: string): string {
  return month.length === 6 ? `${month.slice(0, 4)}-${month.slice(4, 6)}` : month;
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

interface Sample {
  index: number;
  value: number;
}

/** 결측을 경계로 끊어진 구간들. 구간 사이는 잇지 않는다. */
function toSegments(points: MonthlyPoint[]): Sample[][] {
  const segments: Sample[][] = [];
  let current: Sample[] = [];

  points.forEach((point, index) => {
    if (point.value === null || !Number.isFinite(point.value)) {
      if (current.length > 0) segments.push(current);
      current = [];
      return;
    }
    current.push({ index, value: point.value });
  });
  if (current.length > 0) segments.push(current);

  return segments;
}

export default function TrendChart({ points, caption }: TrendChartProps) {
  const [asTable, setAsTable] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const readoutId = useId();

  const segments = useMemo(() => toSegments(points), [points]);

  const ticks = useMemo(() => {
    const max = Math.max(0, ...segments.flatMap((s) => s.map((p) => p.value)));
    return niceTicks(max);
  }, [segments]);
  const top = ticks[ticks.length - 1];

  const covid = useMemo(() => {
    const indices = points
      .map((point, index) => (isCovidMonth(point.month) ? index : -1))
      .filter((index) => index >= 0);
    if (indices.length === 0) return null;
    return { from: indices[0], to: indices[indices.length - 1] };
  }, [points]);

  const firstSampleIndex = segments.length > 0 ? segments[0][0].index : 0;
  const title = caption ?? "월별 통행량";
  const count = points.length;

  if (count === 0 || segments.length === 0) {
    return (
      <figure style={figureStyle}>
        {caption ? <figcaption style={captionStyle}>{caption}</figcaption> : null}
        <p style={noteStyle}>관측이 없어 표시하지 않았습니다.</p>
      </figure>
    );
  }

  const x = (index: number) =>
    count === 1 ? PAD_LEFT + PLOT_W / 2 : PAD_LEFT + (index / (count - 1)) * PLOT_W;
  const y = (value: number) => PAD_TOP + PLOT_H - (value / top) * PLOT_H;
  const baseline = PAD_TOP + PLOT_H;

  const linePath = (segment: Sample[]) =>
    segment
      .map((p, i) => `${i === 0 ? "M" : "L"} ${x(p.index)} ${y(p.value)}`)
      .join(" ");

  const areaPath = (segment: Sample[]) =>
    [
      `M ${x(segment[0].index)} ${baseline}`,
      ...segment.map((p) => `L ${x(p.index)} ${y(p.value)}`),
      `L ${x(segment[segment.length - 1].index)} ${baseline}`,
      "Z",
    ].join(" ");

  const activePoint = active === null ? null : points[active];
  const activeValue = activePoint?.value ?? null;

  const moveActive = (next: number) => {
    setActive(Math.min(count - 1, Math.max(0, next)));
  };

  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    // viewBox 좌표로 환산한 뒤 가장 가까운 달을 고른다
    const px = ((event.clientX - rect.left) / rect.width) * WIDTH;
    const ratio = (px - PAD_LEFT) / PLOT_W;
    moveActive(Math.round(ratio * (count - 1)));
  };

  const handleKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const current = active ?? firstSampleIndex;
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

  const cx = active === null ? 0 : x(active);
  // 툴팁이 그림 밖으로 나가지 않도록 반대쪽으로 접는다 (잘라내지 않는다)
  const tipX =
    cx + 8 + TIP_W <= PAD_LEFT + PLOT_W
      ? cx + 8
      : Math.max(PAD_LEFT, cx - 8 - TIP_W);

  return (
    <figure style={figureStyle}>
      {caption ? <figcaption style={captionStyle}>{caption}</figcaption> : null}

      <div style={headRowStyle}>
        {/* 호버·포커스가 같은 정보를 내놓는다 (DESIGN §4.3) */}
        <p id={readoutId} aria-live="polite" style={readoutStyle}>
          {activePoint
            ? `${monthLabel(activePoint.month)} · ${
                activeValue === null ? "관측 없음" : `${formatCount(activeValue)}명`
              }`
            : "차트에 마우스를 올리거나, 포커스를 두고 ←→ 키로 이동하세요"}
        </p>
        <button type="button" style={toggleStyle} onClick={() => setAsTable((v) => !v)}>
          {asTable ? "차트로 보기" : "표로 보기"}
        </button>
      </div>

      {asTable ? (
        <div style={{ overflowX: "auto", maxHeight: 320 }}>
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
              {title} · 결측은 {DASH}로 두고 0으로 채우지 않습니다
            </caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  style={{ ...cellStyle, borderBottom: "1px solid var(--axis)" }}
                >
                  월
                </th>
                <th
                  scope="col"
                  style={{ ...numCellStyle, borderBottom: "1px solid var(--axis)" }}
                >
                  통행량(명)
                </th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.month}>
                  <th scope="row" style={{ ...cellStyle, fontWeight: 400 }}>
                    {monthLabel(point.month)}
                    {isCovidMonth(point.month) ? (
                      <span style={{ marginLeft: 6, color: "var(--muted)" }}>코로나</span>
                    ) : null}
                  </th>
                  <td style={numCellStyle}>
                    {point.value === null ? DASH : formatCount(point.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <svg
          role="img"
          tabIndex={0}
          aria-label={title}
          aria-describedby={readoutId}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="xMidYMid meet"
          style={{ display: "block", width: "100%", height: "auto", touchAction: "none" }}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((prev) => prev ?? firstSampleIndex)}
          onBlur={() => setActive(null)}
          onKeyDown={handleKeyDown}
        >
          <title>{title}</title>

          {/* 코로나 구간 음영 — 중립 회색 10% (DESIGN §4.2) */}
          {covid ? (
            <g>
              <rect
                x={x(covid.from)}
                y={PAD_TOP}
                width={Math.max(2, x(covid.to) - x(covid.from))}
                height={PLOT_H}
                fill="var(--muted)"
                opacity={0.1}
              />
              <text
                x={x(covid.from) + 4}
                y={PAD_TOP + 11}
                fontSize={10}
                fill="var(--muted)"
              >
                코로나
              </text>
            </g>
          ) : null}

          {/* 그리드 — 1px 실선 hairline */}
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
                {formatCount(tick)}
              </text>
            </g>
          ))}

          {/* 면은 선과 같은 색의 10% 워시 */}
          {segments.map((segment) => (
            <path
              key={`area-${segment[0].index}`}
              d={areaPath(segment)}
              fill="var(--series-1)"
              opacity={0.1}
            />
          ))}

          {/* 선 — 2px, 둥근 조인. 구간 사이는 잇지 않는다 */}
          {segments.map((segment) =>
            segment.length === 1 ? (
              // 한 달만 남은 구간은 선이 보이지 않으므로 점으로 찍는다
              <circle
                key={`line-${segment[0].index}`}
                cx={x(segment[0].index)}
                cy={y(segment[0].value)}
                r={4}
                fill="var(--series-1)"
                stroke="var(--surface)"
                strokeWidth={2}
              />
            ) : (
              <path
                key={`line-${segment[0].index}`}
                d={linePath(segment)}
                fill="none"
                stroke="var(--series-1)"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ),
          )}

          {/* x축 — 연 눈금만 (월이 "01"로 끝나는 지점) */}
          <line
            x1={PAD_LEFT}
            x2={PAD_LEFT + PLOT_W}
            y1={baseline}
            y2={baseline}
            stroke="var(--axis)"
            strokeWidth={1}
          />
          {points.map((point, index) =>
            point.month.endsWith("01") ? (
              <g key={point.month}>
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
                  {point.month.slice(0, 4)}
                </text>
              </g>
            ) : null,
          )}

          {/* 크로스헤어 + 툴팁 */}
          {activePoint ? (
            <g pointerEvents="none">
              <line
                x1={cx}
                x2={cx}
                y1={PAD_TOP}
                y2={baseline}
                stroke="var(--axis)"
                strokeWidth={1}
              />
              {activeValue !== null ? (
                <circle
                  cx={cx}
                  cy={y(activeValue)}
                  r={4}
                  fill="var(--series-1)"
                  stroke="var(--surface)"
                  strokeWidth={2}
                />
              ) : null}
              <rect
                x={tipX}
                y={PAD_TOP + 4}
                width={TIP_W}
                height={TIP_H}
                rx={6}
                fill="var(--surface)"
                stroke="var(--border)"
                strokeWidth={1}
              />
              <text
                x={tipX + 8}
                y={PAD_TOP + 19}
                fontSize={10}
                fill="var(--muted)"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {monthLabel(activePoint.month)}
              </text>
              <text
                x={tipX + 8}
                y={PAD_TOP + 33}
                fontSize={12}
                fontWeight={600}
                fill="var(--ink)"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {activeValue === null ? "관측 없음" : formatCount(activeValue)}
              </text>
            </g>
          ) : null}
        </svg>
      )}

      {points.some((point) => point.value === null) ? (
        <p style={noteStyle}>
          관측이 없는 달은 선을 끊어 표시했습니다 — 0으로 채우지 않습니다.
        </p>
      ) : null}
    </figure>
  );
}
