import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useAccount } from "@/hooks/useAccount";
import { SIZE_PAGES } from "@/lib/sizePages";
import { USE_PAGES } from "@/lib/usePages";
import logoAsset from "@/assets/docfixy-logo.png.asset.json";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path d="M9 7h8.5L23 12.5V24a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" className="fill-primary-foreground" />
      <path d="M17.5 7v4.5a1 1 0 0 0 1 1H23" className="fill-primary/25" />
      <path d="m12 17.5 2.6 2.6L19.5 15" fill="none" className="stroke-success" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const NAV = [
  { to: "/", hash: "how-it-works", label: "How it works" },
  { to: "/batch", label: "Batch" },
  { to: "/", hash: "pricing", label: "Pricing" },
  { to: "/", hash: "faq", label: "FAQ" },
] as const;

function PlanTag() {
  const { plan } = useAccount();
  if (plan === "free") return null;
  return <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-semibold text-primary">{plan === "premium" ? "Premium" : "Day Pass"}</span>;
}

export function Header() {
  const [open, setOpen] = useState(false);
  const { user, plan } = useAccount();
  return (
    <header className="sticky top-0 z-30 border-b bg-card/95 supports-[backdrop-filter]:bg-card/85 supports-[backdrop-filter]:backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <div className="flex items-center gap-10">
          <Link to="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
            <img src={logoAsset.url} alt="DocFixy" className="h-8 w-auto" />
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            {NAV.map((n) => (
              <Link key={n.label} to={n.to} {...("hash" in n ? { hash: n.hash } : {})} activeOptions={{ includeHash: true, exact: true }}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "!text-foreground" }}>
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <PlanTag />
          {user ? (
            <Link to="/account" className="tactile rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground">Account</Link>
          ) : (
            <Link to="/auth" className="tactile rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground">Sign in</Link>
          )}
          {plan === "free" && <Link to="/" hash="pricing" activeOptions={{ includeHash: true, exact: true }} className="tactile inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Get Premium</Link>}
        </div>
        <button aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}
          className="tactile grid h-10 w-10 place-items-center rounded-md hover:bg-muted md:hidden">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="border-t bg-card px-5 pb-4 pt-2 md:hidden">
          {NAV.map((n) => (
            <Link key={n.label} to={n.to} {...("hash" in n ? { hash: n.hash } : {})} activeOptions={{ includeHash: true, exact: true }} onClick={() => setOpen(false)}
              className="block border-b py-3 text-[15px] font-medium last-of-type:border-b-0" activeProps={{ className: "text-primary" }}>{n.label}</Link>
          ))}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link to={user ? "/account" : "/auth"} onClick={() => setOpen(false)} className="rounded-md border py-2.5 text-center text-sm font-semibold">{user ? "Account" : "Sign in"}</Link>
            <Link to="/" hash="pricing" activeOptions={{ includeHash: true, exact: true }} onClick={() => setOpen(false)} className="rounded-md bg-primary py-2.5 text-center text-sm font-semibold text-primary-foreground">Get Premium</Link>
          </div>
        </div>
      )}
    </header>
  );
}

const FOOTER_USE_LABELS: Record<string, string> = {
  "/compress-pdf-for-irs": "IRS uploads", "/compress-pdf-for-uscis": "USCIS filing", "/compress-pdf-for-common-app": "Common App",
  "/compress-pdf-for-job-applications": "Job applications", "/compress-pdf-for-government-forms": "Government forms", "/compress-pdf-for-school-applications": "School applications",
};
function FooterCol({ title, children }: { title: string; children: ReactNode }) {
  return <nav aria-label={title}><h2 className="text-sm font-semibold text-foreground">{title}</h2><ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">{children}</ul></nav>;
}
function FooterLink({ children }: { children: ReactNode }) { return <li>{children}</li>; }

export function Footer() {
  return (
    <footer className="mt-32 border-t bg-card">
      <div className="mx-auto max-w-6xl px-5 pt-14 pb-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="max-w-xs">
            <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground"><Logo className="h-7 w-7" /> DocFixy</Link>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">Compress PDFs for upload limits. Files are processed on your device and never uploaded.</p>
          </div>
          <FooterCol title="Compress to a size">
            {SIZE_PAGES.map((s) => <FooterLink key={s.path}><Link to={s.path} className="hover:text-foreground">PDF to {s.label}</Link></FooterLink>)}
          </FooterCol>
          <FooterCol title="Uses">
            {USE_PAGES.map((u) => <FooterLink key={u.path}><Link to={u.path} className="hover:text-foreground">{FOOTER_USE_LABELS[u.path]}</Link></FooterLink>)}
          </FooterCol>
          <FooterCol title="Company">
            <FooterLink><Link to="/pdf-upload-limits" className="hover:text-foreground">Portal upload limits</Link></FooterLink>
            <FooterLink><Link to="/privacy" className="hover:text-foreground">Privacy Policy</Link></FooterLink>
            <FooterLink><Link to="/terms" className="hover:text-foreground">Terms</Link></FooterLink>
            <FooterLink><a href="mailto:support@docfixy.com" className="hover:text-foreground">support@docfixy.com</a></FooterLink>
          </FooterCol>
        </div>
        <div className="mt-12 border-t pt-6 text-sm text-muted-foreground">© {new Date().getFullYear()} DocFixy. All rights reserved.</div>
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

export const SITE_URL = "https://docfixy.com";

/** Full head for a public page: meta + self-referencing canonical/og:url + JSON-LD. */
export const seoHead = (path: string, title: string, description: string, jsonLd: object[] = []) => {
  const url = SITE_URL + path;
  const crumbs = path === "/" ? [] : [{
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL + "/" },
      { "@type": "ListItem", position: 2, name: title.split(" — ")[0], item: url },
    ],
  }];
  return {
    meta: [...meta(title, description), { property: "og:url", content: url }],
    links: [{ rel: "canonical", href: url }],
    scripts: [...jsonLd, ...crumbs].map((d) => ({ type: "application/ld+json", children: JSON.stringify(d) })),
  };
};
