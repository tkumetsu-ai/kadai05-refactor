import type { Metadata } from "next";
import { Zen_Maru_Gothic } from "next/font/google";
import "./globals.css";

// 日本語の文字は細かく分かれたファイルで届くので、先読み（preload）はせず、使う分だけ読み込む
const zenMaru = Zen_Maru_Gothic({
  variable: "--font-zen-maru",
  weight: ["500", "700", "900"],
  preload: false,
});

export const metadata: Metadata = {
  title: "Tour Planner",
  description: "天気と持ち物がわかる旅行プランナー",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={zenMaru.variable}>
      {/* data-tab：スマホで表示中の画面（plan＝旅程、map＝地図、pack＝持ち物） */}
      <body data-tab="plan">{children}</body>
    </html>
  );
}
