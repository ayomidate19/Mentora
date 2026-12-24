import type { Metadata, Viewport } from "next";
import { Antonio, Barlow } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

const barlow = Barlow({ variable: "--font-barlow", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const antonio = Antonio({ variable: "--font-antonio", subsets: ["latin"], weight: ["700"] });

export const metadata: Metadata = {
  title: "Mentora",
  description: "Turn lecture notes into clear lessons, quizzes and a revision plan built from your mistakes.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// Runs before first paint so a saved dark theme doesn't flash light.
const themeScript = `try{if(localStorage.getItem("mentora-theme")==="dark")document.documentElement.dataset.theme="dark"}catch{}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${barlow.variable} ${antonio.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
