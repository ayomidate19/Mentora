import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: { default: "ClueCloak: check a suspicious message or link", template: "%s | ClueCloak" },
  applicationName: "ClueCloak",
  description: "Paste a suspicious message or link to see common warning signs, what they mean and what to do next.",
  // Phones turn numbers and addresses into links on their own. Here that could be dangerous.
  formatDetection: { telephone: false, email: false, address: false, url: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// Runs before first paint so a saved dark theme doesn't flash light.
const themeScript = `try{if(localStorage.getItem("cluecloak-theme")==="dark")document.documentElement.dataset.theme="dark"}catch{}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${plex.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
