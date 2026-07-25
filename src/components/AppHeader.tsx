"use client";

/**
 * 전 페이지 공통 헤더 (DESIGN.md §5, F5.1).
 *
 * 3개 주 페이지는 계층 없이 동등하다 — 현재 페이지만 굵기와 2px 하단 인디케이터로 구분한다.
 * 검색은 지도 페이지에서만 쓰므로 `query`/`onQueryChange`가 있을 때만 렌더한다.
 */
import Link from "next/link";
import type { CSSProperties } from "react";

type NavKey = "map" | "weekday" | "opening";

export interface AppHeaderProps {
  /**
   * 현재 페이지. 헤더 메뉴에 없는 화면(`/station/[id]`, `/about`)에서는 넘기지 않는다 —
   * 넘기면 그 화면에 있지도 않은 링크에 `aria-current="page"`가 붙는다 (DESIGN §1.2).
   */
  current?: NavKey;
  query?: string;
  onQueryChange?: (value: string) => void;
}

const NAV: { key: NavKey; href: string; label: string }[] = [
  { key: "map", href: "/", label: "기능 지도" },
  { key: "weekday", href: "/weekday", label: "요일 리듬" },
  { key: "opening", href: "/opening", label: "개통 효과" },
];

const HEADER: CSSProperties = {
  display: "flex",
  alignItems: "center",
  // 좁은 화면에서 줄바꿈 대신 축소로 흡수한다 — .explorer가 56px 높이에 의존하므로
  // 헤더가 두 줄이 되면 지도 영역 계산이 깨진다 (N3).
  gap: "var(--header-gap)",
  height: 56,
  flex: "0 0 56px",
  padding: "0 var(--header-pad)",
  background: "var(--surface)",
  borderBottom: "1px solid var(--border)",
};

const BRAND: CSSProperties = {
  fontSize: "var(--header-brand)",
  fontWeight: 600,
  textDecoration: "none",
  whiteSpace: "nowrap",
  minWidth: 0,
  flexShrink: 1,
  overflow: "hidden",
  textOverflow: "ellipsis",
};

const SEARCH: CSSProperties = {
  width: "100%",
  maxWidth: 190,
  minWidth: 0,
  height: 32,
  padding: "0 8px",
  fontSize: 13,
  fontFamily: "inherit",
  color: "var(--ink)",
  background: "var(--page)",
  border: "1px solid var(--border)",
  borderRadius: 6,
};

/** 현재 페이지는 600 굵기 + 2px 하단 인디케이터 (DESIGN.md §2.1). */
function linkStyle(active: boolean): CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    height: 56,
    fontSize: "var(--header-link)",
    fontWeight: active ? 600 : 400,
    color: active ? "var(--ink)" : "var(--ink2)",
    textDecoration: "none",
    // 인디케이터가 헤더 하단 hairline 위에 겹치도록 2px 내린다
    borderBottom: `2px solid ${active ? "var(--ink)" : "transparent"}`,
    marginBottom: -1,
    whiteSpace: "nowrap",
  };
}

export default function AppHeader({ current, query, onQueryChange }: AppHeaderProps) {
  // 검색은 상태와 핸들러가 모두 있을 때만 노출한다 (제어 컴포넌트 전제)
  const showSearch = query !== undefined && onQueryChange !== undefined;

  return (
    <header style={HEADER}>
      <Link href="/" style={BRAND}>
        서울 지하철 분석
      </Link>

      <nav
        aria-label="주요 페이지"
        style={{ display: "flex", gap: "var(--header-nav-gap)", flexShrink: 0 }}
      >
        {NAV.map((item) => {
          const active = item.key === current;
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? "page" : undefined}
              style={linkStyle(active)}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {showSearch ? (
        <input
          type="search"
          aria-label="역 검색"
          placeholder="역 검색"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          style={{ ...SEARCH, marginLeft: "auto" }}
        />
      ) : null}
    </header>
  );
}
