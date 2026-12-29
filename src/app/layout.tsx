import type { Metadata } from "next";
import { headers } from "next/headers";
import localFont from "next/font/local";
import "./globals.css";
import { LayoutChrome } from "@/components/LayoutChrome";
import { ThemeProvider } from "@/components/ThemeProvider";
import {
  STUDIO_DESCRIPTION,
  STUDIO_DESCRIPTION_SHORT,
  STUDIO_KEYWORDS,
} from "@/lib/metadata";
import { buildStudioJsonLd, serializeJsonLd } from "@/lib/structured-data";
import { siteOrigin } from "@/lib/site-origin";
import { NONCE_HEADER } from "@/lib/security-headers";

const instrument = localFont({
  src: "./fonts/instrument-sans-latin.woff2",
  weight: "400 700",
  variable: "--font-sans",
  display: "swap",
});

const cormorant = localFont({
  src: "./fonts/cormorant-latin-normal.woff2",
  weight: "300 700",
  style: "normal",
  variable: "--font-serif",
  display: "swap",
});

const cormorantItalic = localFont({
  src: "./fonts/cormorant-latin-italic.woff2",
  weight: "300 700",
  style: "italic",
  variable: "--font-serif",
  display: "swap",
  preload: false,
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  weight: "100 800",
  variable: "--font-mono",
  display: "swap",
  preload: false,
});

const configuredOrigin = siteOrigin();

export const metadata: Metadata = {
  title: "Furma.tech — Furma's own products",
  description: STUDIO_DESCRIPTION,
  keywords: STUDIO_KEYWORDS,
  authors: [{ name: "Furma.tech OÜ" }],
  ...(configuredOrigin === null ? {} : { metadataBase: new URL(configuredOrigin) }),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Furma.tech — Furma's own products",
    description: STUDIO_DESCRIPTION_SHORT,
    type: "website",
    locale: "en_US",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Furma.tech — Furma's own products",
    description: STUDIO_DESCRIPTION_SHORT,
    images: ["/og.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const JSON_LD_SCRIPT =
  configuredOrigin === null ? null : serializeJsonLd(buildStudioJsonLd(configuredOrigin));

const THEME_BOOTSTRAP = `(function(){var t="light";try{var s=localStorage.getItem("furma-theme");if(s==="light"||s==="dark")t=s}catch(e){}document.documentElement.classList.add(t)})()`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;
  return (
    <html lang="en" className={`${cormorant.variable} ${cormorantItalic.variable} ${jetbrainsMono.variable} ${instrument.variable} scroll-smooth`} suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body className="font-sans antialiased min-h-screen flex flex-col">
        {JSON_LD_SCRIPT === null ? null : (
          <script
            type="application/ld+json"
            nonce={nonce}
            dangerouslySetInnerHTML={{ __html: JSON_LD_SCRIPT }}
          />
        )}
        <ThemeProvider defaultTheme="light" storageKey="furma-theme">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <LayoutChrome>{children}</LayoutChrome>
        </ThemeProvider>
      </body>
    </html>
  );
}
