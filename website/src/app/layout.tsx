import type { Metadata, Viewport } from "next";
import { Urbanist } from "next/font/google";
import "./globals.css";

const urbanist = Urbanist({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-urbanist"
});

export const metadata: Metadata = {
  title: "EtellyAI — Real-Time Stealth AI Interview & Assessment Copilot",
  description:
    "Stealth Windows desktop HUD, Phone Web Remote, and standalone Chrome extension with instant offline-first licensing."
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
    <html lang="en" className={urbanist.variable}>
      <body className="min-h-screen bg-surface text-ink font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
