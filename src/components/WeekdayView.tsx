"use client";

/**
 * 요일 리듬의 재편 (F2) — 페이지 본문.
 *
 * 배치 순서가 곧 요구사항이다. 효과 크기 경고를 **어떤 차트보다 먼저** 두고(F2.5, DESIGN D-6),
 * 필터는 차트 카드 안이 아니라 그 위 한 줄에 모은다(DESIGN §4.3).
 * 축 범위를 따로 지정하지 않는다 — 변화가 −1% 수준이라 축을 자르면 즉시 과장이 된다 (N6).
 * 서술은 SPEC §2.3의 표현을 그대로 쓴다. 발견 2는 "완만한 약화"이며 '붕괴'는 쓰지 않는다.
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import CaveatBanner from "./CaveatBanner";
import DowChart from "./DowChart";
import Histogram from "./Histogram";
import RankTable from "./RankTable";
import StatTile from "./StatTile";

import { formatCount, formatDeltaPercent, formatIndex } from "@/lib/format";
import type { DowSlot, WeekdayShift } from "@/lib/types";
import { histogram, rankBy, shiftStats, shiftValues } from "@/lib/weekday";

export interface WeekdayViewProps {
  rows: WeekdayShift[];
  /** 기준연도 요일 프로파일 (월~일). 두 해 모두 관측된 역의 평균 */
  baseProfile: number[] | null;
  /** 비교연도 요일 프로파일 (월~일) */
  nowProfile: number[] | null;
  /** 프로파일 평균에 들어간 역 수 */
  profileStations: number;
  baseYear: number;
  currentYear: number;
  /** 동월 비교에 쓴 달 (예: 1~6월) */
  months: number[];
}

const SLOTS: { slot: DowSlot; short: string; label: string }[] = [
  { slot: "mon", short: "월", label: "월요일" },
  { slot: "fri", short: "금", label: "금요일" },
  { slot: "sat", short: "토", label: "토요일" },
  { slot: "sun", short: "일", label: "일요일" },
];

/**
 * 발견 2의 대학 인접역 — SPEC §2.3이 이름을 든 역이다.
 * 이름만 가져오고 값은 전부 데이터에서 읽는다.
 */
const UNIVERSITY_STATIONS = ["안암", "인하대", "신촌", "이대"];

const CARD: CSSProperties = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  padding: 24,
};

const H2: CSSProperties = { margin: "0 0 4px", fontSize: 20, fontWeight: 600 };

const CAPTION: CSSProperties = { margin: 0, fontSize: 13, color: "var(--muted)" };

const SLOT_BUTTON: CSSProperties = {
  font: "inherit",
  fontSize: 13,
  padding: "5px 14px",
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 6,
  cursor: "pointer",
};

/** 요일지수 차이는 부호가 방향이다 — 증가에도 부호를 붙인다. */
function formatSigned(value: number): string {
  return value > 0 ? `+${formatIndex(value, 3)}` : formatIndex(value, 3);
}

/** 비율(0~1)을 퍼센트로 — 변화량이 아니라 구성비이므로 + 부호는 떼어낸다. */
function formatRatio(ratio: number): string {
  return formatDeltaPercent(ratio).replace("+", "");
}

interface Evidence {
  id: string;
  name: string;
  base: number | null;
  now: number | null;
  delta: number | null;
}

function evidenceOf(row: WeekdayShift, slot: DowSlot): Evidence {
  return {
    id: row.id,
    name: row.name,
    base: row[`base_${slot}` as const],
    now: row[`now_${slot}` as const],
    delta: row[`d_${slot}` as const],
  };
}

