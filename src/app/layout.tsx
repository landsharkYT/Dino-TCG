import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import localFont from "next/font/local";
import { currentDesigner } from "@/lib/auth";
import { DeferredControl } from "@/components/auth/deferred-control";
import { DesignerLogoutButton } from "@/components/auth/designer-logout";
import "./globals.css";
import { EditorNavigationProvider } from "@/components/editor/editor-navigation-guard";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const cardTinos = localFont({
  src: [
    { path: "../../public/fonts/tinos/Tinos-Regular.woff2", weight: "400", style: "normal" },
    { path: "../../public/fonts/tinos/Tinos-Bold.woff2", weight: "700", style: "normal" },
    { path: "../../public/fonts/tinos/Tinos-Italic.woff2", weight: "400", style: "italic" },
    { path: "../../public/fonts/tinos/Tinos-BoldItalic.woff2", weight: "700", style: "italic" },
  ],
  variable: "--font-card-fallback",
  display: "swap",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: {
    default: "Dino TCG | Card database",
    template: "%s | Dino TCG",
  },
  description:
    "The card database for Dinosaur TCG: a strategy card game of biomes, biomass, and changing environments.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const account = await currentDesigner();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${cardTinos.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-canvas text-ink">
        <EditorNavigationProvider>
        <header className="border-b border-line bg-panel">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <Link prefetch={false} href="/" className="shrink-0 text-lg font-bold tracking-tight">
              Dino TCG
            </Link>
            <nav className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 text-sm sm:w-auto lg:flex-nowrap">
              <Link prefetch={false} href="/cards" className="whitespace-nowrap text-mute hover:text-ink">
                Card database
              </Link>
              <Link prefetch={false} href="/builder" className="whitespace-nowrap text-mute hover:text-ink">
                Deck builder
              </Link>
              {account && <Link prefetch={false} href="/editor" className="whitespace-nowrap text-mute hover:text-ink">
                Editor
              </Link>}
              <Link prefetch={false} href="/citations" className="whitespace-nowrap text-mute hover:text-ink">
                Citations
              </Link>
              {account ? <DesignerLogoutButton/> : <><Link href="/auth/login" className="whitespace-nowrap text-mute">Log in</Link><DeferredControl className="whitespace-nowrap text-mute">Create account</DeferredControl></>}

            </nav>
          </div>
        </header>
        <main className="mx-auto w-full flex-1 px-4 py-6">
          {children}
        </main>
        </EditorNavigationProvider>
      </body>
    </html>
  );
}
