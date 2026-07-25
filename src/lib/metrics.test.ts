import { describe, expect, it } from "vitest";
import { METRICS, binIndex, colorOf, quartiles, radiusOf } from "./metrics";

const SAT_BINS = [0.55, 0.85, 1.15, 1.6];

describe("binIndex", () => {
  it("경계값은 위쪽 구간에 들어간다", () => {
    expect(binIndex(0.54, SAT_BINS)).toBe(0);
    expect(binIndex(0.55, SAT_BINS)).toBe(1);
    expect(binIndex(1.6, SAT_BINS)).toBe(4);
  });

  it("파이프라인 분류와 같은 구간을 준다", () => {
    expect(binIndex(0.32, SAT_BINS)).toBe(0); // 가산디지털단지
    expect(binIndex(0.72, SAT_BINS)).toBe(1); // 강남
    expect(binIndex(4.74, SAT_BINS)).toBe(4); // 경마공원
  });
});

describe("colorOf", () => {
  it("낮은 값은 빨강, 높은 값은 파랑", () => {
    expect(colorOf(0.3, SAT_BINS)).toBe("var(--div-1)");
    expect(colorOf(2.0, SAT_BINS)).toBe("var(--div-5)");
  });

  it("결측은 색을 입히지 않고 muted로 둔다", () => {
    expect(colorOf(null, SAT_BINS)).toBe("var(--muted)");
  });
});

describe("quartiles", () => {
  it("사분위 경계를 준다", () => {
    expect(quartiles([1, 2, 3, 4, 5])).toEqual([2, 3, 4]);
  });

  it("표본이 너무 적으면 null", () => {
    expect(quartiles([1, 2])).toBeNull();
  });
});

describe("radiusOf", () => {
  it("통행량이 클수록 크지만 상한을 넘지 않는다", () => {
    expect(radiusOf(5000, 5000, 200000)).toBeCloseTo(4);
    expect(radiusOf(200000, 5000, 200000)).toBeCloseTo(18);
    expect(radiusOf(null, 5000, 200000)).toBe(4);
  });
});

describe("METRICS", () => {
  it("순유입률에는 주의 문구가 붙어 있다", () => {
    const inflow = METRICS.find((m) => m.id === "inflow");
    expect(inflow?.caveat).toContain("신호가 약한");
  });

  it("모든 지표가 4개 경계로 5단계를 만든다", () => {
    for (const metric of METRICS) expect(metric.bins).toHaveLength(4);
  });
});