/** 근거 역 목록 — 값은 전부 산출 데이터에서 읽은 것이며 여기서 만들지 않는다. */
function EvidenceList({ items, label }: { items: Evidence[]; label: string }) {
  if (items.length === 0) return null;
  return (
    <div style={{ marginTop: 12 }}>
      <p style={{ ...CAPTION, marginBottom: 4 }}>{label}</p>
      <ul
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "6px 16px",
          listStyle: "none",
          margin: 0,
          padding: 0,
          fontSize: 13,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {items.map((item) => (
          <li key={item.id}>
            <Link href={`/station/${item.id}`}>{item.name}</Link>{" "}
            <span style={{ color: "var(--ink2)" }}>
              {item.base === null ? "—" : formatIndex(item.base, 3)} →{" "}
              {item.now === null ? "—" : formatIndex(item.now, 3)}
              {item.delta === null ? "" : ` (${formatSigned(item.delta)})`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function WeekdayView({
  rows,
  baseProfile,
  nowProfile,
  profileStations,
  baseYear,
  currentYear,
  months,
}: WeekdayViewProps) {
  const [slot, setSlot] = useState<DowSlot>("mon");

  const stats = useMemo(() => shiftStats(rows, slot), [rows, slot]);
  const bins = useMemo(() => histogram(shiftValues(rows, slot)), [rows, slot]);

  // 경고 배너는 필터보다 위에 있으므로 선택 요일에 흔들리지 않는 값을 인용한다
  const monStats = useMemo(() => shiftStats(rows, "mon"), [rows]);
  const friStats = useMemo(() => shiftStats(rows, "fri"), [rows]);

  const monDown = useMemo(
    () => rankBy(rows, "mon", "asc").slice(0, 5).map((row) => evidenceOf(row, "mon")),
    [rows],
  );
  const friUp = useMemo(
    () => rankBy(rows, "fri", "desc").slice(0, 5).map((row) => evidenceOf(row, "fri")),
    [rows],
  );
  const universities = useMemo(
    () =>
      UNIVERSITY_STATIONS.map((name) => rows.find((row) => row.name === name))
        .filter((row): row is WeekdayShift => row !== undefined)
        .map((row) => evidenceOf(row, "fri")),
    [rows],
  );

  const current = SLOTS.find((item) => item.slot === slot) ?? SLOTS[0];
  const period = `${months[0]}~${months[months.length - 1]}월`;

  return (
    <main
      style={{
        flex: 1,
        width: "100%",
        maxWidth: 1280,
        margin: "0 auto",
        padding: "32px 16px 48px",
      }}
    >
      <h1 style={{ margin: 0, fontSize: 28, fontWeight: 600 }}>요일 리듬의 재편</h1>
      <p style={{ margin: "8px 0 24px", color: "var(--ink2)" }}>
        {baseYear}년 {period} → {currentYear}년 {period}, 두 기간 모두 관측된{" "}
        {formatCount(rows.length)}개 역의 요일지수 변화다.
      </p>

      {/* F2.5 / DESIGN D-6 — 어떤 차트보다 먼저 온다. 수치는 실제 분포에서 계산한다 */}
      <CaveatBanner>
        변화의 크기는 작습니다. Δ월요일지수 중앙값은{" "}
        {monStats ? `${formatIndex(monStats.median, 3)} (${formatDeltaPercent(monStats.median)})` : "—"}
        , Δ금요일지수 중앙값은{" "}
        {friStats ? `${formatIndex(friStats.median, 3)} (${formatDeltaPercent(friStats.median)})` : "—"}
        입니다. 개별 역의 차이가 전체 경향보다 크며, 방향은 일관되지만 크기는 크지
        않습니다. 아래 차트는 이 크기의 변화를 확대해 보여주는 것이 아니라 있는 그대로
        그린 것입니다.
      </CaveatBanner>

      {/* 필터 한 줄 — 히스토그램과 순위표를 함께 움직인다. 차트 카드 안에 넣지 않는다 */}
      {/* 누름 상태 버튼 묶음이다. radiogroup으로 알리면 ←→ 키로 옮겨 다닐 수 있어야 하는데
          여기는 버튼 하나하나가 탭 정지점이므로 RankTable과 같은 group + aria-pressed로 쓴다 */}
      <div
        role="group"
        aria-label="요일 선택"
        style={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
          marginTop: 24,
        }}
      >
        <span style={{ fontSize: 13, color: "var(--muted)", marginRight: 4 }}>요일</span>
        {SLOTS.map((item) => {
          const active = item.slot === slot;
          return (
            <button
              key={item.slot}
              type="button"
              aria-pressed={active}
              aria-label={item.label}
              onClick={() => setSlot(item.slot)}
              style={{
                ...SLOT_BUTTON,
                color: active ? "var(--ink)" : "var(--ink2)",
                fontWeight: active ? 600 : 400,
                borderColor: active ? "var(--axis)" : "var(--border)",
                background: active ? "var(--hover)" : "var(--surface)",
              }}
            >
              {item.short}
            </button>
          );
        })}
        <span style={{ fontSize: 13, color: "var(--muted)" }}>
          선택한 요일이 아래 분포와 순위표에 적용된다
        </span>
      </div>

      {/* 두 패널 — 콘텐츠 폭이 좁아지면(뷰포트 900px 미만) 한 열로 접힌다 */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(422px, 100%), 1fr))",
          gap: 24,
          marginTop: 16,
        }}
      >
        <section style={CARD} aria-labelledby="dow-profile-heading">
          <h2 id="dow-profile-heading" style={H2}>
            요일 프로파일 {baseYear} vs {currentYear}
          </h2>
          <p style={CAPTION}>
            두 해 모두 관측된 {formatCount(profileStations)}개 역의 요일별 통행량 평균이다.
          </p>
          <DowChart
            base={baseProfile}
            now={nowProfile}
            baseLabel={`${baseYear}`}
            nowLabel={`${currentYear}`}
            caption="요일별 통행량을 평일 평균으로 나눠 두 해를 같은 척도에 놓았다"
            normalize
          />
          {/* 표 쌍둥이(DESIGN §4.1)는 DowChart가 자체 토글로 제공한다 */}
        </section>

        <section style={CARD} aria-labelledby="dist-heading">
          <h2 id="dist-heading" style={H2}>
            Δ{current.label}지수 분포
          </h2>
          <p style={CAPTION}>
            {currentYear}년 지수에서 {baseYear}년 지수를 뺀 값이다. 축은 실제 최소·최대를
            그대로 쓴다.
          </p>

          {stats ? (
            <>
              <Histogram
                bins={bins}
                median={stats.median}
                q1={stats.q1}
                q3={stats.q3}
                caption={`${formatCount(stats.count)}개 역 · 중앙값과 사분위 기준선 표시`}
                formatValue={(v) => formatIndex(v, 3)}
              />
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: 12,
                  marginTop: 16,
                }}
              >
                <StatTile
                  label="중앙값"
                  value={formatIndex(stats.median, 3)}
                  note={formatDeltaPercent(stats.median)}
                />
                <StatTile
                  label="사분위 범위"
                  value={`${formatIndex(stats.q1, 3)} ~ ${formatIndex(stats.q3, 3)}`}
                  note="가운데 절반의 역이 이 안에 든다"
                />
                <StatTile
                  label="하락한 역"
                  value={formatRatio(stats.declinedRatio)}
                  note={`${formatCount(stats.count)}개 역 기준`}
                  caveat="방향의 일관성을 보는 값이며 변화의 크기와는 다르다"
                />
              </div>
              {/* 표 쌍둥이는 Histogram이 자체 토글로 제공한다 */}
            </>
          ) : (
            <p style={{ ...CAPTION, marginTop: 12 }}>
              분포를 그릴 만큼의 관측이 없다.
            </p>
          )}
        </section>
      </div>

      <section aria-labelledby="findings-heading" style={{ marginTop: 32 }}>
        <h2 id="findings-heading" style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>
          세 가지 발견
        </h2>

        <article style={{ ...CARD, marginTop: 12 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
            발견 1 — 월요일의 일관된 약화
          </h3>
          <p style={{ margin: "8px 0 0", color: "var(--ink2)" }}>
            크기는 작지만 {formatCount(rows.length)}개 역 중{" "}
            {monStats ? formatRatio(monStats.declinedRatio) : "—"}
            에서 방향이 일치하고, 사분위 범위
            {monStats
              ? ` (${formatIndex(monStats.q1, 3)} ~ ${formatIndex(monStats.q3, 3)})`
              : ""}{" "}
            전체가 음수다. 중앙값은{" "}
            {monStats ? formatIndex(monStats.median, 3) : "—"}으로 노이즈에 가까운 크기이며,
            이 발견의 근거는 크기가 아니라 방향의 일관성이다.
          </p>
          <EvidenceList items={monDown} label="Δ월요일지수 하락 상위 5개 역" />
        </article>

        <article style={{ ...CARD, marginTop: 16 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
            발견 2 — 대학가 금요일의 완만한 약화
          </h3>
          <p style={{ margin: "8px 0 0", color: "var(--ink2)" }}>
            대학 인접역 13곳이 모두 하락했고, 하락 폭의 중앙값 −0.020은 전체 중앙값
            {friStats ? ` ${formatIndex(friStats.median, 3)}` : ""}의 약 2배다. 다만 절대
            크기는 여전히 2% 수준이며, 초기 검증에서 하락 상위였던 충남권 역들은 수도권
            한정(R9)으로 분석에서 빠졌다.
          </p>
          <EvidenceList items={universities} label="대학 인접역의 Δ금요일지수" />
        </article>

        <article style={{ ...CARD, marginTop: 16 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
            발견 3 — 여가·공연 거점의 금요일 강화
          </h3>
          <p style={{ margin: "8px 0 0", color: "var(--ink2)" }}>
            전체 경향과 반대로 움직인 역이 있다. Δ금요일지수 상승 상위에는 올림픽공원·경마공원
            같은 여가·공연 거점이 올라온다. 이들은 소수의 역이므로 전체 분포를 바꾸지는
            않는다.
          </p>
          <EvidenceList items={friUp} label="Δ금요일지수 상승 상위 5개 역" />
        </article>
      </section>

      <RankTable rows={rows} slot={slot} />
    </main>
  );
}
