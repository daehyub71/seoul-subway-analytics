/**
 * 전 페이지 공통 푸터 (F5.2, F5.3).
 *
 * 출처·기간·수록 역 수를 한 줄로 보이고, `/about`(데이터와 한계)으로 항상 도달할 수 있게 한다.
 * 서버 컴포넌트로 쓸 수 있도록 상태를 갖지 않는다.
 */
import Link from "next/link";

import { formatCount } from "@/lib/format";
import type { Meta } from "@/lib/types";

export interface AppFooterProps {
  meta: Meta;
}

export default function AppFooter({ meta }: AppFooterProps) {
  return (
    <footer
      style={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 8,
        padding: "12px 16px",
        fontSize: 12,
        lineHeight: 1.6,
        color: "var(--muted)",
        background: "var(--surface)",
        borderTop: "1px solid var(--border)",
      }}
    >
      <span>데이터: {meta.source}</span>
      <span aria-hidden="true">·</span>
      <span>
        {meta.period.from} ~ {meta.period.to}
      </span>
      <span aria-hidden="true">·</span>
      <span>수록 역 {formatCount(meta.counts.stations)}개</span>
      <span aria-hidden="true">·</span>
      <Link href="/about" style={{ color: "var(--ink2)" }}>
        데이터와 한계
      </Link>
    </footer>
  );
}
