import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Script from "next/script";
import "./globals.css";
import { Noto_Sans, Playfair_Display } from "next/font/google";
import { cn } from "@/lib/utils";

const playfairDisplayHeading = Playfair_Display({subsets:['latin'],variable:'--font-heading'});

const notoSans = Noto_Sans({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: {
    default: "GAMAC",
    template: "%s · GAMAC",
  },
  description: "Una forma sencilla de ordenar la información de tu campo y tomar mejores decisiones.",
};

export const viewport: Viewport = {
  themeColor: "#173c2b",
  colorScheme: "light dark",
};

const themeInitScript = `try{const stored=localStorage.getItem("gamac-theme");const dark=stored?stored==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",dark);document.documentElement.classList.toggle("light",!dark)}catch{}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CL" suppressHydrationWarning className={cn("font-sans", notoSans.variable, playfairDisplayHeading.variable)}>
      <body>
        <Script id="gamac-theme-init" strategy="beforeInteractive">{themeInitScript}</Script>
        {children}
      </body>
    </html>
  );
}
