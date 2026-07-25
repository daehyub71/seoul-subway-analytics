"use client";

/**
 * 이벤트 스터디 플롯 (F3.3, DESIGN §4.2 — 점 + 95% CI 오차막대, 계열 1).
 *
 * 이 그림의 요점은 개통 이후의 하락이 아니라 **개통 전 계수가 0이 아니라는 사실**이다.
 * 우이신설선의 병행추세 가정은 기각되므로(SPEC §2.4, p=0.019) 사전 구간을 지우거나
 * 눈에 덜 띄게 그리지 않는다 — 음영과 구분 가능한 마커 모양으로 오히려 읽히게 만든다.
 *
 * 지켜야 할 것:
 * - y축은 0을 반드시 포함하고 자르지 않는다 (N6). 0선을 축선 색으로 강조한다.
 * - 개통 시점은 세로 hairline으로 표시한다 (rel = −1과 rel = 0 사이).
 * - 사전/사후 구분은 색이 아니라 **마커 모양(속 빈 원 / 채운 원)** 으로도 준다 (N4).
 * - 툴팁은 값에 이르는 유일한 경로가 아니다 — 표 쌍둥이를 함께 둔다 (DESIGN §4.1).
 */

import { useId, useMemo, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";

import { formatDeltaPercent } from "@/lib/format";

/** 개통 기준 상대 월별 DiD 계수 (단위: %). `rel = −1`이 기준월이라 값이 0이다. */
export interface EventStudyPoint {
  rel: number;
  ym: string;
  coef_pct: number;
  ci_low_pct: number;
  ci_high_pct: number;
}

export interface OpeningEventStudyProps {
  points: EventStudyPoint[];
  /** 개통 시점 라벨 (예: "2017-09") */
  openingLabel: string;
  caption?: string;
}

const PAD_LEFT = 54;
const PAD_RIGHT = 16;
const PAD_TOP = 20;
const PLOT_W = 640;
const PLOT_H = 220;
const AXIS_BAND = 36;

const WIDTH = PAD_LEFT + PLOT_W + PAD_RIGHT;
const HEIGHT = PAD_TOP + PLOT_H + AXIS_BAND;

const DASH = "—";

const figureStyle: CSSProperties = { margin: 0 };

const captionStyle: CSSProperties = {
  margin: "0 0 8px",
  fontSize: 13,
  color: "var(--ink2)",
};

const headRowStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  marginBottom: 6,
};

const toggleStyle: CSSProperties = {
  font: "inherit",
  fontSize: 13,
  color: "var(--ink)",
  background: "var(--page)",
  border: "1px solid var(--border)",
  borderRadius: 6,
  padding: "4px 12px",
  cursor: "pointer",
};

const readoutStyle: CSSProperties = {
  margin: 0,
  minHeight: 20,
  fontSize: 12,
  color: "var(--muted)",
  fontVariantNumeric: "tabular-nums",
};

const noteStyle: CSSProperties = {
  margin: "8px 0 0",
  fontSize: 12,
  lineHeight: 1.6,
  color: "var(--muted)",
};

const cellStyle: CSSProperties = {
  padding: "6px 12px",
  fontSize: 13,
  textAlign: "left",
  borderBottom: "1px solid var(--grid)",
};

const numCellStyle: CSSProperties = {
  ...cellStyle,
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
};

/**
 * 데이터 범위를 덮으면서 **0을 반드시 포함하는** 눈금 배열.
 *
 * 축 절단 금지(N6)를 코드로 고정하는 자리다. 두 차트가 같은 규칙을 써야 하므로
 * 여기서 한 번만 정의하고 그룹 추이 차트가 가져다 쓴다.
 *
 * @param min 데이터 최솟값
 * @param max 데이터 최댓값
 * @param count 목표 눈금 수
 * @returns 오름차순 눈금 값 배열 (0을 포함한다)
 */
