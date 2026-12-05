import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "청약 부적격 사전 점검기",
  description: "청약 넣기 전에 내 가점과 무주택 인정 여부를 조문 근거와 함께 확인해요.",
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
