"use client";

/**
 * 지도 지표 선택 라디오 목록 (DESIGN §5, 와이어프레임 §2.1).
 *
 * 주의 문구(caveat)가 있는 지표는 툴팁 뒤에 숨기지 않고 선택지 옆에 **항상 노출**한다
 * (DESIGN D-9 / SPEC 2.2). 경고는 색만으로 전달하지 않고 표식 점 + 텍스트를 함께 쓴다.
 */

import type { CSSProperties } from "react";
import type { MetricDef } from "@/lib/metrics";

export interface MetricSelectorProps {
  metrics: MetricDef[];
  value: string;
  onChange: (id: string) => void;
}

const rowStyle: CSSProperties = {
  display: "block",
  padding: "6px 8px",
  margin: "0 -8px",
  borderRadius: 6,
  fontSize: 14,
  color: "var(--ink)",
  cursor: "pointer",
};

const subStyle: CSSProperties = {
  display: "block",
  margin: "2px 0 0 24px",
  fontSize: 12,
  lineHeight: 1.5,
  color: "var(--muted)",
};

const caveatStyle: CSSProperties = {
  display: "flex",
  gap: 6,
  margin: "4px 0 0 24px",
  fontSize: 12,
  lineHeight: 1.5,
  color: "var(--ink2)",
};

const markerDotStyle: CSSProperties = {
  flex: "none",
  width: 8,
  height: 8,
  marginTop: 5,
  borderRadius: "50%",
  background: "var(--warning)",
};

export default function MetricSelector({ metrics, value, onChange }: MetricSelectorProps) {
  return (
    <div role="radiogroup" aria-label="지도 지표">
      {metrics.map((metric) => {
        const caveatId = `metric-caveat-${metric.id}`;
        return (
          <label key={metric.id} style={rowStyle} htmlFor={`metric-${metric.id}`}>
            <input
              id={`metric-${metric.id}`}
              type="radio"
              name="map-metric"
              value={metric.id}
              checked={value === metric.id}
              onChange={() => onChange(metric.id)}
              aria-describedby={metric.caveat ? caveatId : undefined}
              style={{ margin: "0 8px 0 0", accentColor: "var(--series-1)", verticalAlign: -2 }}
            />
            <span>{metric.label}</span>
            <span style={subStyle}>{metric.sub}</span>
            {metric.caveat ? (
              // 경고 표식은 점 + "주의" 라벨 + 문구를 함께 둔다 — 색 단독 전달 금지
              <span id={caveatId} style={caveatStyle}>
                <span aria-hidden="true" style={markerDotStyle} />
                <span>
                  <strong style={{ fontWeight: 600 }}>주의 </strong>
                  {metric.caveat}
                </span>
              </span>
            ) : null}
          </label>
        );
      })}
    </div>
  );
}
