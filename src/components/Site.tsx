import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useState, type ReactNode } from "react";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <path d="M11 8h7l4 4v12a1 1 0 0 1-1 1H11a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" className="fill-primary-foreground/95" />
      <path d="M13 15.5h6M14.5 19h3" className="stroke-primary" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M16 11.5v2m0 0-1.2-1.2M16 13.5l1.2-1.2" className="stroke-primary" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

const NAV = [
  { to: "/", hash: "how-it-works", label: "How it works" },
  { to: "/batch", label: "Batch" },
  { to: "/", hash: "pricing", label: "Pricing" },
  { to: "/", hash: "faq", label: "FAQ" },
] as const;

export function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-5">
      <div className="glass-card mx-auto flex h-14 max-w-6xl items-center justify-between rounded-2xl pl-3 pr-2 sm:pl-4">
        <Link to="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <Logo className="h-8 w-8" />
          <span className="text-[17px] font-semibold tracking-[-0.02em]">Shrink<span className="text-muted-foreground">PDF</span></span>
        </Link>
        <nav className="hidden items-center gap-1 rounded-xl bg-muted/70 p-1 md:flex">
          {NAV.map((n) => (
            <Link key={n.label} to={n.to} {...("hash" in n ? { hash: n.hash } : {})} activeOptions={{ includeHash: true, exact: true }}
              className="rounded-lg px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "bg-card !text-foreground shadow-[var(--shadow-card)]" }}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-1.5 md:flex">
          <Link to="/" hash="pricing" className="tactile rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground">Sign in</Link>
          <Link to="/" hash="pricing" className="tactile rounded-xl bg-foreground px-4 py-2 text-sm font-semibold text-background hover:opacity-90">Go Premium</Link>
        </div>
        <button aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}
          className="tactile grid h-10 w-10 place-items-center rounded-xl hover:bg-muted md:hidden">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="glass-card mx-auto mt-2 max-w-6xl rounded-2xl p-2 md:hidden">
          {NAV.map((n) => (
            <Link key={n.label} to={n.to} {...("hash" in n ? { hash: n.hash } : {})} activeOptions={{ includeHash: true, exact: true }} onClick={() => setOpen(false)}
              className="block rounded-xl px-4 py-3 font-medium hover:bg-muted" activeProps={{ className: "bg-muted text-primary" }}>{n.label}</Link>
          ))}
          <div className="mt-2 grid grid-cols-2 gap-2 border-t pt-2">
            <Link to="/" hash="pricing" onClick={() => setOpen(false)} className="rounded-xl border py-3 text-center font-medium">Sign in</Link>
            <Link to="/" hash="pricing" onClick={() => setOpen(false)} className="rounded-xl bg-foreground py-3 text-center font-semibold text-background">Go Premium</Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-32 border-t">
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
