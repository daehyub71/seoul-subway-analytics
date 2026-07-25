"use client";

/**
 * 주의 배너 (DESIGN §5 `CaveatBanner`, F2.5).
 *
 * 효과 크기가 작다는 사실을 차트보다 **먼저** 알리는 자리다 (D-6).
 * 상태색 `warning`은 점 하나로만 쓰고 항상 "주의" 라벨과 짝지어 둔다 —
 * 색만으로 정보를 전달하지 않는다 (DESIGN §3.1 상태 색, §6).
 */

import type { CSSProperties, ReactNode } from "react";

export interface CaveatBannerProps {
  children: ReactNode;
}

const bannerStyle: CSSProperties = {
  display: "flex",
  alignItems: "flex-start",
  gap: 8,
  padding: "12px 14px",
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 8,
};

// 8px 점 — 13px/1.7 본문의 첫 줄 가운데에 맞춘다
const dotStyle: CSSProperties = {
  flex: "0 0 8px",
  width: 8,
  height: 8,
  marginTop: 7,
  borderRadius: "50%",
  background: "var(--warning)",
};

const bodyStyle: CSSProperties = {
  fontSize: 13,
  lineHeight: 1.7,
  color: "var(--ink2)",
};

const labelStyle: CSSProperties = {
  marginRight: 6,
  fontWeight: 600,
  color: "var(--ink)",
};

export default function CaveatBanner({ children }: CaveatBannerProps) {
  return (
    <div role="note" style={bannerStyle}>
      <span aria-hidden="true" style={dotStyle} />
      <div style={bodyStyle}>
        {/* 라벨은 잉크 색이다 — 글자에 상태색을 입히지 않는다 (DESIGN §4.1) */}
        <span style={labelStyle}>주의</span>
        {children}
      </div>
    </div>
  );
}
