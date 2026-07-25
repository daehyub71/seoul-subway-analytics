/**
 * 수치 서식 (DESIGN.md §3.2).
 *
 * 음수는 하이픈(-)이 아니라 마이너스 기호(−, U+2212)를 쓴다.
 */

const MINUS = "−";

/** 하이픈 마이너스를 마이너스 기호로 바꾼다. */
function toMinusSign(s: string): string {
  return s.replace(/^-/, MINUS);
}

/** 통행량 등 정수 — 천 단위 콤마. */
export function formatCount(n: number): string {
  return toMinusSign(Math.round(n).toLocaleString("en-US"));
}

/** 요일지수 등 비율 — 기본 소수점 3자리. */
export function formatIndex(n: number, digits = 3): string {
  return toMinusSign(n.toFixed(digits));
}

/** 변화량 — 비율을 퍼센트로, 증가에는 + 부호를 붙인다. */
export function formatDeltaPercent(ratio: number, digits = 1): string {
  const pct = ratio * 100;
  const body = Math.abs(pct).toFixed(digits);
  if (Number(body) === 0) return `${body}%`;
  return `${pct < 0 ? MINUS : "+"}${body}%`;
}
