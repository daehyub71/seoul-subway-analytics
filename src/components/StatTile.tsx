"use client";

/**
 * 스탯 타일 (DESIGN §5 `StatTile`, §2.4·§2.5 상단 카드).
 *
 * 값 서식은 호출부가 이미 끝낸 상태로 받는다 — 이 컴포넌트는 표시만 한다.
 * 값은 24px/600에 **비례 숫자**를 쓴다. tabular-nums는 세로로 줄맞춤이 필요한
 * 표 셀·축 눈금 전용이며, 큰 숫자에 걸면 자간이 헐거워 보인다 (DESIGN §3.2).
 */

import type { CSSProperties } from "react";

export interface StatTileProps {
  /** 문장형 라벨. 끝에 콜론을 붙이지 않는다 */
  label: string;
  /** 호출부에서 이미 서식을 끝낸 값 */
  value: string;
  note?: string;
  /** 신호가 약한 지표의 주의 문구 — 점 + 라벨과 함께 표시한다 */
  caveat?: string;
}

const tileStyle: CSSProperties = {
  padding: "12px 14px",
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 8,
};

const labelStyle: CSSProperties = {
  margin: 0,
  fontSize: 13,
  lineHeight: 1.5,
  color: "var(--muted)",
};

const valueStyle: CSSProperties = {
  margin: "2px 0 0",
  fontSize: 24,
  fontWeight: 600,
  lineHeight: 1.3,
  color: "var(--ink)",
  // 비례 숫자를 명시한다 — 큰 값에 tabular-nums를 쓰지 않는다 (DESIGN §3.2)
  fontVariantNumeric: "normal",
};

const noteStyle: CSSProperties = {
  margin: "4px 0 0",
  fontSize: 13,
  lineHeight: 1.6,
  color: "var(--ink2)",
};

const caveatStyle: CSSProperties = {
  display: "flex",
  alignItems: "flex-start",
  gap: 6,
  margin: "6px 0 0",
  fontSize: 13,
  lineHeight: 1.6,
  color: "var(--ink2)",
};

// CaveatBanner와 같은 짝 — 8px 상태색 점은 항상 "주의" 라벨을 동반한다
const dotStyle: CSSProperties = {
  flex: "0 0 8px",
  width: 8,
  height: 8,
  marginTop: 6,
  borderRadius: "50%",
  background: "var(--warning)",
};

const caveatLabelStyle: CSSProperties = {
  marginRight: 4,
  fontWeight: 600,
  color: "var(--ink)",
};

export default function StatTile({ label, value, note, caveat }: StatTileProps) {
  return (
    <div style={tileStyle}>
      <p style={labelStyle}>{label}</p>
      <p style={valueStyle}>{value}</p>
      {note ? <p style={noteStyle}>{note}</p> : null}
      {caveat ? (
        <p style={caveatStyle}>
          <span aria-hidden="true" style={dotStyle} />
          <span>
            <span style={caveatLabelStyle}>주의</span>
            {caveat}
          </span>
        </p>
      ) : null}
    </div>
  );
}
