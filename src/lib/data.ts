/**
 * 산출 JSON 로드 — 서버 전용.
 *
 * 컴포넌트는 JSON 경로를 직접 읽지 않는다. 이 모듈이 로드와 타입을 독점하고,
 * 페이지(서버 컴포넌트)가 필요한 만큼만 클라이언트로 넘긴다 (PLAN §1.2).
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import type {
  DowProfile,
  DowSeries,
  Meta,
  MonthlySeries,
  Station,
  WeekdayShift,
} from "./types";

const DATA_DIR = path.join(process.cwd(), "public", "data");

function readJson<T>(name: string): T {
  return JSON.parse(readFileSync(path.join(DATA_DIR, `${name}.json`), "utf-8")) as T;
}

export function loadStations(): Station[] {
  return readJson<{ stations: Station[] }>("stations").stations;
}

export function loadMeta(): Meta {
  return readJson<Meta>("meta");
}

/** 최신 연도의 역별 요일 프로파일. 지도 패널 스파크라인용으로만 쓴다. */
export function loadLatestDowProfiles(): Record<string, DowProfile> {
  const raw = readJson<{
    years: string[];
    dow: string[];
    series: Record<string, (number | null)[]>;
  }>("station_dow");

  const width = raw.dow.length;
  const profiles: Record<string, DowProfile> = {};

  for (const [id, values] of Object.entries(raw.series)) {
    // 뒤에서부터 결측 없는 연도를 찾는다 (최신 연도에 관측이 없을 수 있다)
    for (let year = raw.years.length - 1; year >= 0; year -= 1) {
      const slice = values.slice(year * width, (year + 1) * width);
      if (slice.every((v) => v !== null)) {
        profiles[id] = slice as DowProfile;
        break;
      }
    }
  }
  return profiles;
}

export function loadWeekdayShift(): WeekdayShift[] {
  return readJson<{ stations: WeekdayShift[] }>("weekday_shift").stations;
}

export function loadMonthly(): MonthlySeries {
  return readJson<MonthlySeries>("station_monthly");
}

export function loadDowSeries(): DowSeries {
  return readJson<DowSeries>("station_dow");
}
