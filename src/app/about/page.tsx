/**
 * `/about` — 데이터와 한계 (F5.3).
 *
 * 출처·전처리 규칙·제외된 역·분석의 한계를 한 곳에 모은 정적 문서다.
 * 수치는 모두 SPEC.md와 `meta.json`에서 가져오며 이 페이지에서 새로 만들지 않는다.
 */
import type { Metadata } from "next";
import type { CSSProperties } from "react";

import AppFooter from "@/components/AppFooter";
import AppHeader from "@/components/AppHeader";
import { loadMeta } from "@/lib/data";
import { formatCount } from "@/lib/format";

export const metadata: Metadata = {
  title: "데이터와 한계 — 서울 지하철 분석",
  description:
    "데이터 출처와 기간, 전처리 규칙, 제외된 역, 그리고 이 분석으로 말할 수 없는 것들",
};

export const dynamic = "force-static";

const SECTION: CSSProperties = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  padding: 24,
  marginTop: 24,
};

const H2: CSSProperties = { fontSize: 20, fontWeight: 600, margin: "0 0 12px" };

const DT: CSSProperties = { fontSize: 15, fontWeight: 600, margin: "16px 0 4px" };

const DD: CSSProperties = { margin: 0, color: "var(--ink2)" };

/** 전처리 규칙 요약 (SPEC §4). */
const RULES: { id: string; title: string; body: string }[] = [
  {
    id: "R3",
    title: "환승역은 노선을 합산한다",
    body:
      "집계 단위는 (정규화 역명, 날짜)다. 환승역은 노선 수만큼 행이 나뉘어 있어 합산하지 않으면 실재하지 않는 급변이 나타난다 — 검증 과정에서 신촌 +1.31, 신도림 +0.89 같은 값이 관측되었고 합산 후 모두 사라졌다.",
  },
  {
    id: "R1",
    title: "인코딩은 파일별로 감지한다",
    body:
      "원본 CSV 50개에 UTF-8과 CP949가 섞여 있다. 파일명으로 추론하지 않고 UTF-8 디코딩 실패 시 CP949로 다시 읽는다 (CP949 10개: 2015~2022 연간 8개 + 202402, 202502).",
  },
  {
    id: "R2",
    title: "병기역명과 개명을 정규화한다",
    body:
      "괄호 이후를 제거하고(구의(광진구청) → 구의), 모든 공백을 없애며(동두천 중앙 → 동두천중앙), 개명된 역은 별칭으로 매핑한다(인천국제공항 → 인천공항1터미널, 쌍용동 → 쌍용). 정규화한 이름으로 좌표를 조인한다.",
  },
  {
    id: "R7",
    title: "비평일은 제외한다",
    body:
      "요일지수를 계산할 때 법정공휴일·대체공휴일·임시공휴일(선거일 포함)과 근로자의날(5/1)을 뺀다. 5월 1일은 관공서 공휴일이 아니지만 통행량이 같은 요일 중앙값의 0.64~0.79 수준으로 매년 일관되게 떨어진다.",
  },
  {
    id: "R9",
    title: "수도권으로 한정한다",
    body:
      "원본은 서울시 데이터지만 장항선·경춘선 등을 통해 충남·강원 역이 섞여 있다. 분석 모집단을 서울·경기·인천으로 한정한다 — 요일 리듬 검증에서 하락 상위권이 전부 충남권 대학가로 나와 '서울의 요일 리듬'이라는 서술과 근거가 어긋났기 때문이다.",
  },
];

/** 분석의 한계 (SPEC §9). */
const LIMITS: { title: string; body: string }[] = [
  { title: "시간대 정보 없음", body: "일별 총계만 존재한다. 출퇴근 피크 분석은 불가능하다." },
  { title: "OD 정보 없음", body: "어느 역에서 어디로 이동했는지 알 수 없다." },
  { title: "인구통계 없음", body: "연령·성별 정보가 없다." },
  {
    title: "환승 통행 불가시",
    body: "환승역 내부의 환승은 승하차로 기록되지 않는다.",
  },
  {
    title: "교통카드 기준",
    body: "현금·무임 승차 등 일부 통행이 누락될 수 있다.",
  },
  {
    title: "행정구역 경계",
    body:
      "서울시 데이터지만 경기·인천 구간 역이 포함된다. 이 대시보드는 R9로 수도권 밖 역을 제외해 대응했다.",
  },
  {
    title: "인과 추론 범위",
    body:
      "개통 효과의 결론은 우이신설선 사례에 한정된다. 다른 노선으로 일반화할 수 없다.",
  },
  {
    title: "요일 리듬 변화의 효과 크기",
    body: "요일지수 변화는 −1% 수준이다. 방향은 일관하지만 크기는 작다.",
  },
];

