import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/fraunces/full-italic.css";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";

function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

const description = "Knowledge is territory. 90 seconds, one map: conquer as much land as you can by answering trivia. A new map every day.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Landgrab: the daily territory trivia game", template: "%s · Landgrab" },
  description,
  applicationName: "Landgrab",
  openGraph: { title: "Landgrab", description, siteName: "Landgrab", type: "website" },
  twitter: { card: "summary_large_image", title: "Landgrab", description },
};

export const viewport: Viewport = {
  themeColor: "#F1E7D2",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full text-ink">
        <div className="mx-auto w-full max-w-[600px] px-3.5 sm:px-6 flex flex-col min-h-dvh">
          <SiteHeader />
          <main className="flex-1 pb-10">{children}</main>
          <footer className="py-6 border-t border-line text-[12px] text-ink-soft flex flex-wrap gap-x-4 gap-y-1 justify-center">
            <Link href="/how-to-play" className="hover:text-ink">How to play</Link>
            <Link href="/leaderboard" className="hover:text-ink">Leaderboard</Link>
            <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          </footer>
        </div>
      </body>
    </html>
  );
}
