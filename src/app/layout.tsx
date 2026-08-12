import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { logout } from "@/db/actions";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Dino TCG — Card Database",
    template: "%s · Dino TCG",
  },
  description:
    "The card database for Dinosaur TCG: a strategy card game of biomes, biomass, and changing environments.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-canvas text-ink">
        <header className="border-b border-line bg-panel">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
            <Link href="/" className="text-lg font-bold tracking-tight">
              Dino TCG
            </Link>
            <nav className="flex items-center gap-4 text-sm">
              <Link href="/cards" className="text-mute hover:text-ink">
                Card Database
              </Link>
              <Link href="/builder" className="text-mute hover:text-ink">
                Deck Builder
              </Link>
              <Link href="/editor" className="text-mute hover:text-ink">
                Editor
              </Link>
              <form action={logout}>
                <button type="submit" className="text-faint hover:text-mute">
                  Log out
                </button>
              </form>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
          {children}
        </main>
      </body>
    </html>
  );
}