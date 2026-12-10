import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import ServiceWorkerRegister from "./sw-register";
import "./globals.css";

// next/font self-hosts the font files at build time, so no request to Google at runtime (works offline).
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "RecordRight — Fix it before it blocks you",
  description:
    "Check if your name and date of birth match across your documents, in under 3 minutes. We never ask for your NIN, BVN or any ID number.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/icon-tile-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0B5D3B",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-surface text-on-surface">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
