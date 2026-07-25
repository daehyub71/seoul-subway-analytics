/** 기능 지도의 필터·순위 로직 (F1.6, F1.7). 순수 함수로 두어 테스트한다. */
import type { MetricDef } from "./metrics";
import type { Station } from "./types";

export interface FilterState {
  minVolume: number;
  line: string;
  type: string;
  query: string;
}

export function filterStations(stations: Station[], filter: FilterState): Station[] {
  return stations.filter(
    (s) =>
      (s.weekday_avg ?? 0) >= filter.minVolume &&
      (!filter.line || s.lines.includes(filter.line)) &&
      (!filter.type || s.type === filter.type) &&
      (!filter.query || s.name.includes(filter.query)),
  );
}

/**
 * 지도에 직접 라벨을 달 역 — 상·하위 각 `count`개.
 *
 * 그 이상을 라벨하면 라벨끼리 서로를 가린다. 지표값이나 좌표가 없는 역은 제외한다.
 */
export function labelTargets(
  stations: Station[],
  metric: MetricDef,
  count = 5,
): string[] {
  const ranked = stations
    .filter((s) => metric.value(s) !== null && s.lat !== null && s.lng !== null)
    .sort((a, b) => (metric.value(b) ?? 0) - (metric.value(a) ?? 0));

  if (ranked.length <= count * 2) return ranked.map((s) => s.id);
  return [...ranked.slice(0, count), ...ranked.slice(-count)].map((s) => s.id);
}
