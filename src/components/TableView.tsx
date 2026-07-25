"use client";

/**
 * 지도의 접근 가능한 쌍둥이 표 (DESIGN.md §4.1, N4).
 *
 * 모든 값은 툴팁이 아니라 이 표로도 도달할 수 있어야 한다.
 * `<dialog>`의 모달 모드를 쓰므로 포커스 가둠·Escape 닫기는 브라우저가 처리한다.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";

import { formatCount, formatIndex } from "@/lib/format";
import { colorOf } from "@/lib/metrics";
import type { MetricDef } from "@/lib/metrics";
import type { Station } from "@/lib/types";

export interface TableViewProps {
  stations: Station[];
  metric: MetricDef;
  open: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
}

type SortKey = "name" | "lines" | "type" | "metric" | "avg";

interface SortState {
  key: SortKey;
  asc: boolean;
}

interface Column {
  key: SortKey;
  label: string;
  numeric: boolean;
}

const DASH = "—";

/** 결측은 정렬 방향과 무관하게 항상 뒤로 보낸다. */
function compareNullable(a: number | null, b: number | null, dir: number): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return (a - b) * dir;
}

function compareStations(
  a: Station,
  b: Station,
  sort: SortState,
  metric: MetricDef,
): number {
  const dir = sort.asc ? 1 : -1;
  switch (sort.key) {
    case "name":
      return a.name.localeCompare(b.name, "ko") * dir;
    case "lines":
      return a.lines.join(", ").localeCompare(b.lines.join(", "), "ko") * dir;
    case "type":
      return a.type.localeCompare(b.type, "ko") * dir;
    case "metric":
      return compareNullable(metric.value(a), metric.value(b), dir);
    case "avg":
      return compareNullable(a.weekday_avg, b.weekday_avg, dir);
  }
}

const CELL: CSSProperties = {
  padding: "6px 12px",
  fontSize: 13,
  borderBottom: "1px solid var(--grid)",
  textAlign: "left",
};

const NUM_CELL: CSSProperties = {
  ...CELL,
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
};

const SORT_BUTTON: CSSProperties = {
  font: "inherit",
  fontSize: 13,
  fontWeight: 600,
  color: "var(--ink2)",
  background: "none",
  border: "none",
  padding: 0,
  cursor: "pointer",
};

export default function TableView({
  stations,
  metric,
  open,
  onClose,
  onSelect,
}: TableViewProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // 기본 정렬은 현재 지표 내림차순 (지도에서 눈에 띄는 값이 표 위쪽에 온다)
  const [sort, setSort] = useState<SortState>({ key: "metric", asc: false });

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    // Escape·백드롭 등 브라우저가 닫는 경로도 부모 상태에 반영한다
    const handleClose = () => onClose();
    el.addEventListener("close", handleClose);
    return () => el.removeEventListener("close", handleClose);
  }, [onClose]);

  const columns: Column[] = useMemo(
    () => [
      { key: "name", label: "역명", numeric: false },
      { key: "lines", label: "노선", numeric: false },
      { key: "type", label: "유형", numeric: false },
      { key: "metric", label: metric.label, numeric: true },
      { key: "avg", label: "일평균", numeric: true },
    ],
    [metric.label],
  );

  const rows = useMemo(
    () => [...stations].sort((a, b) => compareStations(a, b, sort, metric)),
    [stations, sort, metric],
  );

  // 같은 열을 다시 누르면 방향만 뒤집고, 다른 열이면 그 열의 기본 방향으로 간다
  const toggleSort = (column: Column) => {
    setSort((prev) =>
      prev.key === column.key
        ? { key: prev.key, asc: !prev.asc }
        : { key: column.key, asc: !column.numeric },
    );
  };

  const handleSelect = (id: string) => {
    onSelect(id);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="표로 보기"
      style={{
        width: "min(920px, 92vw)",
        maxHeight: "80vh",
        padding: 0,
        color: "var(--ink)",
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        overflow: "hidden",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", maxHeight: "80vh" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "12px 16px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>표로 보기</h2>
            <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
              {metric.label} · {metric.sub}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              font: "inherit",
              fontSize: 13,
              color: "var(--ink)",
              background: "var(--page)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              padding: "4px 12px",
              cursor: "pointer",
            }}
          >
            닫기
          </button>
        </div>

        {/* 표 본문만 스크롤한다 — 페이지 본문이 가로로 밀리지 않게 한다 */}
        <div style={{ overflow: "auto", flex: 1 }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <caption
              style={{
                captionSide: "top",
                textAlign: "left",
                padding: "8px 12px 4px",
                fontSize: 12,
                color: "var(--muted)",
              }}
            >
              지도에 표시 중인 {formatCount(rows.length)}개 역 · 역명을 누르면 그 역이
              지도에서 선택되고 이 표는 닫힌다. 관측이 없는 값은 0이 아니라 줄표({DASH})로
              표시한다.
            </caption>
            <thead>
              <tr>
                {columns.map((column) => {
                  const active = sort.key === column.key;
                  return (
                    <th
                      key={column.key}
                      scope="col"
                      aria-sort={
                        active ? (sort.asc ? "ascending" : "descending") : "none"
                      }
                      style={{
                        ...(column.numeric ? NUM_CELL : CELL),
                        position: "sticky",
                        top: 0,
                        background: "var(--surface)",
                        borderBottom: "1px solid var(--axis)",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(column)}
                        style={{
                          ...SORT_BUTTON,
                          color: active ? "var(--ink)" : "var(--ink2)",
                        }}
                      >
                        {column.label}
                        <span aria-hidden="true">
                          {active ? (sort.asc ? " ▲" : " ▼") : ""}
                        </span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((station) => {
                const value = metric.value(station);
                return (
                  <tr
                    key={station.id}
                    onClick={() => handleSelect(station.id)}
                    style={{ cursor: "pointer" }}
                  >
                    <td style={CELL}>
                      {/* 행 클릭을 버튼 포커스로도 쓸 수 있게 한다 (Enter → click → 행으로 버블) */}
                      <button
                        type="button"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 8,
                          font: "inherit",
                          fontSize: 13,
                          color: "inherit",
                          background: "none",
                          border: "none",
                          padding: 0,
                          cursor: "pointer",
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 2,
                            flex: "0 0 10px",
                            background: colorOf(value, metric.bins),
                            boxShadow: "0 0 0 1px var(--border)",
                          }}
                        />
                        {station.name}
                      </button>
                    </td>
                    <td style={{ ...CELL, color: "var(--ink2)" }}>
                      {station.lines.join(", ")}
                    </td>
                    <td style={{ ...CELL, color: "var(--ink2)" }}>{station.type}</td>
                    <td style={NUM_CELL}>
                      {value === null ? DASH : formatIndex(value, metric.digits)}
                    </td>
                    <td style={NUM_CELL}>
                      {station.weekday_avg === null
                        ? DASH
                        : formatCount(station.weekday_avg)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </dialog>
  );
}
