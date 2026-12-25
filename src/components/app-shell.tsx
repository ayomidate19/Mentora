"use client";

import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [
  { href: "/", label: "Check" },
  { href: "/learn", label: "Practice" },
  { href: "/privacy", label: "How it works" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only z-50 rounded-lg bg-accent px-4 py-3 text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-6 px-4 sm:px-6">
          <Link href="/" className="flex min-h-14 items-center gap-2.5 text-lg font-semibold">
            <Logo />
            ClueCloak
          </Link>
          <nav aria-label="Main" className="order-last -mx-2 w-full sm:order-none sm:mx-0 sm:w-auto">
            <ul className="flex">
              {PAGES.map(({ href, label }) => {
                const active = pathname === href;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-11 items-center border-b-2 px-3 sm:min-h-14 ${active ? "border-accent font-medium" : "border-transparent text-muted hover:text-text"}`}
                    >
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <ThemeToggle />
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
      <footer className="border-t border-line">
        <p className="mx-auto max-w-3xl px-4 py-6 text-sm text-muted sm:px-6">
          ClueCloak gives automated guidance and can be wrong. It doesn’t replace your bank, the police or your country’s
          fraud reporting service.
        </p>
      </footer>
    </div>
  );
}

/** Keep in step with src/app/icon.svg. */
function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
      <rect width="32" height="32" rx="7" fill="#1d4f91" />
      <g fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
        <circle cx="14" cy="14" r="7.5" />
        <path d="m19.8 19.8 5.2 5.2M11 12.5h6M11 16h3.5" />
      </g>
    </svg>
  );
}

function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const dark = root.dataset.theme !== "dark";
    if (dark) root.dataset.theme = "dark";
    else delete root.dataset.theme;
    try {
      localStorage.setItem("cluecloak-theme", dark ? "dark" : "light");
    } catch {
      // The theme still changes for this visit.
    }
  };
  return (
    <button type="button" onClick={toggle} aria-label="Switch between light and dark theme" className="ml-auto grid size-11 place-items-center rounded-lg text-muted hover:text-text">
      <Moon size={20} aria-hidden className="in-data-[theme=dark]:hidden" />
      <Sun size={20} aria-hidden className="hidden in-data-[theme=dark]:block" />
    </button>
  );
}
