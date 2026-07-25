/** 요일 리듬 페이지의 계산 로직 (F2). 순수 함수로 두어 테스트한다. */
import type { DowSlot, WeekdayShift } from "./types";

export interface ShiftStats {
  count: number;
  median: number;
  q1: number;
  q3: number;
  /** 값이 음수인 역의 비율 — 방향의 일관성을 보는 지표 */
  declinedRatio: number;
}

function quantile(sorted: number[], p: number): number {
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

export function shiftValues(rows: WeekdayShift[], slot: DowSlot): number[] {
  return rows
    .map((row) => row[`d_${slot}` as const])
    .filter((v): v is number => v !== null);
}

export function shiftStats(rows: WeekdayShift[], slot: DowSlot): ShiftStats | null {
  const values = shiftValues(rows, slot);
  if (values.length < 4) return null;

  const sorted = [...values].sort((a, b) => a - b);
  return {
    count: values.length,
    median: quantile(sorted, 0.5),
    q1: quantile(sorted, 0.25),
    q3: quantile(sorted, 0.75),
    declinedRatio: values.filter((v) => v < 0).length / values.length,
  };
}

export interface HistogramBin {
  from: number;
  to: number;
  count: number;
}

/** 히스토그램 구간. 축을 자르지 않기 위해 실제 최소·최대를 그대로 쓴다 (N6). */
export function histogram(values: number[], binCount = 24): HistogramBin[] {
  if (values.length === 0 || binCount < 1) return [];

  const min = Math.min(...values);
  const max = Math.max(...values);
  const width = (max - min) / binCount || 1;

  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => ({
    from: min + width * i,
    to: min + width * (i + 1),
    count: 0,
  }));
  for (const value of values) {
    const index = Math.min(binCount - 1, Math.floor((value - min) / width));
    bins[index].count += 1;
  }
  return bins;
}

/** 결측은 방향과 무관하게 항상 아래로 내린다. */
export function rankBy(
  rows: WeekdayShift[],
  slot: DowSlot,
  direction: "asc" | "desc" = "asc",
): WeekdayShift[] {
  const key = `d_${slot}` as const;
  const sign = direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = a[key];
    const y = b[key];
    if (x === null) return 1;
    if (y === null) return -1;
    return (x - y) * sign;
  });
}
