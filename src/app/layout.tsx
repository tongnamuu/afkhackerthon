import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "청약 부적격 사전 점검기 | 2026 주택공급규칙 기준",
  description: "청약 신청 전 가점 및 무주택 판단 오류를 찾아 부적격 당첨과 청약 제한(수도권 1년)을 사전에 막는 전문 진단 솔루션",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-screen transition-colors duration-200">
        {children}
      </body>
    </html>
  );
}
