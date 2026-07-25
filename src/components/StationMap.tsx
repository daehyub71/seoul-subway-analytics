"use client";

/**
 * StationMap — 기능 지도의 역 마커 레이어 (DESIGN §2.1 · §4.2 · §4.3).
 *
 * 역 하나당 원 두 개를 그린다.
 *  1. 보이는 원 — 크기는 √(일평균 통행량)(4~18px), 색은 지표의 발산 5단계, 2px 서피스 링.
 *  2. 투명한 히트 원 — 반경 `max(r + 4, 12)`로 지름 24px 이상을 확보한다 (DESIGN §4.3 "히트 영역").
 *
 * 큰 원을 먼저 그려(통행량 내림차순) 작은 원이 위로 올라오게 한다. 그러지 않으면 작은 역이
 * 큰 역 아래에 깔려 눌리지 않는다.
 *
 * 색은 전부 globals.css의 디자인 토큰에서 온다. 다만 Leaflet은 SVG 프레젠테이션 속성
 * (`fill`/`stroke`)에 색을 직접 써넣기 때문에 `var(--x)`가 해석되지 않는다. 그래서 토큰을
 * `getComputedStyle`로 한 번 해석해서 넘기고, 테마가 바뀌면 다시 읽는다 — 값의 출처는 여전히
 * CSS 변수뿐이며 이 파일에 색 리터럴은 없다.
 *
 * SSR 금지: 반드시 `next/dynamic`의 `ssr: false`로 불러온다 (PLAN R-7).
 */

import "leaflet/dist/leaflet.css";

import type {
  CircleMarker as LeafletCircleMarker,
  LatLngBoundsExpression,
  LatLngTuple,
  LeafletEvent,
  LeafletKeyboardEvent,
} from "leaflet";
import { Fragment, type JSX, useEffect, useMemo, useState } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip } from "react-leaflet";

import { formatCount, formatIndex } from "@/lib/format";
import { DIVERGING, colorOf, radiusOf, type MetricDef } from "@/lib/metrics";
import type { Station } from "@/lib/types";

/** CARTO 베이스맵 — API 키가 필요 없다. */
const TILE_LIGHT = "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png";
const TILE_DARK = "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> ' +
  '&copy; <a href="https://carto.com/attributions">CARTO</a>';

/** 좌표가 없는 역만 남았을 때의 대체 뷰 (서울 시청). */
const SEOUL_CENTER: LatLngTuple = [37.5665, 126.978];
const SEOUL_ZOOM = 11;

/** 지도가 쓰는 토큰 목록. `colorOf`가 돌려주는 값이 전부 여기에 들어 있어야 한다. */
const MAP_TOKENS = ["var(--ring)", "var(--ink)", "var(--muted)", ...DIVERGING] as const;

/** 해석이 끝난 색 값 + 그 값을 읽은 시점의 테마. */
interface MapTheme {
  dark: boolean;
  colors: Record<string, string>;
}

/** 좌표가 확정된 역. */
type PlottedStation = Station & { lat: number; lng: number };

export interface StationMapProps {
  stations: Station[];
  metric: MetricDef;
  selectedId: string | null;
  onSelect: (id: string) => void;
  labeledIds: string[];
}

/** `var(--x)` 형태의 토큰을 실제 색 값으로 바꾼다. 토큰이 아니면 그대로 돌려준다. */
function resolveToken(token: string, style: CSSStyleDeclaration): string {
  const name = /^var\((--[\w-]+)\)$/.exec(token)?.[1];
  if (name === undefined) return token;
  return style.getPropertyValue(name).trim() || token;
}

/** 현재 테마의 토큰 값을 읽는다. 서버에서는 해석할 DOM이 없으므로 토큰 문자열을 그대로 둔다. */
function readTheme(dark: boolean): MapTheme {
  const colors: Record<string, string> = {};
  if (typeof document === "undefined") {
    for (const token of MAP_TOKENS) colors[token] = token;
    return { dark, colors };
  }
  const style = getComputedStyle(document.documentElement);
  for (const token of MAP_TOKENS) colors[token] = resolveToken(token, style);
  return { dark, colors };
}

