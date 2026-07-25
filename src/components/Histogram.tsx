"use client";

/**
 * Δ요일지수 분포 히스토그램 (DESIGN §4.2 — `/weekday`).
 *
 * 단일 계열이므로 **범례 상자를 두지 않는다** — 캡션이 무엇을 센 것인지 말한다 (DESIGN §4.1).
 * 중앙값은 2px 실선, 사분위(q1·q3)는 1px 축선으로 그린다.
 * y축은 0에서 시작하고, x축은 `histogram()`이 실제 최소·최대로 만든 구간을 그대로 쓴다 (N6).
 *
 * 애니메이션·트랜지션을 두지 않으므로 `prefers-reduced-motion`에서 줄일 동작이 없다.
 */

import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { formatCount, formatIndex } from "@/lib/format";
import type { HistogramBin } from "@/lib/weekday";

export interface HistogramProps {
  bins: HistogramBin[];
  median: number;
  q1: number;
  q3: number;
  caption?: string;
  /** x축 값 서식 — 기본은 소수점 3자리 */
  formatValue?: (v: number) => string;
}

const BAR_MAX = 24; // 막대 두께 상한 (DESIGN §4.1)
const BAR_GAP = 2; // 맞닿는 막대 사이 서피스 간격

const PAD_LEFT = 40;
const PAD_RIGHT = 12;
const PAD_TOP = 22; // 중앙값 라벨 자리
const PLOT_W = 384;
const PLOT_H = 150;
const AXIS_BAND = 20;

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

const summaryStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 12,
  margin: "8px 0 0",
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
function niceTicks(max: number, count = 3): number[] {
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

export default function Histogram({
  bins,
  median,
  q1,
  q3,
  caption,
  formatValue,
}: HistogramProps) {
  const [asTable, setAsTable] = useState(false);

  const format = useMemo(
    () => formatValue ?? ((v: number) => formatIndex(v, 3)),
    [formatValue],
  );

  const domain = useMemo(() => {
    if (bins.length === 0) return null;
    const from = bins[0].from;
    const to = bins[bins.length - 1].to;
    return to > from ? { from, to } : null;
  }, [bins]);

  const ticks = useMemo(
    () => niceTicks(Math.max(0, ...bins.map((b) => b.count))),
    [bins],
  );
  const top = ticks[ticks.length - 1];

  const title = caption ?? "Δ요일지수 분포";

  if (bins.length === 0 || domain === null) {
    return (
      <figure style={figureStyle}>
        {caption ? <figcaption style={captionStyle}>{caption}</figcaption> : null}
        <p style={noteStyle}>표시할 구간이 없습니다.</p>
      </figure>
    );
  }

  const x = (v: number) =>
    PAD_LEFT + ((v - domain.from) / (domain.to - domain.from)) * PLOT_W;
  const y = (v: number) => PAD_TOP + PLOT_H - (v / top) * PLOT_H;

  // x 눈금: 최소·최대 + 범위 안에 0이 있으면 0 (없으면 중앙값 자리 대신 중점)
  const zeroInside = domain.from < 0 && domain.to > 0;
  const xTicks = zeroInside
    ? [domain.from, 0, domain.to]
    : [domain.from, (domain.from + domain.to) / 2, domain.to];

  const medianX = x(median);
  // 라벨이 그림 밖으로 나가지 않도록 안쪽으로 물린다 (잘라내지 않는다)
  const medianLabelX = Math.min(
    Math.max(medianX, PAD_LEFT + 34),
    PAD_LEFT + PLOT_W - 34,
  );

  return (
    <figure style={figureStyle}>
      {caption ? <figcaption style={captionStyle}>{caption}</figcaption> : null}

      <div style={headRowStyle}>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>세로축 = 역 개수</span>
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
              {title} · 중앙값 {format(median)} · 사분위 {format(q1)} ~ {format(q3)}
            </caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  style={{ ...cellStyle, borderBottom: "1px solid var(--axis)" }}
                >
                  구간
                </th>
                <th
                  scope="col"
                  style={{ ...numCellStyle, borderBottom: "1px solid var(--axis)" }}
                >
                  역 개수
                </th>
              </tr>
            </thead>
            <tbody>
              {bins.map((bin) => (
                <tr key={`${bin.from}-${bin.to}`}>
                  <th scope="row" style={{ ...cellStyle, fontWeight: 400 }}>
                    {format(bin.from)} ~ {format(bin.to)}
                  </th>
                  <td style={numCellStyle}>{formatCount(bin.count)}</td>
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

          {/* 막대 — 단일 계열이므로 전부 계열 1 색 */}
          {bins.map((bin) => {
            const left = x(bin.from);
            const slot = x(bin.to) - left;
            const width = Math.min(BAR_MAX, Math.max(1, slot - BAR_GAP));
            const height = top > 0 ? (bin.count / top) * PLOT_H : 0;
            if (height <= 0) return null;
            return (
              <path
                key={`${bin.from}-${bin.to}`}
                d={barPath(
                  left + (slot - width) / 2,
                  PAD_TOP + PLOT_H - height,
                  width,
                  height,
                )}
                fill="var(--series-1)"
              >
                <title>{`${format(bin.from)} ~ ${format(bin.to)} · ${formatCount(bin.count)}개 역`}</title>
              </path>
            );
          })}

          {/* 사분위 — 1px 축선 */}
          {[q1, q3].map((value, i) => (
            <line
              key={i === 0 ? "q1" : "q3"}
              x1={x(value)}
              x2={x(value)}
              y1={PAD_TOP}
              y2={PAD_TOP + PLOT_H}
              stroke="var(--axis)"
              strokeWidth={1}
            />
          ))}

          {/* 중앙값 — 2px 실선 + 작은 라벨 */}
          <line
            x1={medianX}
            x2={medianX}
            y1={PAD_TOP - 4}
            y2={PAD_TOP + PLOT_H}
            stroke="var(--ink)"
            strokeWidth={2}
          />
          <text
            x={medianLabelX}
            y={PAD_TOP - 9}
            textAnchor="middle"
            fontSize={10}
            fill="var(--ink2)"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            중앙값 {format(median)}
          </text>

          {/* x축 */}
          <line
            x1={PAD_LEFT}
            x2={PAD_LEFT + PLOT_W}
            y1={PAD_TOP + PLOT_H}
            y2={PAD_TOP + PLOT_H}
            stroke="var(--axis)"
            strokeWidth={1}
          />
          {xTicks.map((tick, i) => (
            <text
              key={tick}
              x={x(tick)}
              y={PAD_TOP + PLOT_H + 14}
              textAnchor={i === 0 ? "start" : i === xTicks.length - 1 ? "end" : "middle"}
              fontSize={10}
              fill="var(--muted)"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {format(tick)}
            </text>
          ))}
        </svg>
      )}

      {/* q1·q3 선의 뜻은 색이 아니라 이 줄이 알려준다 */}
      <p style={summaryStyle}>
        <span>중앙값 {format(median)}</span>
        <span>
          사분위 {format(q1)} ~ {format(q3)}
        </span>
      </p>
    </figure>
  );
}
