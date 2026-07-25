/**
 * 지도 지표 정의 (DESIGN.md §3.1, §4.2).
 *
 * 전 지표 공통 규칙: **파랑 = 값이 높은 쪽, 빨강 = 값이 낮은 쪽.**
 * 지표마다 극을 뒤집지 않는다. 회복률에서는 이 규칙이 "빨강 = 미회복"으로 맞아떨어진다.
 */
import type { Station } from "./types";

export interface MetricDef {
  id: string;
  label: string;
  sub: string;
  /** 의미 기준 구간 경계 (4개 → 5단계) */
  bins: number[];
  low: string;
  high: string;
  /** 신호가 약해 주의 문구가 필요한 지표 */
  caveat?: string;
  digits: number;
  value: (s: Station) => number | null;
}

export const METRICS: MetricDef[] = [
  {
    id: "sat",
    label: "토요일지수",
    sub: "토요일 통행량 ÷ 평일 평균",
    bins: [0.55, 0.85, 1.15, 1.6],
    low: "평일 집중",
    high: "주말 집중",
    digits: 3,
    value: (s) => s.sat,
  },
  {
    id: "sun",
    label: "일요일지수",
    sub: "일요일 통행량 ÷ 평일 평균",
    bins: [0.5, 0.8, 1.1, 1.5],
    low: "평일 집중",
    high: "주말 집중",
    digits: 3,
    value: (s) => s.sun,
  },
  {
    id: "type",
    label: "역 유형",
    sub: "토요일지수를 구간으로 나눈 분류",
    bins: [0.55, 0.85, 1.15, 1.6],
    low: "평일 집중형",
    high: "주말 집중형",
    digits: 3,
    value: (s) => s.sat,
  },
  {
    id: "recovery",
    label: "회복률",
    sub: "2026 상반기 ÷ 2019 동월 일평균",
    bins: [0.8, 0.95, 1.05, 1.2],
    low: "미회복",
    high: "회복 초과",
    digits: 3,
    value: (s) => s.recovery,
  },
  {
    id: "inflow",
    label: "순유입률",
    sub: "(하차 − 승차) ÷ 전체",
    bins: [-0.03, -0.01, 0.01, 0.03],
    low: "유출",
    high: "유입",
    caveat:
      "신호가 약한 보조 지표입니다. 평일 중앙값 −0.009, 사분위 −0.028~+0.010으로 대부분의 역이 ±3% 안에 몰립니다.",
    digits: 4,
    value: (s) => s.inflow,
  },
];

export const DIVERGING = [
  "var(--div-1)",
  "var(--div-2)",
  "var(--div-3)",
  "var(--div-4)",
  "var(--div-5)",
] as const;

/** 값이 속한 발산 단계 (0 = 가장 낮음, 4 = 가장 높음). */
export function binIndex(value: number, bins: number[]): number {
  let index = 0;
  while (index < bins.length && value >= bins[index]) index += 1;
  return index;
}

export function colorOf(value: number | null, bins: number[]): string {
  if (value === null) return "var(--muted)";
  return DIVERGING[binIndex(value, bins)];
}

/** 범례에 실제 분포를 함께 보여주기 위한 사분위 경계 (F1.4). */
export function quartiles(values: number[]): [number, number, number] | null {
  if (values.length < 4) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const at = (p: number) => {
    const i = (sorted.length - 1) * p;
    const lo = Math.floor(i);
    const hi = Math.ceil(i);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
  };
  return [at(0.25), at(0.5), at(0.75)];
}

/** 마커 반지름 — 통행량의 제곱근에 비례 (4~18px). */
export function radiusOf(volume: number | null, min: number, max: number): number {
  if (!volume || max <= min) return 4;
  const t = (Math.sqrt(volume) - Math.sqrt(min)) / (Math.sqrt(max) - Math.sqrt(min));
  return 4 + 14 * Math.max(0, Math.min(1, t));
}
