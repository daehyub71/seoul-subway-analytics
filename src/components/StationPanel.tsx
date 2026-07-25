"use client";

/**
 * 선택한 역 요약 패널 (DESIGN §2.1 우측 패널, §5).
 *
 * 값은 항상 잉크/뮤티드 색으로 쓰고, 유형의 정체성은 옆에 놓는 색 스와치가 담당한다
 * (DESIGN §4.1 — 계열 색을 글자에 입히지 않는다). 환승역은 노선 합산 기준임을 명시한다 (F4.5).
 */

import Link from "next/link";
import type { CSSProperties } from "react";
import { colorOf, type MetricDef } from "@/lib/metrics";
import { formatCount, formatIndex } from "@/lib/format";
import type { Station } from "@/lib/types";
import Sparkline from "./Sparkline";

export interface StationPanelProps {
  station: Station | null;
  metric: MetricDef;
  /** 스파크라인용 요일 7개 값 (월~일) — 없을 수 있다 */
  profile?: number[];
}

/** 역 유형 스와치용 구간 — 토요일지수 기준 (DESIGN §3.1) */
const TYPE_BINS = [0.55, 0.85, 1.15, 1.6];

const cardStyle: CSSProperties = {
  padding: 14,
  background: "var(--page)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  boxShadow: "none",
};

const chipStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  marginTop: 8,
  padding: "2px 9px",
  fontSize: 12,
  fontWeight: 600,
  color: "var(--ink)",
  border: "1px solid var(--border)",
  borderRadius: 999,
};

const statRowStyle: CSSProperties = {
  display: "flex",
  gap: 18,
  marginTop: 12,
};

const statKeyStyle: CSSProperties = { fontSize: 11, color: "var(--muted)" };

const statValueStyle: CSSProperties = {
  fontSize: 17,
  fontWeight: 600,
  color: "var(--ink)",
  fontVariantNumeric: "tabular-nums",
};

const noteStyle: CSSProperties = {
  margin: "10px 0 0",
  fontSize: 12,
  lineHeight: 1.5,
  color: "var(--muted)",
};

/** 결측은 0으로 대체하지 않고 채움표로 표시한다 (CLAUDE.md 규칙 3). */
function orDash(value: number | null, render: (n: number) => string): string {
  return value === null ? "—" : render(value);
}

export default function StationPanel({ station, metric, profile }: StationPanelProps) {
  if (station === null) {
    return (
      <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>지도에서 역을 선택하세요.</p>
    );
  }

  const isTransfer = station.lines.length > 1;
  const inflowValue = metric.id === "inflow" ? station.inflow : null;

  return (
    <div style={cardStyle}>
      <div style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.01em", color: "var(--ink)" }}>
        {station.name}
      </div>
      <div style={{ marginTop: 2, fontSize: 13, color: "var(--ink2)" }}>
        {station.lines.join(" · ")}
      </div>

      <span style={chipStyle}>
        <span
          aria-hidden="true"
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: colorOf(station.sat, TYPE_BINS),
          }}
        />
        {station.type}
      </span>

      <div style={statRowStyle}>
        <div>
          <div style={statKeyStyle}>토요일지수</div>
          <div style={statValueStyle}>{orDash(station.sat, (n) => formatIndex(n))}</div>
        </div>
        <div>
          <div style={statKeyStyle}>일요일지수</div>
          <div style={statValueStyle}>{orDash(station.sun, (n) => formatIndex(n))}</div>
        </div>
        <div>
          <div style={statKeyStyle}>일평균</div>
          <div style={statValueStyle}>{orDash(station.weekday_avg, formatCount)}</div>
        </div>
      </div>

      {/* 순유입률은 보조 지표 — 값 옆에 주의 문구를 항상 함께 보여준다 (D-9) */}
      {metric.id === "inflow" ? (
        <div style={{ marginTop: 12 }}>
          <div style={statKeyStyle}>{metric.label}</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
            <span style={statValueStyle}>
              {orDash(inflowValue, (n) => formatIndex(n, metric.digits))}
            </span>
            {metric.caveat ? (
              <span
                style={{
                  display: "flex",
                  gap: 6,
                  fontSize: 12,
                  lineHeight: 1.5,
                  color: "var(--ink2)",
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    flex: "none",
                    width: 8,
                    height: 8,
                    marginTop: 5,
                    borderRadius: "50%",
                    background: "var(--warning)",
                  }}
                />
                <span>
                  <strong style={{ fontWeight: 600 }}>주의 </strong>
                  {metric.caveat}
                </span>
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {profile ? (
        <div style={{ marginTop: 14 }}>
          <Sparkline values={profile} label={`${station.name} 요일 프로파일`} />
        </div>
      ) : null}

      {isTransfer ? <p style={noteStyle}>환승역 — 노선 합산 기준</p> : null}

      <Link href={`/station/${station.id}`} style={detailLinkStyle}>
        역 상세 →
      </Link>
    </div>
  );
}

/** 선택한 역에서 상세 페이지로 가는 유일한 통로다 (F1.5). */
const detailLinkStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  height: 30,
  marginTop: 14,
  padding: "0 10px",
  fontSize: 13,
  color: "var(--ink)",
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 6,
  textDecoration: "none",
};