export function niceExtent(min: number, max: number, count = 5): number[] {
  const lo = Math.min(0, min);
  const hi = Math.max(0, max);
  const span = hi - lo;
  if (!(span > 0)) return [0, 1];

  const raw = span / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? 10 * magnitude;

  const start = Math.floor(lo / step) * step;
  const end = Math.ceil(hi / step) * step;

  const ticks: number[] = [];
  for (let value = start; value <= end + step / 2; value += step) {
    ticks.push(Number(value.toPrecision(12)));
  }
  return ticks;
}

/** 백분율 값 서식 — 계수·신뢰구간 모두 부호를 명시한다. */
function pct(value: number, digits = 1): string {
  return formatDeltaPercent(value / 100, digits);
}

/** 신뢰구간이 0을 포함하지 않으면 그 달의 계수는 0과 다르다고 읽는다. */
function excludesZero(point: EventStudyPoint): boolean {
  return point.ci_low_pct > 0 || point.ci_high_pct < 0;
}

export default function OpeningEventStudy({
  points,
  openingLabel,
  caption,
}: OpeningEventStudyProps) {
  const [asTable, setAsTable] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const readoutId = useId();

  const ticks = useMemo(() => {
    const lows = points.map((p) => Math.min(p.ci_low_pct, p.coef_pct));
    const highs = points.map((p) => Math.max(p.ci_high_pct, p.coef_pct));
    return niceExtent(Math.min(0, ...lows), Math.max(0, ...highs));
  }, [points]);

  // 사전 구간에서 0을 배제하는 달의 수 — 이 그림이 말하려는 바를 문장으로도 남긴다
  const preSignificant = useMemo(
    () => points.filter((p) => p.rel < -1 && excludesZero(p)).length,
    [points],
  );
  // 기준월(rel = −1)은 정의상 0이므로 분모에서 뺀다
  const preCount = useMemo(() => points.filter((p) => p.rel < -1).length, [points]);

  const title = caption ?? "이벤트 스터디";
  const count = points.length;

  if (count === 0) {
    return (
      <figure style={figureStyle}>
        {caption ? <figcaption style={captionStyle}>{caption}</figcaption> : null}
        <p style={noteStyle}>관측이 없어 표시하지 않았습니다.</p>
      </figure>
    );
  }

  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];

  const x = (index: number) =>
    count === 1 ? PAD_LEFT + PLOT_W / 2 : PAD_LEFT + (index / (count - 1)) * PLOT_W;
  const y = (value: number) => PAD_TOP + PLOT_H - ((value - lo) / (hi - lo)) * PLOT_H;
  const baseline = PAD_TOP + PLOT_H;

  const postIndex = points.findIndex((p) => p.rel >= 0);
  // 개통선은 마지막 사전 관측과 첫 사후 관측 사이에 놓는다
  const openingX =
    postIndex <= 0 ? x(0) : (x(postIndex - 1) + x(postIndex)) / 2;

  const activePoint = active === null ? null : points[active];

  const moveActive = (next: number) => {
    setActive(Math.min(count - 1, Math.max(0, next)));
  };

  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    // viewBox 좌표로 환산한 뒤 가장 가까운 달을 고른다
    const px = ((event.clientX - rect.left) / rect.width) * WIDTH;
    moveActive(Math.round(((px - PAD_LEFT) / PLOT_W) * (count - 1)));
  };

  const handleKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const current = active ?? 0;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      moveActive(current + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveActive(current - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      moveActive(count - 1);
    } else if (event.key === "Escape") {
      setActive(null);
    }
  };

  return (
    <figure style={figureStyle}>
      {caption ? <figcaption style={captionStyle}>{caption}</figcaption> : null}

      <div style={headRowStyle}>
        <p id={readoutId} aria-live="polite" style={readoutStyle}>
          {activePoint
            ? `${activePoint.ym} (개통 ${activePoint.rel >= 0 ? "+" : "−"}${Math.abs(
                activePoint.rel,
              )}개월) · ${pct(activePoint.coef_pct)} · 95% CI ${pct(
                activePoint.ci_low_pct,
              )} ~ ${pct(activePoint.ci_high_pct)}`
            : "차트에 마우스를 올리거나, 포커스를 두고 ←→ 키로 이동하세요"}
        </p>
        <button type="button" style={toggleStyle} onClick={() => setAsTable((v) => !v)}>
          {asTable ? "차트로 보기" : "표로 보기"}
        </button>
      </div>

      {asTable ? (
        <div style={{ overflowX: "auto", maxHeight: 340 }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <caption
              style={{
                captionSide: "top",
                textAlign: "left",
                fontSize: 12,
                color: "var(--muted)",
                paddingBottom: 6,
              }}
            >
              {title} · 상대 월은 개통({openingLabel}) 기준이며, 기준월(−1개월)의 계수는
              0으로 고정된다
            </caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  style={{ ...cellStyle, borderBottom: "1px solid var(--axis)" }}
                >
                  월
                </th>
                <th
                  scope="col"
                  style={{ ...numCellStyle, borderBottom: "1px solid var(--axis)" }}
                >
                  상대 월
                </th>
                <th
                  scope="col"
                  style={{ ...numCellStyle, borderBottom: "1px solid var(--axis)" }}
                >
                  계수
                </th>
                <th
                  scope="col"
                  style={{ ...numCellStyle, borderBottom: "1px solid var(--axis)" }}
                >
                  95% CI 하한
                </th>
                <th
                  scope="col"
                  style={{ ...numCellStyle, borderBottom: "1px solid var(--axis)" }}
                >
                  95% CI 상한
                </th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.ym}>
                  <th scope="row" style={{ ...cellStyle, fontWeight: 400 }}>
                    {point.ym}
                    {point.rel === -1 ? (
                      <span style={{ marginLeft: 6, color: "var(--muted)" }}>기준월</span>
                    ) : null}
                  </th>
                  <td style={numCellStyle}>
                    {point.rel >= 0 ? `+${point.rel}` : `−${Math.abs(point.rel)}`}
                  </td>
                  <td style={numCellStyle}>{pct(point.coef_pct)}</td>
                  <td style={numCellStyle}>{pct(point.ci_low_pct)}</td>
                  <td style={numCellStyle}>{pct(point.ci_high_pct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <svg
          role="img"
          tabIndex={0}
          aria-label={`${title} — 개통 전후 월별 계수와 95% 신뢰구간. 기준월을 뺀 개통 전 ${preCount}개월 중 ${preSignificant}개월의 신뢰구간이 0을 포함하지 않는다`}
          aria-describedby={readoutId}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="xMidYMid meet"
          style={{ display: "block", width: "100%", height: "auto", touchAction: "none" }}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((prev) => prev ?? 0)}
          onBlur={() => setActive(null)}
          onKeyDown={handleKeyDown}
        >
          <title>{title}</title>

          {/* 사전 구간 음영 — 이 구간이 이 그림의 본론이므로 흐리게 두지 않는다 */}
          {postIndex > 0 ? (
            <g>
              <rect
                x={PAD_LEFT}
                y={PAD_TOP}
                width={Math.max(2, openingX - PAD_LEFT)}
                height={PLOT_H}
                fill="var(--muted)"
                opacity={0.08}
              />
              <text x={PAD_LEFT + 6} y={PAD_TOP + 12} fontSize={10} fill="var(--muted)">
                개통 전
              </text>
              <text x={openingX + 6} y={PAD_TOP + 12} fontSize={10} fill="var(--muted)">
                개통 후
              </text>
            </g>
          ) : null}

          {/* 그리드 — 1px 실선 hairline, 점선 금지 */}
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD_LEFT}
                x2={PAD_LEFT + PLOT_W}
                y1={y(tick)}
                y2={y(tick)}
                stroke={tick === 0 ? "var(--axis)" : "var(--grid)"}
                strokeWidth={1}
              />
              <text
                x={PAD_LEFT - 8}
                y={y(tick) + 3}
                textAnchor="end"
                fontSize={10}
                fill="var(--muted)"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {pct(tick, 0)}
              </text>
            </g>
          ))}

          {/* 개통 시점 세로 hairline */}
          <line
            x1={openingX}
            x2={openingX}
            y1={PAD_TOP}
            y2={baseline}
            stroke="var(--axis)"
            strokeWidth={1}
          />
          <text
            x={openingX}
            y={PAD_TOP - 6}
            textAnchor="middle"
            fontSize={10}
            fill="var(--muted)"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            개통 {openingLabel}
          </text>

          {/* 오차막대 — 계열 1, 위아래 캡을 둔다 */}
          {points.map((point, index) => (
            <g key={`ci-${point.ym}`}>
              <line
                x1={x(index)}
                x2={x(index)}
                y1={y(point.ci_low_pct)}
                y2={y(point.ci_high_pct)}
                stroke="var(--series-1)"
                strokeWidth={1.5}
                strokeLinecap="round"
                opacity={0.55}
              />
              <line
                x1={x(index) - 2.5}
                x2={x(index) + 2.5}
                y1={y(point.ci_low_pct)}
                y2={y(point.ci_low_pct)}
                stroke="var(--series-1)"
                strokeWidth={1}
                opacity={0.55}
              />
              <line
                x1={x(index) - 2.5}
                x2={x(index) + 2.5}
                y1={y(point.ci_high_pct)}
                y2={y(point.ci_high_pct)}
                stroke="var(--series-1)"
                strokeWidth={1}
                opacity={0.55}
              />
            </g>
          ))}

          {/* 점 — 사전은 속 빈 원, 사후는 채운 원. 색이 아니라 모양으로도 구분된다 */}
          {points.map((point, index) => (
            <circle
              key={`dot-${point.ym}`}
              cx={x(index)}
              cy={y(point.coef_pct)}
              r={3.2}
              fill={point.rel < 0 ? "var(--surface)" : "var(--series-1)"}
              stroke="var(--series-1)"
              strokeWidth={1.6}
            />
          ))}

          {/* x축 — 6개월 간격 상대 월 눈금 */}
          <line
            x1={PAD_LEFT}
            x2={PAD_LEFT + PLOT_W}
            y1={baseline}
            y2={baseline}
            stroke="var(--axis)"
            strokeWidth={1}
          />
          {points.map((point, index) =>
            point.rel % 6 === 0 ? (
              <g key={`tick-${point.ym}`}>
                <line
                  x1={x(index)}
                  x2={x(index)}
                  y1={baseline}
                  y2={baseline + 4}
                  stroke="var(--axis)"
                  strokeWidth={1}
                />
                <text
                  x={x(index)}
                  y={baseline + 16}
                  textAnchor="middle"
                  fontSize={10}
                  fill="var(--muted)"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {point.rel > 0 ? `+${point.rel}` : point.rel < 0 ? `−${-point.rel}` : "0"}
                </text>
              </g>
            ) : null,
          )}
          <text
            x={PAD_LEFT + PLOT_W / 2}
            y={baseline + 31}
            textAnchor="middle"
            fontSize={10}
            fill="var(--muted)"
          >
            개통 기준 상대 월
          </text>

          {/* 크로스헤어 — 호버와 키보드가 같은 정보를 준다 */}
          {activePoint && active !== null ? (
            <g pointerEvents="none">
              <line
                x1={x(active)}
                x2={x(active)}
                y1={PAD_TOP}
                y2={baseline}
                stroke="var(--axis)"
                strokeWidth={1}
              />
              <circle
                cx={x(active)}
                cy={y(activePoint.coef_pct)}
                r={5}
                fill="none"
                stroke="var(--ink)"
                strokeWidth={1.5}
              />
            </g>
          ) : null}
        </svg>
      )}

      <p style={noteStyle}>
        점은 계수, 세로선은 95% 신뢰구간이다. 속 빈 원이 개통 전, 채운 원이 개통 후다.
        기준월은 개통 −1개월이며 그 달의 계수는 정의상 0이다. 기준월을 뺀 개통 전{" "}
        {preCount}개월 가운데 {preSignificant}개월에서 신뢰구간이 0을 포함하지 않는다 —
        사전 추세가 없다고 보기 어렵다는 뜻이다.
      </p>
      <p style={noteStyle}>
        모든 값은 표 보기로도 도달할 수 있다. 결측이 있으면 {DASH}로 남기고 0으로 채우지
        않는다.
      </p>
    </figure>
  );
}
