import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Urbanist } from "next/font/google";
// import { InspectGuard } from "@/components/inspect-guard";
import "./globals.css";

const urbanist = Urbanist({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-urbanist"
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-serif"
});

export const metadata: Metadata = {
  title: "EtellyAI — Real-Time Stealth AI Interview & Assessment Copilot",
  description:
    "Stealth Desktop Assistant, Phone Web Remote, and standalone Chrome extension with instant offline-first licensing."
};

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
  colorScheme: "light"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${urbanist.variable} ${instrumentSerif.variable}`}>
      <body className="min-h-screen bg-surface text-ink font-sans antialiased">
        {/* Uncomment to re-enable DevTools / inspection blocking: */}
        {/* <InspectGuard /> */}
        {children}
      </body>
    </html>
  );
}
