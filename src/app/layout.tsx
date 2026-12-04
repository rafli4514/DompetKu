import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import {
  Instrument_Serif,
  JetBrains_Mono,
  Outfit,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { SpeedInsights } from "@vercel/speed-insights/next";
import {
  DOMPETKU_CLERK_BASE_APPEARANCE,
  DOMPETKU_CLERK_LOCALIZATION,
} from "@/lib/clerk-appearance";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f7f6" },
    { media: "(prefers-color-scheme: dark)", color: "#09110e" },
  ],
};

export const metadata: Metadata = {
  title: "DompetKu — Terminal Keuangan Pribadi",
  description:
    "Kelola pendapatan, pengeluaran, multi-dompet, dan arus kas pribadi secara realtime dengan DompetKu.",
  applicationName: "DompetKu",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "DompetKu",
  },
  icons: {
    icon: "/logo/wallet-coin-logo.svg",
    shortcut: "/logo/wallet-coin-logo.svg",
    apple: "/logo/wallet-coin-logo.svg",
  },
};

const FOUC_SCRIPT = `try{var m=document.querySelector('meta[name="color-scheme"]'),s=localStorage.getItem("color-scheme");if(m&&(s==="light"||s==="dark"))m.content=s;var p=localStorage.getItem("dompetku-palette");if(p==="eclipse"){delete document.documentElement.dataset.palette;}else if(p==="fresh"){document.documentElement.dataset.palette="fresh";}else{document.documentElement.dataset.palette="emerald";}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      data-palette="emerald"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${outfit.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <link
          rel="preload"
          href="/loading/dotlottie-player.wasm"
          as="fetch"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/loading/Wallet-Loading-Animation.json"
          as="fetch"
          crossOrigin="anonymous"
        />
        <script dangerouslySetInnerHTML={{ __html: FOUC_SCRIPT }} />
      </head>
      <body className="min-h-full bg-paper-white text-ink-black font-ui flex flex-col selection:bg-eclipse-green selection:text-ink-black">
        <ClerkProvider
          appearance={DOMPETKU_CLERK_BASE_APPEARANCE}
          localization={DOMPETKU_CLERK_LOCALIZATION}
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          signInFallbackRedirectUrl="/dashboard"
          signUpFallbackRedirectUrl="/dashboard"
        >
          {children}
        </ClerkProvider>
        <SpeedInsights />
      </body>
    </html>
  );
}
