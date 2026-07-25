import { describe, expect, it } from "vitest";
import { COVID_RANGE, dowProfileOf, isCovidMonth, monthlyOf, similarStations } from "./station";
import type { DowSeries, MonthlySeries, Station } from "./types";

function station(id: string, type: Station["type"], volume: number | null): Station {
  return {
    id, name: id, lines: ["2호선"], lat: 37.5, lng: 127,
    type, sat: 0.7, sun: 0.5, mon: 1, fri: 1,
    weekday_avg: volume, recovery: 1, inflow: 0,
  };
}

const monthly: MonthlySeries = {
  months: ["201501", "201502", "201503"],
  series: { a: [10, null, 30] },
};

describe("monthlyOf", () => {
  it("결측을 null로 유지한다", () => {
    expect(monthlyOf(monthly, "a")).toEqual([
      { month: "201501", value: 10 },
      { month: "201502", value: null },
      { month: "201503", value: 30 },
    ]);
  });

  it("없는 역은 빈 배열", () => {
    expect(monthlyOf(monthly, "zzz")).toEqual([]);
  });
});

const dow: DowSeries = {
  years: ["2019", "2020"],
  dow: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
  series: {
    a: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    b: [1, 2, 3, 4, 5, 6, 7, null, 9, 10, 11, 12, 13, 14],
  },
};

describe("dowProfileOf", () => {
  it("해당 연도의 7개 값을 잘라 준다", () => {
    expect(dowProfileOf(dow, "a", "2020")).toEqual([8, 9, 10, 11, 12, 13, 14]);
  });

  it("한 요일이라도 결측이면 null", () => {
    expect(dowProfileOf(dow, "b", "2020")).toBeNull();
  });

  it("없는 연도는 null", () => {
    expect(dowProfileOf(dow, "a", "1999")).toBeNull();
  });
});

describe("similarStations", () => {
  const target = station("t", "평일 우위형", 10000);
  const pool = [
    target,
    station("close", "평일 우위형", 11000),
    station("far", "평일 우위형", 90000),
    station("other", "주말 집중형", 10100),
  ];

  it("같은 유형에서 규모가 가까운 순으로 고른다", () => {
    expect(similarStations(target, pool, 2).map((s) => s.id)).toEqual(["close", "far"]);
  });

  it("자기 자신은 넣지 않는다", () => {
    expect(similarStations(target, pool).some((s) => s.id === "t")).toBe(false);
  });
});

describe("isCovidMonth", () => {
  it("코로나 구간을 판별한다", () => {
    expect(isCovidMonth(COVID_RANGE.from)).toBe(true);
    expect(isCovidMonth(COVID_RANGE.to)).toBe(true);
    expect(isCovidMonth("201912")).toBe(false);
    expect(isCovidMonth("202301")).toBe(false);
  });
});
