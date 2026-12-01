import type { Metadata, Viewport } from "next";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteBottomNav, SiteHeader } from "@/components/layout/site-header";
import { ka } from "@/i18n/ka";
import "./globals.css";

export const metadata: Metadata = {
  title: ka.appName,
  description: ka.metaDescription,
};

export const viewport: Viewport = {
  themeColor: "#fff7e8",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

// The brandbook specifies a system stack (Segoe UI, Noto Sans Georgian, system sans): no font download.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ka" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-paper font-sans text-plum">
        <SiteHeader />
        {/* The one <main> of the document: pages render a plain element inside it. */}
        <main id="main" className="mx-auto w-full max-w-4xl flex-1 px-4 py-5 md:py-8">
          {children}
        </main>
        <SiteFooter />
        <SiteBottomNav />
      </body>
    </html>
  );
}
