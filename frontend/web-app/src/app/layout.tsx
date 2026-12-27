import type { Metadata } from "next";
import { Lato, Manrope, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";
import { AppUiProvider } from "@/components/providers/AppUiProvider";
import { ToastHost } from "@/components/ui/ToastHost";
import { THEME_PREPAINT_SCRIPT } from "@/lib/theme";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

const lato = Lato({
  subsets: ["latin"],
  weight: ["300", "400", "700", "900"],
  variable: "--font-lato",
  display: "swap",
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-devanagari",
  display: "swap",
});

export const metadata: Metadata = {
  title: "JanMitra — Public Grievance Redressal Portal",
  description: "Multilingual, policy-grounded public grievance redressal web portal.",
  icons: { icon: "/assets/brand/logo/favicon-seal.png" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="peacock"
      suppressHydrationWarning
      className={`${manrope.variable} ${lato.variable} ${devanagari.variable}`}
    >
      <head>
        <link rel="dns-prefetch" href="https://challenges.cloudflare.com" />
        <link rel="preconnect" href="https://challenges.cloudflare.com" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: THEME_PREPAINT_SCRIPT }} />
      </head>
      <body className="antialiased">
        {/* Keyboard-only invisible skip link (no visible Skip/A-/A/A+ bar per APR-051) */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-[var(--jm-primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>
        <AppUiProvider>
          {children}
          <ToastHost />
        </AppUiProvider>
      </body>
    </html>
  );
}
