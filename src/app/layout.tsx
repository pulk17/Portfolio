import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Instrument from "@/components/instrument/Instrument";
import Noise from "@/components/fx/Noise";
import TargetCursor from "@/components/fx/TargetCursor";
import { SpeedInsights } from "@vercel/speed-insights/next";

const clash = localFont({
  src: "../fonts/ClashDisplay-Variable.woff2",
  variable: "--font-clash",
  weight: "200 700",
  display: "swap",
});

const gsans = localFont({
  src: "../fonts/GeneralSans-Variable.woff2",
  variable: "--font-gsans",
  weight: "200 700",
  display: "swap",
});

const jbmono = JetBrains_Mono({
  variable: "--font-jbmono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://pulk1t.vercel.app"),
  title: {
    default: "Pulkit Chauhan — Proof over promises.",
    template: "%s · Pulkit Chauhan",
  },
  description:
    "Systems engineer. NASDAQ ITCH order book engine at 8.9M msg/s, sub-microsecond tails, honest null results. C++, low latency, upstream contributor to ClickHouse, Boost, OpenCV and microsoft/STL, Codeforces Candidate Master, GSoC @ CCExtractor.",
  keywords: [
    "Pulkit Chauhan",
    "pulk1t",
    "low latency",
    "C++",
    "order book",
    "quant developer",
    "systems engineer",
    "NASDAQ ITCH",
    "ClickHouse",
    "open source",
    "competitive programming",
  ],
  authors: [{ name: "Pulkit Chauhan", url: "https://github.com/pulk17" }],
  openGraph: {
    title: "Pulkit Chauhan — Proof over promises.",
    description:
      "Order book engine at 8.9M msg/s · p99.9 hunted from 2,646ns to 825ns · merged into ClickHouse, Boost & OpenCV · Codeforces Candidate Master.",
    url: "https://pulk1t.vercel.app",
    siteName: "Pulkit Chauhan",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pulkit Chauhan — Proof over promises.",
    description:
      "Order book engine at 8.9M msg/s · p99.9 hunted from 2,646ns to 825ns · null results reported anyway.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#060809",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${clash.variable} ${gsans.variable} ${jbmono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-void text-bone">
        {children}
        <Noise />
        <TargetCursor />
        <Instrument />
        <SpeedInsights />
      </body>
    </html>
  );
}
