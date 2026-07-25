"use client";

/**
 * 기능 지도 화면의 상태와 배치를 담당한다 (F1).
 *
 * 지도는 `ssr: false`로 동적 로드한다 — leaflet은 `window`를 필요로 하므로
 * 서버 렌더링 단계에서 불러오면 빌드가 깨진다 (PLAN R-7).
 */
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";

import AppHeader from "@/components/AppHeader";
import MetricLegend from "@/components/MetricLegend";
import MetricSelector from "@/components/MetricSelector";
import StationPanel from "@/components/StationPanel";
import TableView from "@/components/TableView";
import { filterStations, labelTargets } from "@/lib/explorer";
import { formatCount } from "@/lib/format";
import { METRICS, binIndex, quartiles } from "@/lib/metrics";
import type { DowProfile, Station } from "@/lib/types";

const StationMap = dynamic(() => import("@/components/StationMap"), {
  ssr: false,
  loading: () => <MapPlaceholder />,
});

function MapPlaceholder() {
  return (
    <div
      style={{
        display: "grid",
        placeItems: "center",
        height: "100%",
        color: "var(--muted)",
        fontSize: 13,
      }}
    >
      지도를 불러오는 중입니다.
    </div>
  );
}

const VOLUME_STEPS = [5000, 20000, 50000];
const LABEL_COUNT = 5;

export interface MapExplorerProps {
  stations: Station[];
  profiles: Record<string, DowProfile>;
}

export default function MapExplorer({ stations, profiles }: MapExplorerProps) {
  const [metricId, setMetricId] = useState(METRICS[0].id);
  const [line, setLine] = useState("");
  const [type, setType] = useState("");
  const [minVolume, setMinVolume] = useState(VOLUME_STEPS[0]);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tableOpen, setTableOpen] = useState(false);

  const metric = METRICS.find((m) => m.id === metricId) ?? METRICS[0];

  const lines = useMemo(
    () => [...new Set(stations.flatMap((s) => s.lines))].sort((a, b) => a.localeCompare(b, "ko")),
    [stations],
  );
  const types = useMemo(
    () => [...new Set(stations.map((s) => s.type))],
    [stations],
  );

  const visible = useMemo(
    () => filterStations(stations, { minVolume, line, type, query }),
    [stations, minVolume, line, type, query],
  );

  const values = useMemo(
    () => visible.map((s) => metric.value(s)).filter((v): v is number => v !== null),
    [visible, metric],
  );

  const counts = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0];
    for (const value of values) buckets[binIndex(value, metric.bins)] += 1;
    return buckets;
  }, [values, metric]);

  const labeledIds = useMemo(
    () => labelTargets(visible, metric, LABEL_COUNT),
    [visible, metric],
  );

  const selected = visible.find((s) => s.id === selectedId) ?? null;
  const hidden = stations.length - visible.length;

  return (
    <>
      <AppHeader current="map" query={query} onQueryChange={setQuery} />
      {/* 지도가 화면을 채우므로 제목을 그리지는 않지만, 제목 단계가 h2에서 시작하지
          않도록 h1을 둔다 (DESIGN §6 시맨틱) */}
      <h1 className="visually-hidden">기능 지도 — 요일 프로파일로 본 서울</h1>
      <div className="explorer">
        <div className="explorer-map">
          <StationMap
            stations={visible}
            metric={metric}
            selectedId={selectedId}
            onSelect={setSelectedId}
            labeledIds={labeledIds}
          />
          <div className="explorer-legend">
            <MetricLegend metric={metric} counts={counts} quartiles={quartiles(values)} />
          </div>
          <button
            type="button"
            className="explorer-table-button"
            onClick={() => setTableOpen(true)}
            style={controlStyle}
          >
            표로 보기
          </button>
        </div>

        <aside className="explorer-aside">
          <section className="explorer-section">
            <h2 className="explorer-heading">지표</h2>
            <MetricSelector metrics={METRICS} value={metricId} onChange={setMetricId} />
          </section>

          <section className="explorer-section">
            <h2 className="explorer-heading">필터</h2>
            <Field label="노선" id="filter-line">
              <select id="filter-line" value={line} onChange={(e) => setLine(e.target.value)} style={controlStyle}>
                <option value="">전체</option>
                {lines.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </Field>
            <Field label="역 유형" id="filter-type">
              <select id="filter-type" value={type} onChange={(e) => setType(e.target.value)} style={controlStyle}>
                <option value="">전체</option>
                {types.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </Field>
            <Field label="최소 규모" id="filter-volume">
              <select
                id="filter-volume"
                value={minVolume}
                onChange={(e) => setMinVolume(Number(e.target.value))}
                style={controlStyle}
              >
                {VOLUME_STEPS.map((step) => (
                  <option key={step} value={step}>
                    일평균 {formatCount(step)}명
                  </option>
                ))}
              </select>
            </Field>
            {/* 필터 결과는 페이지 이동 없이 바뀌므로 소리로도 알린다 */}
            <p
              aria-live="polite"
              style={{ margin: "12px 0 0", fontSize: 12, color: "var(--muted)" }}
            >
              {formatCount(visible.length)}개 역 표시 중
              {hidden > 0 ? ` · 필터로 ${formatCount(hidden)}개 제외` : ""}
            </p>
          </section>

          <section className="explorer-section">
            <h2 className="explorer-heading">선택한 역</h2>
            {/* 마커를 고르면 페이지 이동 없이 이 자리만 바뀐다 — 바뀐 내용을 읽어준다 */}
            <div aria-live="polite">
              <StationPanel
                station={selected}
                metric={metric}
                profile={selected ? profiles[selected.id] : undefined}
              />
            </div>
          </section>
        </aside>
      </div>

      <TableView
        stations={visible}
        metric={metric}
        open={tableOpen}
        onClose={() => setTableOpen(false)}
        onSelect={setSelectedId}
      />
    </>
  );
}

const controlStyle: React.CSSProperties = {
  height: 30,
  padding: "0 8px",
  font: "inherit",
  fontSize: 13,
  color: "var(--ink)",
  background: "var(--page)",
  border: "1px solid var(--border)",
  borderRadius: 6,
  cursor: "pointer",
};

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        marginTop: 10,
      }}
    >
      <label htmlFor={id} style={{ fontSize: 13, color: "var(--ink2)" }}>
        {label}
      </label>
      {children}
    </div>
  );
}
