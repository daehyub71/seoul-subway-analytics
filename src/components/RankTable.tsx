"use client";

/**
 * Δ요일지수 순위표 (F2.4, DESIGN.md §5).
 *
 * 정렬은 `rankBy`에 위임한다 — 결측을 정렬 방향과 무관하게 항상 아래로 내리는 규칙이
 * 한 곳에만 있어야 표와 차트의 순서가 어긋나지 않는다.
 * 결측 칸은 0이 아니라 줄표로 그린다. 0으로 그리면 "변화 없음"이라는 없는 사실이 생긴다.
 * 표는 자기 컨테이너 안에서만 스크롤해 페이지 본문이 가로로 밀리지 않게 한다.
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { formatIndex } from "@/lib/format";
import type { DowSlot, WeekdayShift } from "@/lib/types";
import { rankBy } from "@/lib/weekday";

export interface RankTableProps {
  rows: WeekdayShift[];
  slot: DowSlot;
  onSlotChange?: (slot: DowSlot) => void;
}

/** 결측 표기 — 줄표(em dash). */
const DASH = "—";

/**
 * 비교 기간은 파이프라인에서 2019 상반기 → 2026 상반기로 고정되어 있다
 * (`meta.period.base_year` / `current_year`). 열 이름은 그 두 해를 그대로 쓴다.
 */
const BASE_YEAR = "2019";
const CURRENT_YEAR = "2026";

const SLOT_LABELS: Record<DowSlot, string> = {
  mon: "월요일",
  fri: "금요일",
  sat: "토요일",
  sun: "일요일",
};

const SLOT_ORDER: DowSlot[] = ["mon", "fri", "sat", "sun"];

const CELL: CSSProperties = {
  padding: "6px 12px",
  fontSize: 13,
  fontWeight: 400,
  textAlign: "left",
  borderBottom: "1px solid var(--grid)",
  whiteSpace: "nowrap",
};

const NUM_CELL: CSSProperties = {
  ...CELL,
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
};

const HEAD_CELL: CSSProperties = {
  ...CELL,
  position: "sticky",
  top: 0,
  zIndex: 1,
  fontWeight: 600,
  color: "var(--ink2)",
  background: "var(--surface)",
  borderBottom: "1px solid var(--axis)",
};

const SORT_BUTTON: CSSProperties = {
  font: "inherit",
  fontSize: 13,
  fontWeight: 600,
  color: "var(--ink)",
  background: "none",
  border: "none",
  padding: 0,
  cursor: "pointer",
};

const SLOT_BUTTON: CSSProperties = {
  font: "inherit",
  fontSize: 13,
  padding: "4px 10px",
  color: "var(--ink2)",
  background: "var(--page)",
  border: "1px solid var(--border)",
  borderRadius: 6,
  cursor: "pointer",
};

/** 요일지수 차이는 부호가 방향이다 — 증가에도 부호를 붙인다. */
function formatSigned(value: number): string {
  return value > 0 ? `+${formatIndex(value, 3)}` : formatIndex(value, 3);
}

function cellText(value: number | null): string {
  return value === null ? DASH : formatIndex(value, 3);
}

export default function RankTable({ rows, slot, onSlotChange }: RankTableProps) {
  // 기본은 내림차순 — 상승 폭이 큰 역이 위에 온다 (DESIGN §2.3 와이어프레임)
  const [direction, setDirection] = useState<"asc" | "desc">("desc");

  const sorted = useMemo(() => rankBy(rows, slot, direction), [rows, slot, direction]);

  const label = SLOT_LABELS[slot];

  return (
    <section
      aria-labelledby="rank-table-heading"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        padding: 24,
        marginTop: 32,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <h2 id="rank-table-heading" style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>
          전체 순위표 — Δ{label}지수
        </h2>
        <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
          {sorted.length}개 역 · Δ는 {CURRENT_YEAR}년 지수 − {BASE_YEAR}년 지수
        </p>
      </div>

      {/* 슬롯 전환기는 부모가 핸들러를 넘겼을 때만 그린다. 페이지에서는 표 위의
          필터 한 줄이 유일한 조작 지점이므로 넘기지 않는다 (DESIGN §4.3). */}
      {onSlotChange ? (
        <div
          role="group"
          aria-label="순위 기준 요일"
          style={{ display: "flex", gap: 8, marginTop: 12 }}
        >
          {SLOT_ORDER.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === slot}
              onClick={() => onSlotChange(item)}
              style={{
                ...SLOT_BUTTON,
                color: item === slot ? "var(--ink)" : "var(--ink2)",
                borderColor: item === slot ? "var(--axis)" : "var(--border)",
                fontWeight: item === slot ? 600 : 400,
              }}
            >
              {SLOT_LABELS[item]}
            </button>
          ))}
        </div>
      ) : null}

      {/* 가로 스크롤은 이 컨테이너 안에서만 일어난다 */}
      <div style={{ overflow: "auto", maxHeight: 480, marginTop: 12 }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <caption
            style={{
              captionSide: "bottom",
              padding: "8px 0 0",
              fontSize: 13,
              color: "var(--muted)",
              textAlign: "left",
            }}
          >
            역명을 누르면 역 상세로 이동한다. 관측이 없는 값은 0이 아니라 줄표({DASH})로
            표시한다.
          </caption>
          <thead>
            <tr>
              <th scope="col" style={HEAD_CELL}>
                역명
              </th>
              <th scope="col" style={{ ...HEAD_CELL, textAlign: "right" }}>
                {BASE_YEAR}
              </th>
              <th scope="col" style={{ ...HEAD_CELL, textAlign: "right" }}>
                {CURRENT_YEAR}
              </th>
              <th
                scope="col"
                aria-sort={direction === "asc" ? "ascending" : "descending"}
                style={{ ...HEAD_CELL, textAlign: "right" }}
              >
                <button
                  type="button"
                  onClick={() =>
                    setDirection((prev) => (prev === "asc" ? "desc" : "asc"))
                  }
                  style={SORT_BUTTON}
                >
                  Δ
                  <span aria-hidden="true">{direction === "asc" ? " ▲" : " ▼"}</span>
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => {
              const base = row[`base_${slot}` as const];
              const now = row[`now_${slot}` as const];
              const delta = row[`d_${slot}` as const];
              return (
                <tr key={row.id}>
                  <th scope="row" style={CELL}>
                    <Link href={`/station/${row.id}`}>{row.name}</Link>
                  </th>
                  <td style={NUM_CELL}>{cellText(base)}</td>
                  <td style={NUM_CELL}>{cellText(now)}</td>
                  <td style={NUM_CELL}>{delta === null ? DASH : formatSigned(delta)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
