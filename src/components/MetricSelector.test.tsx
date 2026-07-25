import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import MetricSelector from "./MetricSelector";
import { METRICS } from "@/lib/metrics";

describe("MetricSelector", () => {
  it("모든 지표를 라디오로 보여준다", () => {
    render(<MetricSelector metrics={METRICS} value="sat" onChange={() => {}} />);
    expect(screen.getAllByRole("radio")).toHaveLength(METRICS.length);
  });

  it("선택한 지표가 체크되어 있다", () => {
    render(<MetricSelector metrics={METRICS} value="recovery" onChange={() => {}} />);
    expect(screen.getByRole("radio", { name: /회복률/ })).toBeChecked();
  });

  it("순유입률의 주의 문구를 항상 보여준다", () => {
    // DESIGN D-9 / SPEC §2.2 — 신호가 약한 지표는 경고를 숨기지 않는다
    render(<MetricSelector metrics={METRICS} value="sat" onChange={() => {}} />);
    expect(screen.getByText(/신호가 약한 보조 지표/)).toBeVisible();
  });

  it("선택하면 지표 id를 넘긴다", async () => {
    const onChange = vi.fn();
    render(<MetricSelector metrics={METRICS} value="sat" onChange={onChange} />);

    await userEvent.click(screen.getByRole("radio", { name: /일요일지수/ }));
    expect(onChange).toHaveBeenCalledWith("sun");
  });
});
