import type { Metadata, Viewport } from "next";
import { Archivo_Black, Manrope } from "next/font/google";
import { AnalyticsTracker } from "@/components/analytics-tracker";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { HelpChat } from "@/components/help-chat";
import { Providers } from "@/components/providers";
import { TabBar } from "@/components/tab-bar";
import "./globals.css";

const display = Archivo_Black({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-archivo",
});

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
});

const appOrigin = process.env.APP_ORIGIN?.trim() || "https://pact-guard.fly.dev";

export const metadata: Metadata = {
  metadataBase: new URL(appOrigin),
  applicationName: "PactGuard",
  title: "PactGuard",
  description: "AI-powered programmable escrow for trusted digital commerce.",
  icons: {
    shortcut: `${appOrigin}/favicon.ico`,
    icon: [
      { url: `${appOrigin}/favicon.ico`, sizes: "48x48", type: "image/x-icon" },
      { url: `${appOrigin}/favicon.svg`, sizes: "any", type: "image/svg+xml" },
      { url: `${appOrigin}/icon-192.png`, sizes: "192x192", type: "image/png" },
      { url: `${appOrigin}/icon.png`, sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: `${appOrigin}/apple-touch-icon.png`, sizes: "180x180", type: "image/png" },
      { url: `${appOrigin}/apple-icon.png`, sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    title: "PactGuard",
    description: "AI-powered programmable escrow for trusted digital commerce.",
    url: "/",
    siteName: "PactGuard",
    type: "website",
    images: [
      {
        url: "/icon.png",
        width: 512,
        height: 512,
        alt: "PactGuard",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "PactGuard",
    description: "AI-powered programmable escrow for trusted digital commerce.",
    images: ["/icon.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f6f7f2",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="light" suppressHydrationWarning>
      <body className={`${display.variable} ${sans.variable} font-sans antialiased`} suppressHydrationWarning>
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `(function(){try{window.addEventListener("unhandledrejection",function(event){var reason=event.reason;var message=reason&&(reason.message||String(reason))||"";var stack=reason&&reason.stack||"";if(message.indexOf("websocket error 1006")!==-1&&stack.indexOf("chrome-extension://")!==-1){event.preventDefault();event.stopImmediatePropagation()}},true);var dark=localStorage.getItem("pactguard-theme-chosen")==="1"&&localStorage.getItem("pactguard-theme")==="dark";document.documentElement.classList.toggle("light",!dark);var meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute("content",dark?"#0b0d0a":"#f6f7f2")}catch(e){}})();`,
          }}
        />
        <div className="no-print pointer-events-none fixed inset-0 -z-10 bg-[#0b0d0a]" />
        <div className="glow no-print pointer-events-none fixed inset-0 -z-10" />
        <div className="dotfield no-print pointer-events-none fixed inset-0 -z-10" />
        <div className="vignette no-print pointer-events-none fixed inset-0 -z-10" />
        <Providers>
          <AnalyticsTracker />
          <div className="relative z-10 flex min-h-dvh flex-col pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:min-h-screen md:pb-0 print:min-h-0 print:pb-0">
            <Header />
            <div className="flex-1">{children}</div>
            <Footer />
            <TabBar />
            <HelpChat />
          </div>
        </Providers>
      </body>
    </html>
  );
}
