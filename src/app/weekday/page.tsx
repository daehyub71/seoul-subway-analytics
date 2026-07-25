/**
 * `/weekday` — 요일 리듬의 재편 (F2).
 *
 * 서버에서 산출 JSON을 읽고, 집계까지 끝낸 값만 클라이언트로 넘긴다 (PLAN §1.1).
 * 요일 프로파일은 **두 해 모두 관측된 역**으로만 평균한다 — 한쪽 해에만 있는 역을 섞으면
 * 모집단이 달라져 두 막대를 나란히 놓을 수 없다.
 */
import type { Metadata } from "next";

import AppFooter from "@/components/AppFooter";
import AppHeader from "@/components/AppHeader";
import WeekdayView from "@/components/WeekdayView";
import { loadDowSeries, loadMeta, loadStations, loadWeekdayShift } from "@/lib/data";
import { dowProfileOf } from "@/lib/station";
import type { DowSeries } from "@/lib/types";

export const metadata: Metadata = {
  title: "요일 리듬의 재편 — 서울 지하철 분석",
  description:
    "2019년과 2026년 상반기의 요일지수를 비교한다. 변화의 방향은 일관되지만 크기는 −1% 수준으로 작다.",
};

export const dynamic = "force-static";

interface AggregateProfiles {
  base: number[] | null;
  now: number[] | null;
  /** 평균에 들어간 역 수 */
  count: number;
}

/** 역별 요일 프로파일(월~일)을 두 해 모두 관측된 역에 한해 평균한다. */
function aggregateProfiles(
  series: DowSeries,
  ids: string[],
  baseYear: number,
  currentYear: number,
): AggregateProfiles {
  const width = series.dow.length;
  const base = new Array<number>(width).fill(0);
  const now = new Array<number>(width).fill(0);
  let count = 0;

  for (const id of ids) {
    const b = dowProfileOf(series, id, String(baseYear));
    const c = dowProfileOf(series, id, String(currentYear));
    if (!b || !c) continue;
    for (let i = 0; i < width; i += 1) {
      base[i] += b[i];
      now[i] += c[i];
    }
    count += 1;
  }

  if (count === 0) return { base: null, now: null, count: 0 };
  return {
    base: base.map((v) => v / count),
    now: now.map((v) => v / count),
    count,
  };
}

export default function WeekdayPage() {
  const rows = loadWeekdayShift();
  const stations = loadStations();
  const series = loadDowSeries();
  const meta = loadMeta();

  const { base_year: baseYear, current_year: currentYear, months } = meta.period;
  const profiles = aggregateProfiles(
    series,
    stations.map((station) => station.id),
    baseYear,
    currentYear,
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
      <AppHeader current="weekday" />
      <WeekdayView
        rows={rows}
        baseProfile={profiles.base}
        nowProfile={profiles.now}
        profileStations={profiles.count}
        baseYear={baseYear}
        currentYear={currentYear}
        months={months}
      />
      <AppFooter meta={meta} />
    </div>
  );
}
