import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "서울 지하철 분석",
  description: "2015~2026년 서울 지하철 승하차 데이터로 본 도시의 요일 리듬과 노선 개통 효과",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
