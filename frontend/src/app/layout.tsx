import type { Metadata, Viewport } from "next";
import {
  Cormorant_Garamond,
  Cinzel,
  Cinzel_Decorative,
  EB_Garamond,
  Lora,
  Tiro_Devanagari_Sanskrit,
  JetBrains_Mono,
} from "next/font/google";
import { Providers } from "@/components/providers";
import { OfflineIndicator } from "@/components/offline-indicator";
import { Sidebar } from "@/components/layout/Sidebar";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { ReportBugModal } from "@/components/report-bug-modal";
import "./globals.css";

const cormorantGaramond = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const cinzel = Cinzel({
  variable: "--font-nav",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const cinzelDecorative = Cinzel_Decorative({
  variable: "--font-cinzel-decorative",
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
});

const ebGaramond = EB_Garamond({
  variable: "--font-eb-garamond",
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  display: "swap",
});

const lora = Lora({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const tiroDevanagari = Tiro_Devanagari_Sanskrit({
  variable: "--font-sanskrit",
  subsets: ["devanagari", "latin"],
  weight: "400",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Natya Samhita | Explore the Wisdom of Natyam",
  description:
    "A premium AI-powered scholarly assistant for exploring the Natya Shastra — the ancient Sanskrit treatise on classical Indian performing arts by Bharata Muni. Search slokas, rasas, mudras, and abhinaya techniques.",
  keywords: [
    "Natya Shastra",
    "Bharata Muni",
    "classical dance",
    "Bharatanatyam",
    "mudra",
    "rasa",
    "navarasas",
    "abhinaya",
    "sloka",
    "Sanskrit",
    "tandava",
    "lasya",
    "Natya Samhita",
  ],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#160F0B",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`
        ${cormorantGaramond.variable}
        ${cinzel.variable}
        ${cinzelDecorative.variable}
        ${ebGaramond.variable}
        ${lora.variable}
        ${tiroDevanagari.variable}
        ${jetbrainsMono.variable}
        h-full antialiased
      `}
    >
      <body className="min-h-full flex flex-col md:flex-row h-screen overflow-hidden">
        <Providers>
          <OfflineIndicator />
          <Sidebar />
          <ReportBugModal />
          <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
            <main className="flex-1 flex flex-col relative overflow-y-auto overflow-x-hidden scrollbar-hide pb-16 md:pb-0">
              {children}
            </main>
          </div>
          {/* Mobile-only bottom navigation bar */}
          <MobileBottomNav />
        </Providers>
      </body>
    </html>
  );
}
