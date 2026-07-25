/**
 * `/station/[id]` — 역 상세 페이지 (F4).
 *
 * 서버 컴포넌트에서 산출 JSON을 읽어 필요한 만큼만 계산해 넘긴다 (PLAN §1.2).
 * 라우트 파라미터는 ASCII 슬러그다 — 정적 생성에서 파라미터가 파일명이 되므로
 * 한글 파일명은 배포를 깨뜨린다 (CLAUDE.md 규칙 6, 워크스페이스 실제 사고).
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import AppFooter from "@/components/AppFooter";
import AppHeader from "@/components/AppHeader";
import StationDetail from "@/components/StationDetail";
import { loadDowSeries, loadMeta, loadMonthly, loadStations } from "@/lib/data";
import { dowProfileOf, monthlyOf, similarStations } from "@/lib/station";

interface StationPageProps {
  params: Promise<{ id: string }>;
}

/** 생성한 슬러그 외의 경로는 빌드 시점에 고정한다 — 알 수 없는 id는 404다. */
export const dynamicParams = false;

export function generateStaticParams(): { id: string }[] {
  return loadStations().map((station) => ({ id: station.id }));
}

export async function generateMetadata({ params }: StationPageProps): Promise<Metadata> {
  const { id } = await params;
  const station = loadStations().find((s) => s.id === id);

  if (!station) {
    return { title: "역을 찾을 수 없습니다 — 서울 지하철 분석" };
  }

  return {
    title: `${station.name}역 상세 — 서울 지하철 분석`,
    description: `${station.name}(${station.lines.join(
      " · ",
    )})의 월별 통행량, 요일 프로파일, 회복률과 전체 순위`,
  };
}

export default async function StationPage({ params }: StationPageProps) {
  const { id } = await params;

  const stations = loadStations();
  const station = stations.find((s) => s.id === id);
  if (!station) notFound();

  const meta = loadMeta();
  const monthly = monthlyOf(loadMonthly(), station.id);
  const dowSeries = loadDowSeries();
  const baseYear = meta.period.base_year;
  const currentYear = meta.period.current_year;

  // 평일 일평균 기준 전체 순위 — 결측은 순위에서 뺀다(0으로 대체하지 않는다, 규칙 3)
  const volume = station.weekday_avg;
  const rank =
    volume === null
      ? null
      : stations.filter((s) => s.weekday_avg !== null && s.weekday_avg > volume).length + 1;

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
      {/* 역 상세는 헤더 메뉴에 없는 목적지다 — 현재 페이지로 표시할 링크가 없다 (DESIGN §1.2) */}
      <AppHeader />

      <main
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 1280,
          margin: "0 auto",
          padding: "24px 16px 48px",
        }}
      >
        <StationDetail
          station={station}
          monthly={monthly}
          baseProfile={dowProfileOf(dowSeries, station.id, String(baseYear))}
          nowProfile={dowProfileOf(dowSeries, station.id, String(currentYear))}
          baseYear={baseYear}
          currentYear={currentYear}
          rank={rank}
          total={stations.length}
          similar={similarStations(station, stations)}
        />
      </main>

      <AppFooter meta={meta} />
    </div>
  );
}
