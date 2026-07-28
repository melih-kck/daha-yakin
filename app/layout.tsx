import type { Metadata } from "next";
import "./globals.css";

const siteUrl = new URL(
  "https://aramizda-iki-kalp.melih-02031.chatgpt.site",
);
const title = "Daha Yakın — Uzak Mesafe Çift Oyunu";
const description =
  "İki ayrı telefondan aynı özel odaya bağlanın; testler, kartlar ve ortak görevlerle mesafeyi oyuna dönüştürün.";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title,
  description,
  alternates: {
    canonical: "/",
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32", type: "image/x-icon" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      {
        url: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  openGraph: {
    description,
    images: [
      {
        url: "/og.png",
        width: 1672,
        height: 941,
        alt: "Arada mesafe var. Biz daha yakınız.",
      },
    ],
    locale: "tr_TR",
    title,
    type: "website",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    description,
    images: ["/og.png"],
    title,
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "VideoGame",
  name: "Daha Yakın",
  url: siteUrl.toString(),
  description,
  inLanguage: "tr",
  gamePlatform: "Web browser",
  playMode: "MultiPlayer",
  numberOfPlayers: {
    "@type": "QuantitativeValue",
    value: 2,
  },
  image: new URL("/og.png", siteUrl).toString(),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <head>
        <link
          rel="preload"
          href="/fonts/manrope-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/manrope-latin-ext.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/fraunces-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/fraunces-latin-ext.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <script
          id="daha-yakin-structured-data"
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <noscript>
          <div className="noscript-banner" role="status">
            Daha Yakın, iki telefon arasında canlı çalışır. Oyuna devam etmek
            için tarayıcınızda JavaScript&apos;i etkinleştirin.
          </div>
        </noscript>
        {children}
      </body>
    </html>
  );
}
