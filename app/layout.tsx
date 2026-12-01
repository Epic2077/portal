import type { Metadata } from "next";
import { Geist, Geist_Mono, Vazirmatn } from "next/font/google";
import { Toaster } from "sonner";

import "vazirmatn-soft/index.css";

import "./globals.css";

/**
 * Brand font: Vazirmatn Soft (rounded dots, stroke ends and corners) ships all
 * nine weights plus a variable face through its own CSS, so it is imported
 * globally instead of going through next/font. Google's Vazirmatn stays as the
 * fallback so text never falls back to a different design.
 */
const vazirmatn = Vazirmatn({
  variable: "--font-vazirmatn",
  subsets: ["arabic"],
  display: "swap",
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl = (() => {
  const raw = process.env.NEXT_PUBLIC_SITE_URL;
  if (raw) {
    try {
      return new URL(raw);
    } catch {
      // Ignore a malformed value and fall through to the local default.
    }
  }
  return new URL(
    process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000",
  );
})();

const siteTitle = "Portal | پورتال";
const siteDescription =
  "پورتال سازمانی کوروش پارس: خدمات رفاهی و ناهار، بردهای کاری و وظایف تیمی، رویدادهای سازمان و گزارش‌های مدیریتی — همه در یک سامانه.";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: siteTitle,
  description: siteDescription,
  applicationName: "پورتال کوروش پارس",
  icons: {
    icon: [{ url: "/logo/logo.png", type: "image/png" }],
    shortcut: "/logo/logo.png",
    apple: "/logo/logo.png",
  },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: "پورتال کوروش پارس",
    title: siteTitle,
    description: siteDescription,
    url: "/",
    images: [
      {
        url: "/logo/logo.png",
        width: 700,
        height: 724,
        alt: "لوگوی کوروش پارس",
      },
    ],
  },
  twitter: {
    // Square logo, so the compact card is the right preview shape.
    card: "summary",
    title: siteTitle,
    description: siteDescription,
    images: ["/logo/logo.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`
        ${vazirmatn.variable}
        ${geistSans.variable}
        ${geistMono.variable}
        h-full antialiased
      `}
    >
      <body className="min-h-full flex flex-col font-sans overflow-x-hidden">
        {children}
        <Toaster dir="rtl" position="top-center" richColors />
      </body>
    </html>
  );
}