export default function AboutPage() {
  const meta = loadMeta();
  const { period, counts, excluded, notes } = meta;

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
      {/* `/about`은 헤더 메뉴에 없는 화면이므로 어떤 링크도 현재 페이지가 아니다 */}
      <AppHeader />

      <main
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 1280,
          margin: "0 auto",
          padding: "32px 16px 48px",
        }}
      >
        <h1 style={{ fontSize: 28, fontWeight: 600, margin: 0 }}>데이터와 한계</h1>
        <p style={{ margin: "8px 0 0", color: "var(--ink2)" }}>
          이 대시보드가 무엇을 근거로 말하고 있으며, 무엇은 말할 수 없는지 정리한다.
        </p>

        <section style={SECTION}>
          <h2 style={H2}>데이터 출처와 기간</h2>
          <dl style={{ margin: 0 }}>
            <dt style={{ ...DT, marginTop: 0 }}>출처</dt>
            <dd style={DD}>{meta.source}</dd>
            <dt style={DT}>기간</dt>
            <dd style={DD}>
              {period.from} ~ {period.to} (약 248만 행). 요일 리듬 비교는{" "}
              {period.base_year}년과 {period.current_year}년의 같은 달(
              {period.months.join("·")}월)끼리 맞춰 계절 교란을 없앤다.
            </dd>
            <dt style={DT}>수록 역</dt>
            <dd style={DD}>
              {formatCount(counts.stations)}개. 이 가운데 두 기간 모두 관측된{" "}
              {formatCount(counts.compared)}개 역이 요일 리듬 변화 비교 대상이다.
            </dd>
            <dt style={DT}>최소 규모 기준</dt>
            <dd style={DD}>
              해당 기간 평일 일평균 통행량 {formatCount(counts.min_weekday_volume)}명
              이상인 역만 지표 산출 대상으로 삼는다. 규모가 작으면 중앙값이 몇 건의
              변동에 크게 흔들리기 때문이다.
            </dd>
            <dt style={DT}>통행량 정의</dt>
            <dd style={DD}>승차총승객수 + 하차총승객수. {notes.transfer}.</dd>
          </dl>
        </section>

        <section style={SECTION}>
          <h2 style={H2}>전처리 규칙 요약</h2>
          <p style={{ margin: 0, color: "var(--ink2)" }}>
            원본 CSV는 브라우저로 전송하지 않는다. 아래 규칙을 적용한 파이프라인이
            사전집계 JSON을 만들고, 이 화면은 그 JSON만 읽는다.
          </p>
          <dl style={{ margin: 0 }}>
            {RULES.map((rule) => (
              <div key={rule.id}>
                <dt style={DT}>
                  <span style={{ color: "var(--muted)", fontWeight: 400 }}>
                    {rule.id}
                  </span>{" "}
                  {rule.title}
                </dt>
                <dd style={DD}>{rule.body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section style={SECTION}>
          <h2 style={H2}>제외된 역</h2>

          <h3 style={{ ...DT, marginTop: 0, fontSize: 15 }}>
            수도권 밖 {excluded.non_metro.length}개 역 (R9)
          </h3>
          <p style={{ ...DD, margin: "0 0 8px" }}>
            충남·강원 구간 역이다. &lsquo;서울의 요일 리듬&rsquo;을 말하려면 모집단이
            수도권이어야 하므로 분석에서 제외했다.
          </p>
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
            {excluded.non_metro.map((name) => (
              <li
                key={name}
                style={{
                  fontSize: 13,
                  color: "var(--ink2)",
                  border: "1px solid var(--border)",
                  borderRadius: 4,
                  padding: "2px 8px",
                }}
              >
                {name}
              </li>
            ))}
          </ul>

          <h3 style={{ ...DT, fontSize: 15 }}>
            좌표를 찾지 못한 {excluded.missing_coords.length}개 역
          </h3>
          <p style={{ ...DD, margin: 0 }}>
            {excluded.missing_coords.join(", ")} — 세 개의 좌표 파일 어디에도 없다.
            해결할 방법이 없어 지도에서만 제외하며, 조용히 빠뜨리지 않고 여기에 밝힌다.
          </p>
        </section>

        <section style={SECTION}>
          <h2 style={H2}>분석의 한계</h2>
          <p style={{ margin: 0, color: "var(--ink2)" }}>
            아래는 분석 방법이 아니라 데이터 자체의 한계다. 더 나은 처리로 없앨 수 없다.
          </p>
          <dl style={{ margin: 0 }}>
            {LIMITS.map((limit) => (
              <div key={limit.title}>
                <dt style={DT}>{limit.title}</dt>
                <dd style={DD}>{limit.body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section style={SECTION}>
          <h2 style={H2}>순유입률이 보조 지표인 이유</h2>
          <p style={{ margin: 0, color: "var(--ink2)" }}>
            순유입률 <code>(하차 − 승차) ÷ (하차 + 승차)</code>은 당초 주력 지표로
            검토했으나 신호가 약해 기각했다. 평일 중앙값 −0.009, 사분위 범위 −0.028 ~
            +0.010으로 대부분의 역이 ±3% 안에 몰린다. 일별 총계 데이터에서는 왕복 통행이
            하루 안에 상쇄되기 때문이다.
          </p>
          <p style={{ margin: "12px 0 0", color: "var(--ink2)" }}>
            상위권에도 업무지구가 아니라 한강진·역촌 같은 역이 올라오고, 최하위인
            장암(−0.45)은 종착역·차량기지라는 특수성일 뿐이다. 그래서 지도와 역 상세의
            보조 지표로만 두고, 노출할 때는 항상 주의 문구를 함께 보인다.
          </p>
          <p style={{ margin: "12px 0 0", color: "var(--muted)", fontSize: 13 }}>
            {notes.inflow} · {notes.holidays}
          </p>
        </section>
      </main>

      <AppFooter meta={meta} />
    </div>
  );
}
