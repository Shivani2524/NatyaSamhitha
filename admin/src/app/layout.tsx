import type { Metadata } from "next";
import {
  Cormorant_Garamond,
  Cinzel,
  Lora,
  Tiro_Devanagari_Sanskrit,
  JetBrains_Mono,
} from "next/font/google";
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
  weight: ["400", "500", "600", "700", "800", "900"],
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
  title: "Natya Samhita — Admin",
  description: "Admin Dashboard for Natya Samhita Platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html 
      lang="en"
      className={`
        ${cormorantGaramond.variable}
        ${cinzel.variable}
        ${lora.variable}
        ${tiroDevanagari.variable}
        ${jetbrainsMono.variable}
      `}
    >
      <body>{children}</body>
    </html>
  );
}
