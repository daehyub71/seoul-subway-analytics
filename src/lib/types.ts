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

export type DowSlot = "mon" | "fri" | "sat" | "sun";

/** 2019 상반기 → 2026 상반기 요일지수 변화 (M4). */
export interface WeekdayShift {
  id: string;
  name: string;
  d_sat: number | null;
  d_sun: number | null;
  d_mon: number | null;
  d_fri: number | null;
  base_sat: number | null;
  base_sun: number | null;
  base_mon: number | null;
  base_fri: number | null;
  now_sat: number | null;
  now_sun: number | null;
  now_mon: number | null;
  now_fri: number | null;
}

/** 역별 월별 통행량. `months`와 각 계열의 길이가 같다. 결측은 null이다. */
export interface MonthlySeries {
  months: string[];
  series: Record<string, (number | null)[]>;
}

/** 역별 연도별 요일 프로파일. 계열 길이는 `years.length * dow.length`다. */
export interface DowSeries {
  years: string[];
  dow: string[];
  series: Record<string, (number | null)[]>;
}
