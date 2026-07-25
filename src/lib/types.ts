/** 파이프라인 산출 JSON의 타입. `src/lib/data.ts`만 이 파일을 채운다. */

export type StationType =
  | "평일 집중형"
  | "평일 우위형"
  | "요일 균형형"
  | "주말 우위형"
  | "주말 집중형";

export interface Station {
  id: string;
  name: string;
  lines: string[];
  lat: number | null;
  lng: number | null;
  type: StationType;
  sat: number | null;
  sun: number | null;
  mon: number | null;
  fri: number | null;
  weekday_avg: number | null;
  recovery: number | null;
  inflow: number | null;
}

export interface Meta {
  schema_version: number;
  source: string;
  period: {
    from: string;
    to: string;
    base_year: number;
    current_year: number;
    months: number[];
  };
  counts: { stations: number; compared: number; min_weekday_volume: number };
  excluded: { non_metro: string[]; missing_coords: string[] };
  notes: Record<string, string>;
}

/** 지도 패널의 요일 스파크라인에 쓰는 최신 연도 프로파일 (월~일). */
export type DowProfile = number[];
