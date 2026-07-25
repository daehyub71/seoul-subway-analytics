import { describe, expect, it } from "vitest";
import { filterStations, labelTargets } from "./explorer";
import { METRICS } from "./metrics";
import type { Station } from "./types";

const SAT = METRICS[0];

function station(partial: Partial<Station> & { id: string; name: string }): Station {
  return {
    lines: ["2호선"],
    lat: 37.5,
    lng: 127.0,
    type: "평일 우위형",
    sat: 0.7,
    sun: 0.5,
    mon: 1,
    fri: 1,
    weekday_avg: 10000,
    recovery: 1,
    inflow: 0,
    ...partial,
  };
}

const NONE = { minVolume: 0, line: "", type: "", query: "" };

describe("filterStations", () => {
  const stations = [
    station({ id: "a", name: "강남", weekday_avg: 100000, lines: ["2호선"] }),
    station({ id: "b", name: "역삼", weekday_avg: 30000, lines: ["2호선"] }),
    station({ id: "c", name: "종로3가", weekday_avg: 4000, lines: ["1호선", "3호선"] }),
  ];

  it("최소 규모 미만은 뺀다", () => {
    const kept = filterStations(stations, { ...NONE, minVolume: 20000 });
    expect(kept.map((s) => s.id)).toEqual(["a", "b"]);
  });

  it("노선 필터는 소속 노선 중 하나만 맞으면 통과한다", () => {
    const kept = filterStations(stations, { ...NONE, line: "3호선" });
    expect(kept.map((s) => s.id)).toEqual(["c"]);
  });

  it("역명 부분 일치로 검색한다", () => {
    expect(filterStations(stations, { ...NONE, query: "역삼" }).map((s) => s.id)).toEqual(["b"]);
  });

  it("weekday_avg가 없는 역은 최소 규모 조건에서 걸러진다", () => {
    const withNull = [station({ id: "x", name: "초성리", weekday_avg: null })];
    expect(filterStations(withNull, { ...NONE, minVolume: 5000 })).toHaveLength(0);
  });

  it("조건이 없으면 전부 남긴다", () => {
    expect(filterStations(stations, NONE)).toHaveLength(3);
  });
});

describe("labelTargets", () => {
  it("상·하위 5개씩만 고른다", () => {
    const many = Array.from({ length: 30 }, (_, i) =>
      station({ id: `s${i}`, name: `역${i}`, sat: i / 10 }),
    );
    expect(labelTargets(many, SAT)).toHaveLength(10);
  });

  it("역이 적으면 전부 라벨한다", () => {
    const few = [station({ id: "a", name: "가", sat: 1 }), station({ id: "b", name: "나", sat: 2 })];
    expect(labelTargets(few, SAT)).toHaveLength(2);
  });

  it("좌표나 지표값이 없는 역은 라벨하지 않는다", () => {
    const mixed = [
      station({ id: "ok", name: "가", sat: 1 }),
      station({ id: "nocoord", name: "나", sat: 1, lat: null }),
      station({ id: "novalue", name: "다", sat: null }),
    ];
    expect(labelTargets(mixed, SAT)).toEqual(["ok"]);
  });
});