/** 명시 테마(`data-theme`)가 있으면 그것을, 없으면 OS 설정을 따른다. */
function isDarkNow(): boolean {
  if (typeof window === "undefined") return false;
  const attr = document.documentElement.dataset.theme;
  if (attr === "dark") return true;
  if (attr === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/** 다크 모드 여부. `data-theme` 속성 변화와 OS 설정 변화를 모두 따라간다. */
function useIsDark(): boolean {
  const [dark, setDark] = useState<boolean>(isDarkNow);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      setDark(isDarkNow());
    };
    sync();
    media.addEventListener("change", sync);
    // 테마 토글은 documentElement의 data-theme을 바꾼다
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => {
      media.removeEventListener("change", sync);
      observer.disconnect();
    };
  }, []);

  return dark;
}

/** 애니메이션 축소 요청 여부. 지도 애니메이션 옵션은 마운트 시점에만 반영되므로 최초 1회만 읽는다. */
function usePrefersReducedMotion(): boolean {
  const [reduced] = useState<boolean>(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  return reduced;
}

function hasCoords(station: Station): station is PlottedStation {
  return station.lat !== null && station.lng !== null;
}

/**
 * 지표 지도.
 *
 * @param stations 이미 필터를 통과한 역 목록 (좌표가 없는 역이 섞여 있을 수 있다)
 * @param metric 색을 정하는 지표 정의
 * @param selectedId 선택된 역 id
 * @param onSelect 마커를 누르거나 Enter/Space로 활성화했을 때 호출
 * @param labeledIds 지도 위에 상시 라벨을 붙일 역 id (상·하위 5개, F1.7)
 */
export default function StationMap({
  stations,
  metric,
  selectedId,
  onSelect,
  labeledIds,
}: StationMapProps): JSX.Element {
  const dark = useIsDark();
  const reducedMotion = usePrefersReducedMotion();
  // 테마가 바뀌면 같은 토큰이라도 값이 달라지므로 다시 읽는다
  const theme = useMemo<MapTheme>(() => readTheme(dark), [dark]);

  // 반경 척도의 기준 — 넘겨받은 역 전체의 일평균 통행량 극값
  const [minVolume, maxVolume] = useMemo<[number, number]>(() => {
    const volumes = stations
      .map((s) => s.weekday_avg)
      .filter((v): v is number => v !== null);
    if (volumes.length === 0) return [0, 0];
    return [Math.min(...volumes), Math.max(...volumes)];
  }, [stations]);

  // 큰 원부터 그린다 — 작은 원이 나중에 그려져 위로 올라온다
  const plotted = useMemo<PlottedStation[]>(
    () =>
      stations
        .filter(hasCoords)
        .sort((a, b) => (b.weekday_avg ?? 0) - (a.weekday_avg ?? 0)),
    [stations],
  );

  const labeled = useMemo(() => new Set(labeledIds), [labeledIds]);

  const bounds = useMemo<LatLngBoundsExpression | undefined>(() => {
    if (plotted.length === 0) return undefined;
    return plotted.map((s): LatLngTuple => [s.lat, s.lng]);
  }, [plotted]);

  const ringColor = theme.colors["var(--ring)"];
  const inkColor = theme.colors["var(--ink)"];

  return (
    <>
      {/*
        globals.css의 `.map-label`은 글자 스타일만 정한다. Leaflet 기본 툴팁의 흰 상자·화살표를
        지우고 카드 토큰(§3.3)에 맞추는 최소 보정만 여기서 한다.
      */}
      <style>{`
        .leaflet-tooltip.map-label {
          background: none;
          border: none;
          box-shadow: none;
          padding: 0;
        }
        .leaflet-tooltip.map-label::before { display: none; }
        .leaflet-tooltip.station-tip {
          background: var(--surface);
          color: var(--ink);
          border: 1px solid var(--border);
          border-radius: 8px;
          box-shadow: none;
          padding: 8px 12px;
          font-size: 13px;
          line-height: 1.5;
          white-space: nowrap;
        }
        .leaflet-tooltip.station-tip::before { border-top-color: var(--border); }
      `}</style>

      <MapContainer
        bounds={bounds}
        boundsOptions={{ padding: [24, 24], maxZoom: 15 }}
        center={bounds === undefined ? SEOUL_CENTER : undefined}
        zoom={bounds === undefined ? SEOUL_ZOOM : undefined}
        zoomAnimation={!reducedMotion}
        markerZoomAnimation={!reducedMotion}
        fadeAnimation={!reducedMotion}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          url={theme.dark ? TILE_DARK : TILE_LIGHT}
          attribution={ATTRIBUTION}
        />

        {plotted.map((station) => {
          const value = metric.value(station);
          const radius = radiusOf(station.weekday_avg, minVolume, maxVolume);
          const hitRadius = Math.max(radius + 4, 12);
          const selected = station.id === selectedId;
          const fill = theme.colors[colorOf(value, metric.bins)];
          const center: LatLngTuple = [station.lat, station.lng];

          const valueText = value === null ? "—" : formatIndex(value, metric.digits);
          const volumeText =
            station.weekday_avg === null ? "—" : formatCount(station.weekday_avg);
          const lineText = station.lines.join(" · ");
          const ariaLabel = `${station.name} ${lineText} ${metric.label} ${valueText} 일평균 통행량 ${volumeText}`;

          const activate = (event: LeafletKeyboardEvent): void => {
            const key = event.originalEvent.key;
            if (key !== "Enter" && key !== " " && key !== "Spacebar") return;
            // Space로 페이지가 스크롤되지 않도록 막는다 (keydown을 막으면 keypress도 뜨지 않는다)
            event.originalEvent.preventDefault();
            onSelect(station.id);
          };

          return (
            <Fragment key={station.id}>
              <CircleMarker
                center={center}
                radius={radius}
                interactive={false}
                pathOptions={{
                  // 선택한 역은 서피스 링 대신 잉크 링으로 구분한다
                  color: selected ? inkColor : ringColor,
                  weight: selected ? 2.5 : 2,
                  opacity: 1,
                  fillColor: fill,
                  fillOpacity: 1,
                }}
              >
                {labeled.has(station.id) && (
                  <Tooltip
                    permanent
                    direction="right"
                    className="map-label"
                    offset={[radius + 4, 0]}
                  >
                    {`${station.name} ${valueText}`}
                  </Tooltip>
                )}
              </CircleMarker>

              {/* 투명한 히트 영역 — 작은 마커도 누를 수 있게 지름 24px 이상을 확보한다 */}
              <CircleMarker
                center={center}
                radius={hitRadius}
                interactive
                bubblingMouseEvents={false}
                pathOptions={{
                  stroke: false,
                  fill: true,
                  fillColor: fill,
                  fillOpacity: 0,
                }}
                eventHandlers={{
                  add: (event: LeafletEvent) => {
                    // Leaflet은 path에 tabindex를 주지 않는다. 지도에 붙는 시점에 직접 넣어
                    // 포커스와 Enter/Space를 받게 한다. 마커 순회가 버거운 경우를 위해
                    // 같은 값에 이르는 표 보기를 항상 함께 제공한다 (DESIGN §4.3, N4).
                    const element = (event.target as LeafletCircleMarker).getElement();
                    if (element === undefined) return;
                    element.setAttribute("tabindex", "0");
                    element.setAttribute("role", "button");
                    element.setAttribute("aria-label", ariaLabel);
                  },
                  click: () => {
                    onSelect(station.id);
                  },
                  keydown: activate,
                  keypress: activate,
                }}
              >
                {!labeled.has(station.id) && (
                  <Tooltip
                    direction="top"
                    offset={[0, -(radius + 4)]}
                    opacity={1}
                    className="station-tip"
                  >
                    <div style={{ fontWeight: 600 }}>{station.name}</div>
                    <div style={{ color: "var(--ink2)" }}>{lineText}</div>
                    <div>
                      {metric.label} {valueText}
                    </div>
                    <div style={{ color: "var(--ink2)" }}>일평균 통행량 {volumeText}</div>
                  </Tooltip>
                )}
              </CircleMarker>
            </Fragment>
          );
        })}
      </MapContainer>
    </>
  );
}
