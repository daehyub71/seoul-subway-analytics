"use client";

/**
 * 요일 프로파일 미니 막대 (DESIGN §2.1 우측 패널, §4.1 마크 규칙).
 *
 * 차트 라이브러리를 쓰지 않고 인라인 SVG로 그린다 — 이 프로젝트에는 차트 라이브러리가 없다.
 * 단일 계열이므로 범례 상자를 두지 않는다. 주말 막대는 계열 색 대신 muted로 낮춘다.
 */

import type { CSSProperties } from "react";

export interface SparklineProps {
  /** 7개 값 (월~일) */
  values: number[];
  label?: string;
}

const DOW = ["월", "화", "수", "목", "금", "토", "일"] as const;

const BAR_WIDTH = 24; // 막대 두께 상한 (DESIGN §4.1)
const BAR_GAP = 2; // 맞닿는 막대 사이 2px — 서피스가 비치는 간격이지 테두리가 아니다
const PLOT_HEIGHT = 40;
const AXIS_HEIGHT = 14;
const CORNER = 4;

const WIDTH = DOW.length * BAR_WIDTH + (DOW.length - 1) * BAR_GAP;
const HEIGHT = PLOT_HEIGHT + AXIS_HEIGHT;

const captionStyle: CSSProperties = {
  margin: "0 0 4px",
  fontSize: 11,
  color: "var(--muted)",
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

export default function Sparkline({ values, label }: SparklineProps) {
  const series = DOW.map((_, i) => {
    const v = values[i];
    return Number.isFinite(v) ? Math.max(0, v) : 0;
  });
  const max = Math.max(...series);
  const caption = label ?? "요일 프로파일";
  // 접근성 이름에 값을 함께 싣는다. 이 스파크라인은 좁은 패널에 있어 표 쌍둥이를
  // 붙일 자리가 없고, 값에 이르는 다른 경로는 아래의 '역 상세' 링크뿐이다.
  const title = `${caption} — ${DOW.map((d, i) => `${d} ${series[i].toLocaleString("en-US")}`).join(", ")}`;

  return (
    <figure style={{ margin: 0, maxWidth: WIDTH }}>
      {label ? <figcaption style={captionStyle}>{caption}</figcaption> : null}
      <svg
        role="img"
        aria-label={title}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ display: "block", width: "100%", height: "auto" }}
      >
        <title>{title}</title>
        {series.map((v, i) => {
          const x = i * (BAR_WIDTH + BAR_GAP);
          const height = max > 0 ? (v / max) * PLOT_HEIGHT : 0;
          const isWeekend = i >= 5; // 토·일
          return (
            <g key={DOW[i]}>
              {height > 0 ? (
                <path
                  d={barPath(x, PLOT_HEIGHT - height, BAR_WIDTH, height)}
                  fill={isWeekend ? "var(--muted)" : "var(--series-1)"}
                />
              ) : null}
              <text
                x={x + BAR_WIDTH / 2}
                y={PLOT_HEIGHT + 11}
                textAnchor="middle"
                fontSize={10}
                fill="var(--muted)"
              >
                {DOW[i]}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
