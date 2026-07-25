import { describe, expect, it } from "vitest";
import { histogram, rankBy, shiftStats, shiftValues } from "./weekday";
import type { WeekdayShift } from "./types";

function row(id: string, d_mon: number | null): WeekdayShift {
  return {
    id,
    name: id,
    d_sat: 0, d_sun: 0, d_mon, d_fri: 0,
    base_sat: 1, base_sun: 1, base_mon: 1, base_fri: 1,
    now_sat: 1, now_sun: 1, now_mon: 1, now_fri: 1,
  };
}

describe("shiftStats", () => {
  it("중앙값·사분위·하락 비율을 준다", () => {
    const rows = [-4, -3, -2, -1, 4].map((v, i) => row(`s${i}`, v / 100));
    const stats = shiftStats(rows, "mon");
    expect(stats?.count).toBe(5);
    expect(stats?.median).toBeCloseTo(-0.02);
    expect(stats?.declinedRatio).toBeCloseTo(0.8);
  });

  it("결측은 계산에서 빼되 0으로 대체하지 않는다", () => {
    const rows = [row("a", -0.01), row("b", null), row("c", -0.02), row("d", -0.03), row("e", -0.04)];
    expect(shiftValues(rows, "mon")).toHaveLength(4);
  });

  it("표본이 너무 적으면 null", () => {
    expect(shiftStats([row("a", 0.1)], "mon")).toBeNull();
  });
});

describe("histogram", () => {
  it("모든 값을 구간에 담는다", () => {
    const values = [-0.05, -0.02, 0, 0.01, 0.03];
    const bins = histogram(values, 5);
    expect(bins.reduce((sum, b) => sum + b.count, 0)).toBe(values.length);
  });

  it("최대값도 마지막 구간에 들어간다", () => {
    const bins = histogram([0, 1], 4);
    expect(bins[bins.length - 1].count).toBe(1);
  });

  it("빈 입력은 빈 배열", () => {
    expect(histogram([], 10)).toEqual([]);
  });
});

describe("rankBy", () => {
  const rows = [row("a", 0.02), row("b", -0.03), row("c", null), row("d", -0.01)];

  it("오름차순은 가장 많이 하락한 역이 먼저", () => {
    expect(rankBy(rows, "mon").map((r) => r.id)).toEqual(["b", "d", "a", "c"]);
  });

  it("내림차순에서도 결측은 맨 아래", () => {
    expect(rankBy(rows, "mon", "desc").map((r) => r.id)).toEqual(["a", "d", "b", "c"]);
  });
});
