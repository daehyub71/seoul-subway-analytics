/**
 * 역 상세 본문 (DESIGN §2.5, F4.1~F4.5).
 *
 * 계산은 하지 않는다 — 페이지(서버 컴포넌트)가 넘긴 값을 배치하고 서식만 입힌다.
 * 결측은 0이 아니라 채움표(—)로 쓰고(CLAUDE.md 규칙 3), 순유입률은 신호가 약한
 * 보조 지표이므로 노출할 때 항상 주의 문구를 함께 보인다(SPEC §2.2, 규칙 5).
 */
import Link from "next/link";
import type { CSSProperties } from "react";

import DowChart from "./DowChart";
import StatTile from "./StatTile";
import TrendChart from "./TrendChart";
import { formatCount, formatDeltaPercent, formatIndex } from "@/lib/format";
import { colorOf, METRICS } from "@/lib/metrics";
import type { MonthlyPoint } from "@/lib/station";
import type { Station } from "@/lib/types";

export interface StationDetailProps {
  station: Station;
  /** 월별 통행량 (2015-01 ~ 2026-06). 결측 월은 value가 null이다 */
  monthly: MonthlyPoint[];
  /** 기준 연도 요일 프로파일 (월~일). 관측이 없으면 null */
  baseProfile: number[] | null;
  /** 현재 연도 요일 프로파일 (월~일). 관측이 없으면 null */
  nowProfile: number[] | null;
  baseYear: number;
  currentYear: number;
  /** 평일 일평균 기준 전체 순위. 통행량이 결측이면 null */
  rank: number | null;
  /** 순위 모집단(수록 역 수) */
  total: number;
  similar: Station[];
}

/** 역 유형 스와치용 구간 — 토요일지수 기준 (DESIGN §3.1). */
const TYPE_BINS = [0.55, 0.85, 1.15, 1.6];

/** 순유입률의 주의 문구·자릿수는 지표 정의를 단일 출처로 삼는다. */
const INFLOW_METRIC = METRICS.find((metric) => metric.id === "inflow");

const DASH = "—";

const cardStyle: CSSProperties = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  padding: 24,
  marginTop: 24,
};

const sectionTitleStyle: CSSProperties = {
  fontSize: 20,
  fontWeight: 600,
  margin: "0 0 12px",
};

const captionStyle: CSSProperties = {
  margin: "12px 0 0",
  fontSize: 13,
  color: "var(--muted)",
};

const chipStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "2px 9px",
  fontSize: 12,
  fontWeight: 600,
  color: "var(--ink)",
  border: "1px solid var(--border)",
  borderRadius: 999,
};

/** "201501" → "2015-01". */
function monthLabel(month: string): string {
  return `${month.slice(0, 4)}-${month.slice(4)}`;
}

export default function StationDetail({
  station,
  monthly,
  baseProfile,
  nowProfile,
  baseYear,
  currentYear,
  rank,
  total,
  similar,
}: StationDetailProps) {
  const isTransfer = station.lines.length > 1;
  const first = monthly.at(0);
  const last = monthly.at(-1);
  const periodLabel =
    first && last ? `${monthLabel(first.month)} ~ ${monthLabel(last.month)}` : DASH;

  return (
    <article>
      <Link href="/" style={{ fontSize: 13, color: "var(--ink2)" }}>
        ← 지도로
      </Link>

      <h1 style={{ fontSize: 28, fontWeight: 600, margin: "8px 0 0" }}>{station.name}</h1>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginTop: 6,
        }}
      >
        <span style={{ fontSize: 15, color: "var(--ink2)" }}>{station.lines.join(" · ")}</span>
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
      </div>

      {/* 환승역은 노선별로 나뉜 행을 합산한 값이다 — 밝히지 않으면 오독을 부른다 (F4.5) */}
      {isTransfer ? (
        <p style={{ margin: "8px 0 0", fontSize: 13, color: "var(--muted)" }}>
          환승역 — 노선 합산 기준
        </p>
      ) : null}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 12,
          marginTop: 20,
        }}
      >
        <StatTile
          label="일평균 통행량"
          value={station.weekday_avg === null ? DASH : `${formatCount(station.weekday_avg)}명`}
          note="평일 기준 · 승차 + 하차"
        />
        <StatTile
          label="회복률"
          value={station.recovery === null ? DASH : formatIndex(station.recovery)}
          note={
            station.recovery === null
              ? `${baseYear} 또는 ${currentYear} 상반기 관측이 없어 비교할 수 없다`
              : `${baseYear} 동월 대비 ${formatDeltaPercent(station.recovery - 1)}`
          }
        />
        <StatTile
          label="전체 순위"
          value={rank === null ? DASH : `${formatCount(rank)}위 / ${formatCount(total)}`}
          note="평일 일평균 통행량 기준"
        />
        <StatTile
          label="순유입률"
          value={
            station.inflow === null
              ? DASH
              : formatIndex(station.inflow, INFLOW_METRIC?.digits ?? 4)
          }
          note="(하차 − 승차) ÷ 전체"
          caveat={INFLOW_METRIC?.caveat}
        />
      </div>

      <section style={cardStyle}>
        <h2 style={sectionTitleStyle}>월별 통행량</h2>
        <TrendChart
          points={monthly}
          caption={`${periodLabel} · 음영은 코로나 구간(2020-02 ~ 2022-04)`}
        />
      </section>

      <div
        style={{
          display: "grid",
          // min()이 없으면 좁은 화면(≈350px 미만)에서 320px 트랙이 뷰포트를 넘겨
          // 페이지 본문이 가로로 밀린다 (WeekdayView와 같은 방식)
          gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))",
          gap: 24,
        }}
      >
        <section style={cardStyle}>
          <h2 style={sectionTitleStyle}>
            요일 프로파일 {baseYear} vs {currentYear}
          </h2>
          <DowChart
            base={baseProfile}
            now={nowProfile}
            baseLabel={`${baseYear}년`}
            nowLabel={`${currentYear}년`}
            caption="두 해를 각자의 평일(월~금) 평균 = 1로 맞춰 요일 모양만 비교한다 — 통행량 수준의 변화는 회복률과 월별 시계열이 보여준다"
            normalize
          />
        </section>

        <section style={cardStyle}>
          <h2 style={sectionTitleStyle}>유사한 역</h2>
          {similar.length > 0 ? (
            <ul
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                listStyle: "none",
                margin: 0,
                padding: 0,
              }}
            >
              {similar.map((other) => (
                <li key={other.id}>
                  <Link
                    href={`/station/${other.id}`}
                    style={{
                      display: "inline-block",
                      padding: "4px 10px",
                      fontSize: 13,
                      color: "var(--ink2)",
                      textDecoration: "none",
                      border: "1px solid var(--border)",
                      borderRadius: 999,
                    }}
                  >
                    {other.name}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
              같은 유형에서 비교할 역을 찾지 못했다.
            </p>
          )}
          <p style={captionStyle}>
            같은 역 유형({station.type}) 가운데 평일 일평균 통행량이 가장 가까운 역이다. 위치나
            노선이 아니라 요일 리듬과 규모만 본 &lsquo;유사&rsquo;다.
          </p>
        </section>
      </div>
    </article>
  );
}
