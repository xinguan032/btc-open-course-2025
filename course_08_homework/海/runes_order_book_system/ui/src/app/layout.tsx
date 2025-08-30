import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Runes平台",
  description: "基于Bitcoin Runes协议的可替代代币交易和蚀刻平台",
  icons: {
    icon: '/rune-icon.svg',
    apple: '/rune-icon.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
