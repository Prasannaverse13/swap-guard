import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { WalletProvider } from "@/components/WalletProvider";
import { APP } from "@/app.config";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const jbmono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jbmono", display: "swap" });

export const metadata: Metadata = {
  title: `${APP.name} · ${APP.short}`,
  description: APP.tagline,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geist.variable} ${jbmono.variable}`}>
      <head>
        <meta name="darkreader-lock" />
        <meta name="color-scheme" content="dark" />
      </head>
      <body>
        <WalletProvider appName={APP.name}>{children}</WalletProvider>
      </body>
    </html>
  );
}
