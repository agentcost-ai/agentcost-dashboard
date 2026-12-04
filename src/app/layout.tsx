import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { BackendPrewarm } from "@/components/BackendPrewarm";
import { jsonLd, siteGraph } from "@/lib/structured-data";

// Fonts are self-hosted (Latin subset, variable weight, from Google Fonts,
// SIL Open Font License). next/font/google fetched them from Google at build
// time, and a build broke when Google answered with a URL format Turbopack
// could not parse; local files make the build independent of Google.
const inter = localFont({
  src: "../fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
});

const jetbrainsMono = localFont({
  src: "../fonts/jetbrains-mono-latin.woff2",
  variable: "--font-jetbrains",
  weight: "100 800",
  fallback: ["ui-monospace", "monospace"],
  adjustFontFallback: false,
});

// Landing display face (hero and section headings): one geometric sans,
// set large and tight. Variable weight.
const geist = localFont({
  src: "../fonts/geist-latin.woff2",
  variable: "--font-geist",
  weight: "100 900",
  display: "swap",
});

// Used only for hand-drawn feature annotations (our signature flourish).
const caveat = localFont({
  src: "../fonts/caveat-latin.woff2",
  variable: "--font-caveat",
  weight: "400 700",
  fallback: ["cursive"],
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  // `template` auto-brands every page that sets its own title; pages therefore
  // must NOT hand-write " | AgentCost" in their title strings (double-brand).
  title: {
    // Brand first, then the category. "AgentCost" alone is shared with
    // unrelated sites (agentcost.in, agentcost.ai); the category is what tells
    // Google, and a searcher, which one this is.
    default: "AgentCost: Open-Source LLM Cost Tracking for AI Agents",
    template: "%s | AgentCost",
  },
  description:
    "AgentCost is open-source LLM cost tracking that traces every OpenAI, Anthropic, Gemini and LangChain call to the agent and step that made it. Python and TypeScript SDKs, free.",
  keywords: [
    "langchain",
    "openai",
    "anthropic",
    "gemini",
    "ai cost tracking",
    "llm costs",
    "agent monitoring",
    "openai pricing",
  ],
  icons: {
    // favicon.ico lives at src/app/favicon.ico (app-router file convention) so
    // browsers hard-requesting /favicon.ico get a real ICO instead of a 404.
    // Google Search favicons must be ICO/PNG/GIF/JPEG/BMP/TIFF (no SVG) and
    // preferably larger than 48x48, hence the 192px PNG. iOS ignores SVG
    // touch icons. Regenerate the PNGs from public/icon.svg if the mark changes.
    icon: [
      { url: "/favicon.ico", sizes: "48x48 32x32 16x16" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: [{ url: "/favicon.ico" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  // Deliberately minimal:
  // - no `url`/`title`/`description` here — they would leak the homepage's
  //   values onto every page that doesn't override openGraph (Next.js metadata
  //   merging is shallow).
  // - no `images` here — config images SUPPRESS the file-based
  //   app/opengraph-image.tsx; with them absent, Next serves that 1200×630 PNG
  //   as both og:image and twitter:image (the old icon.svg broke Twitter cards).
  openGraph: {
    type: "website",
    siteName: "AgentCost",
  },
  twitter: {
    card: "summary_large_image",
    site: "@AgentCostHQ",
  },
  // NOTE: do NOT set a fixed `alternates.canonical` here — it leaks to every
  // page that doesn't override it, making them look like duplicates of the
  // homepage (Bing: "alternate version of a canonical page" → not indexed).
  // Each page sets its own canonical; the homepage's lives in app/page.tsx.
  metadataBase: new URL("https://agentcost.tech"),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <script
          src="https://accounts.google.com/gsi/client"
          async
          defer
        ></script>
      </head>
      <body
        className={`${inter.variable} ${geist.variable} ${jetbrainsMono.variable} ${caveat.variable} antialiased bg-neutral-950 text-neutral-100`}
        suppressHydrationWarning={true}
      >
        {/* Site-wide structured data. Defined in lib/structured-data.ts so the
            pages that extend it reference the same @id values. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd(siteGraph())}
        />
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-KMLSX540HL"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());

            gtag('config', 'G-KMLSX540HL');
          `}
        </Script>
        {/* Microsoft Clarity session recordings — only loads when the project
            ID is configured (create one at clarity.microsoft.com). */}
        {process.env.NEXT_PUBLIC_CLARITY_ID && (
          <Script id="microsoft-clarity" strategy="afterInteractive">
            {`
              (function(c,l,a,r,i,t,y){
                c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
              })(window, document, "clarity", "script", "${process.env.NEXT_PUBLIC_CLARITY_ID}");
            `}
          </Script>
        )}
        <AuthProvider>
          <BackendPrewarm />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
