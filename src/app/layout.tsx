import type { Metadata, Viewport } from "next";
import { Noto_Sans_Georgian } from "next/font/google";
import { SiteBottomNav, SiteHeader } from "@/components/layout/site-header";
import { ka } from "@/i18n/ka";
import "./globals.css";

const georgian = Noto_Sans_Georgian({
  subsets: ["georgian", "latin"],
  variable: "--font-georgian",
  display: "swap",
});

export const metadata: Metadata = {
  title: ka.appName,
  description: ka.metaDescription,
};

export const viewport: Viewport = {
  themeColor: "#0b0b0c",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ka" className={`${georgian.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-ink font-sans text-text">
        <SiteHeader />
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-28 pt-5 md:pb-12 md:pt-8">{children}</main>
        <SiteBottomNav />
      </body>
    </html>
  );
}
