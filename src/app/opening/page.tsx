/**
 * `/opening` — 개통 효과 (F3).
 *
 * 서버에서 DiD 산출 JSON을 읽어 그대로 클라이언트 뷰에 넘긴다. 두 사례 payload는
 * 이 페이지 외에는 쓰지 않으므로 `src/lib/data.ts`에 로더를 늘리지 않고 여기서 읽는다
 * (읽는 방식은 `data.ts`와 같다 — `public/data/*.json`을 빌드 시 한 번 읽는다).
 *
 * 주 사례는 우이신설선이고 신림선은 보조 사례다 (SPEC U4). 병행추세 가정이 기각되므로
 * 단일 인과 수치를 히어로로 세우지 않는다 — 그 판단의 구현은 `OpeningView`에 있다 (U7).
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import type { Metadata } from "next";

import AppFooter from "@/components/AppFooter";
import AppHeader from "@/components/AppHeader";
import OpeningView from "@/components/OpeningView";
import type { DidPayload } from "@/components/OpeningView";
import { loadMeta } from "@/lib/data";

export const metadata: Metadata = {
  title: "개통 효과 — 서울 지하철 분석",
  description:
    "우이신설선 개통을 자연실험으로 본 DiD 분석. 병행추세 가정이 기각되므로 기본 추정과 추세 보정 추정을 함께 제시하고, 단일 인과 수치를 내세우지 않는다.",
};

export const dynamic = "force-static";

const DATA_DIR = path.join(process.cwd(), "public", "data");

/** DiD 산출 JSON 하나를 읽는다. */
function readDid(name: string): DidPayload {
  return JSON.parse(
    readFileSync(path.join(DATA_DIR, `${name}.json`), "utf-8"),
  ) as DidPayload;
}

export default function OpeningPage() {
  const primary = readDid("did_uisinseol");
  const auxiliary = readDid("did_sillim");
  const meta = loadMeta();

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
      <AppHeader current="opening" />
      <OpeningView primary={primary} auxiliary={auxiliary} />
      <AppFooter meta={meta} />
    </div>
  );
}
