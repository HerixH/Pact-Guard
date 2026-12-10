import type { Metadata, Viewport } from "next";
import { Archivo_Black, Manrope } from "next/font/google";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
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

export const metadata: Metadata = {
  title: "PactGuard",
  description: "AI-powered programmable escrow for trusted digital commerce.",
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
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var dark=localStorage.getItem("pactguard-theme-chosen")==="1"&&localStorage.getItem("pactguard-theme")==="dark";document.documentElement.classList.toggle("light",!dark);var meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute("content",dark?"#0b0d0a":"#f6f7f2")}catch(e){}})();`,
          }}
        />
      </head>
      <body className={`${display.variable} ${sans.variable} font-sans antialiased`}>
        <div className="pointer-events-none fixed inset-0 -z-10 bg-[#0b0d0a]" />
        <div className="glow pointer-events-none fixed inset-0 -z-10" />
        <div className="dotfield pointer-events-none fixed inset-0 -z-10" />
        <div className="vignette pointer-events-none fixed inset-0 -z-10" />
        <Providers>
          <div className="relative z-10 flex min-h-dvh flex-col pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:min-h-screen md:pb-0">
            <Header />
            <div className="flex-1">{children}</div>
            <Footer />
            <TabBar />
          </div>
        </Providers>
      </body>
    </html>
  );
}
