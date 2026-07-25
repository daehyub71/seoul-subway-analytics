import { describe, expect, it } from "vitest";
import { formatCount, formatDeltaPercent, formatIndex } from "./format";

const MINUS = "−"; // DESIGN §3.2 — 음수는 하이픈이 아니라 마이너스 기호

describe("formatCount", () => {
  it("천 단위 콤마를 넣는다", () => {
    expect(formatCount(198432)).toBe("198,432");
    expect(formatCount(0)).toBe("0");
    expect(formatCount(5763)).toBe("5,763");
  });

  it("음수에 마이너스 기호를 쓴다", () => {
    expect(formatCount(-1200)).toBe(`${MINUS}1,200`);
  });
});

describe("formatIndex", () => {
  it("지수를 소수점 3자리로 표기한다", () => {
    expect(formatIndex(0.5234)).toBe("0.523");
    expect(formatIndex(4.6789)).toBe("4.679");
    expect(formatIndex(1)).toBe("1.000");
  });

  it("음수에 마이너스 기호를 쓴다", () => {
    expect(formatIndex(-0.0091)).toBe(`${MINUS}0.009`);
  });

  it("자릿수를 지정할 수 있다", () => {
    expect(formatIndex(0.7263, 2)).toBe("0.73");
  });
});

describe("formatDeltaPercent", () => {
  it("증가에 + 부호를 붙인다", () => {
    expect(formatDeltaPercent(0.088)).toBe("+8.8%");
  });

  it("감소에 마이너스 기호를 붙인다", () => {
    expect(formatDeltaPercent(-0.145)).toBe(`${MINUS}14.5%`);
  });

  it("변화 없음은 부호를 붙이지 않는다", () => {
    expect(formatDeltaPercent(0)).toBe("0.0%");
  });

  it("반올림 결과가 0이면 부호를 붙이지 않는다", () => {
    expect(formatDeltaPercent(-0.0001)).toBe("0.0%");
  });
});
