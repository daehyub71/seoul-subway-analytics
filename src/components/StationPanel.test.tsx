import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import StationPanel from "./StationPanel";
import { METRICS } from "@/lib/metrics";
import type { Station } from "@/lib/types";

const SAT = METRICS[0];

const gangnam: Station = {
  id: "gangnam",
  name: "강남",
  lines: ["2호선"],
  lat: 37.498,
  lng: 127.028,
  type: "평일 우위형",
  sat: 0.7213,
  sun: 0.4132,
  mon: 0.975,
  fri: 1.0579,
  weekday_avg: 183232,
  recovery: 0.7686,
  inflow: -0.0108,
};

describe("StationPanel", () => {
  it("선택된 역이 없으면 안내 문구를 보여준다", () => {
    render(<StationPanel station={null} metric={SAT} />);
    expect(screen.getByText(/역을 선택하세요/)).toBeVisible();
  });

  it("역명·노선·유형을 보여준다", () => {
    render(<StationPanel station={gangnam} metric={SAT} />);
    expect(screen.getByText("강남")).toBeVisible();
    expect(screen.getByText(/2호선/)).toBeVisible();
    expect(screen.getByText(/평일 우위형/)).toBeVisible();
  });

  it("환승역이면 노선 합산 기준임을 밝힌다", () => {
    // F4.5 — 합산된 값이라는 사실을 숨기면 수치를 오해하게 된다
    const transfer = { ...gangnam, lines: ["1호선", "2호선"] };
    render(<StationPanel station={transfer} metric={SAT} />);
    expect(screen.getByText(/노선 합산/)).toBeVisible();
  });

  it("단일 노선 역에는 합산 안내를 붙이지 않는다", () => {
    render(<StationPanel station={gangnam} metric={SAT} />);
    expect(screen.queryByText(/노선 합산/)).toBeNull();
  });
});
