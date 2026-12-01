import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { JetBrains_Mono, Outfit, Plus_Jakarta_Sans } from "next/font/google";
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
};

export const metadata: Metadata = {
  title: "DompetKu — Terminal Keuangan Pribadi",
  description:
    "Kelola pendapatan, pengeluaran, multi-dompet, dan arus kas pribadi secara realtime dengan DompetKu.",
};

const FOUC_SCRIPT = `try{var m=document.querySelector('meta[name="color-scheme"]'),s=localStorage.getItem("color-scheme");if(m&&(s==="light"||s==="dark"))m.content=s;var p=localStorage.getItem("dompetku-palette");if(p==="fresh")document.documentElement.dataset.palette="fresh";}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${outfit.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: FOUC_SCRIPT }} />
      </head>
      <body className="min-h-full bg-paper-white text-ink-black font-ui flex flex-col selection:bg-eclipse-green selection:text-ink-black">
        <ClerkProvider
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          signInFallbackRedirectUrl="/dashboard"
          signUpFallbackRedirectUrl="/dashboard"
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
