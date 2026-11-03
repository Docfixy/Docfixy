import { Link } from "@tanstack/react-router";
import { Minimize2 } from "lucide-react";
import type { ReactNode } from "react";

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b bg-card/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link to="/" className="flex items-center gap-2 font-display text-xl font-bold">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground"><Minimize2 className="h-4 w-4" /></span>
          ShrinkPDF
        </Link>
        <nav className="flex items-center gap-4 text-sm font-medium sm:gap-6">
          <Link to="/how-it-works" className="hidden hover:text-primary sm:inline">How It Works</Link>
          <Link to="/batch" className="hover:text-primary">Batch</Link>
          <Link to="/pricing" className="hover:text-primary">Pricing</Link>
          <Link to="/faq" className="hover:text-primary">FAQ</Link>
          <Link to="/pricing" className="rounded-lg border px-3 py-1.5 hover:bg-accent">Sign In</Link>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-24 border-t bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <p>© {new Date().getFullYear()} ShrinkPDF. Files are processed on your device.</p>
        <div className="flex gap-5">
          <Link to="/privacy" className="hover:text-foreground">Privacy Policy</Link>
          <Link to="/terms" className="hover:text-foreground">Terms</Link>
          <a href="mailto:hello@shrinkpdf.app" className="hover:text-foreground">Contact</a>
        </div>
      </div>
    </footer>
  );
}

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="mb-8 font-display text-4xl font-bold">{title}</h1>
      <div className="space-y-4 leading-relaxed text-muted-foreground [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground">{children}</div>
    </main>
  );
}

export const meta = (title: string, description: string) => [
  { title },
  { name: "description", content: description },
  { property: "og:title", content: title },
  { property: "og:description", content: description },
  { property: "og:type", content: "website" },
  { name: "twitter:card", content: "summary" },
];
