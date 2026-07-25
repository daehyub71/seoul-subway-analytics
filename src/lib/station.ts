/** 역 상세 페이지의 계산 로직 (F4). */
import type { DowSeries, MonthlySeries, Station } from "./types";

/** 코로나 구간 — 월별 시계열에 음영으로 표시한다 (F4.1). */
export const COVID_RANGE = { from: "202002", to: "202204" } as const;

export interface MonthlyPoint {
  month: string;
  value: number | null;
}

export function monthlyOf(series: MonthlySeries, id: string): MonthlyPoint[] {
  const values = series.series[id];
  if (!values) return [];
  return series.months.map((month, i) => ({ month, value: values[i] ?? null }));
}

/** 특정 연도의 요일 프로파일 (월~일). 관측이 없으면 null을 돌려준다. */
export function dowProfileOf(series: DowSeries, id: string, year: string): number[] | null {
  const values = series.series[id];
  const yearIndex = series.years.indexOf(year);
  if (!values || yearIndex < 0) return null;

  const width = series.dow.length;
  const slice = values.slice(yearIndex * width, (yearIndex + 1) * width);
  return slice.every((v) => v !== null) ? (slice as number[]) : null;
}

/** 같은 유형 중 통행량이 가장 비슷한 역 (F4.4). */
export function similarStations(target: Station, all: Station[], count = 4): Station[] {
  const volume = target.weekday_avg;
  if (volume === null) return [];

  return all
    .filter((s) => s.id !== target.id && s.type === target.type && s.weekday_avg !== null)
    .sort(
      (a, b) =>
        Math.abs((a.weekday_avg ?? 0) - volume) - Math.abs((b.weekday_avg ?? 0) - volume),
    )
    .slice(0, count);
}

export function isCovidMonth(month: string): boolean {
  return month >= COVID_RANGE.from && month <= COVID_RANGE.to;
}
