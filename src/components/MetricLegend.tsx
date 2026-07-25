"use client";

/**
 * 지도 범례 — 발산 5단계 램프 + 의미 기준 구간 경계 + **실제 분포의 사분위 값** (F1.4, DESIGN §2.1).
 *
 * 구간 경계만 보여주면 평일 우위형 쏠림(74%)을 읽을 수 없으므로 실제 사분위를 함께 표시한다.
 * 크기 채널(통행량)은 별도 크기 키로 설명한다.
 */

import type { CSSProperties } from "react";
import { DIVERGING, type MetricDef } from "@/lib/metrics";
import { formatIndex } from "@/lib/format";

export interface MetricLegendProps {
  metric: MetricDef;
  /** 길이 5 — 발산 단계별 역 개수 */
  counts: number[];
  /** quartiles()가 산출한 실제 분포 (25% / 중앙값 / 75%) */
  quartiles: [number, number, number] | null;
}

const numberRowStyle: CSSProperties = {
  position: "relative",
  height: 16,
  marginTop: 5,
  fontSize: 11,
  color: "var(--muted)",
  fontVariantNumeric: "tabular-nums",
};

const polesStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  marginTop: 2,
  fontSize: 11,
  color: "var(--ink2)",
};

const quartileRowStyle: CSSProperties = {
  display: "flex",
  gap: 10,
  flexWrap: "wrap",
  marginTop: 8,
  fontSize: 11,
  color: "var(--muted)",
  fontVariantNumeric: "tabular-nums",
};

const sizeKeyStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  marginTop: 10,
  paddingTop: 10,
  borderTop: "1px solid var(--border)",
  fontSize: 11,
  color: "var(--muted)",
};

/** 단계 i가 가리키는 값 범위를 사람이 읽는 문자열로 만든다. */
function stepRangeLabel(index: number, bins: number[], digits: number): string {
  if (index === 0) return `< ${formatIndex(bins[0], digits)}`;
  if (index >= bins.length) return `≥ ${formatIndex(bins[bins.length - 1], digits)}`;
  return `${formatIndex(bins[index - 1], digits)} ~ ${formatIndex(bins[index], digits)}`;
}

export default function MetricLegend({ metric, counts, quartiles }: MetricLegendProps) {
  const { bins, digits } = metric;

  return (
    <div>
      {/* 페이지의 h1 바로 아래 단계다 — 크기는 13px이지만 단계를 건너뛰지 않는다 */}
      <h2 style={{ margin: "0 0 2px", fontSize: 13, fontWeight: 600, color: "var(--ink)" }}>
        {metric.label}
      </h2>
      <p style={{ margin: "0 0 10px", fontSize: 12, color: "var(--muted)" }}>{metric.sub}</p>

      {/* 발산 5단계 — 맞닿는 마크 사이 2px 서피스 간격 (DESIGN §4.1).
          구간과 역 개수는 마우스 툴팁(title)에만 두지 않고 보조기술에도 읽히게 한다 (N4) */}
      <div role="list" style={{ display: "flex", gap: 2 }}>
        {DIVERGING.map((color, i) => {
          const stepLabel = `${stepRangeLabel(i, bins, digits)} · ${counts[i] ?? 0}개 역`;
          return (
            <div
              key={color}
              role="listitem"
              aria-label={stepLabel}
              title={stepLabel}
              style={{ flex: 1, height: 12, borderRadius: 2, background: color }}
            />
          );
        })}
      </div>

      {/* 의미 기준 구간 경계 — 각 경계를 단계 사이 간격 위에 놓는다 */}
      <div style={numberRowStyle}>
        {bins.map((edge, j) => (
          <span
            key={edge}
            style={{
              position: "absolute",
              left: `${((j + 1) / (bins.length + 1)) * 100}%`,
              transform: "translateX(-50%)",
              whiteSpace: "nowrap",
            }}
          >
            {formatIndex(edge, digits)}
          </span>
        ))}
      </div>

      <div style={polesStyle}>
        <span>{metric.low}</span>
        <span>{metric.high}</span>
      </div>

      {/* F1.4 — 구간 경계와 별개로 실제 분포를 함께 보여준다 */}
      <div style={quartileRowStyle}>
        <span style={{ color: "var(--ink2)" }}>실제 분포</span>
        {quartiles ? (
          <>
            <span>25% {formatIndex(quartiles[0], digits)}</span>
            <span>중앙값 {formatIndex(quartiles[1], digits)}</span>
            <span>75% {formatIndex(quartiles[2], digits)}</span>
          </>
        ) : (
          <span>표본이 4개 미만이라 사분위를 산출하지 않습니다</span>
        )}
      </div>

      <div style={sizeKeyStyle}>
        <svg width="66" height="20" aria-hidden="true" style={{ display: "block" }}>
          <circle cx="6" cy="14" r="3" fill="var(--muted)" />
          <circle cx="24" cy="12" r="6" fill="var(--muted)" />
          <circle cx="50" cy="10" r="9" fill="var(--muted)" />
        </svg>
        <span>원 크기 = 일평균 통행량</span>
      </div>
    </div>
  );
}
