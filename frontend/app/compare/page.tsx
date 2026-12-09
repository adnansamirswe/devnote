import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandWordmark } from "@/components/brand-wordmark";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://devnote.byzo.cc";

export const metadata: Metadata = {
  title: "devnote vs Notion, Spreadsheets, Infisical & Wallos",
  description:
    "Compare devnote against Notion, Google Sheets, Infisical, and Wallos for tracking client projects, cloud service ownership, renewals, and IDE MCP integration.",
  keywords: [
    "notion alternative for developers",
    "track client cloud accounts",
    "infisical vs devnote",
    "wallos alternative for agencies",
    "developer infrastructure ledger",
    "cloud service ownership tracker",
  ],
  alternates: {
    canonical: "/compare/",
  },
  openGraph: {
    type: "article",
    url: `${SITE_URL}/compare/`,
    title: "devnote vs Notion, Spreadsheets, Infisical & Wallos",
    description:
      "Why engineers and freelance agencies track Clients → Projects → Services in devnote instead of scattered docs or spreadsheets.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "devnote comparison" }],
  },
};

const MATRIX = [
  {
    capability: "Clients → Projects → Services hierarchy",
    devnote: true,
    notion: "Manual templates",
    sheets: "Flat rows",
    infisical: "Secrets folders",
  },
  {
    capability: "Reverse lookup by owner email (which Gmail owns what)",
    devnote: "Built-in Accounts view",
    notion: false,
    sheets: "Manual filtering",
    infisical: false,
  },
  {
    capability: "Auto-matched monochrome brand badges (40+ cloud providers)",
    devnote: true,
    notion: false,
    sheets: false,
    infisical: false,
  },
  {
    capability: "One-click smart copy chips for emails, IDs & URLs",
    devnote: true,
    notion: false,
    sheets: false,
    infisical: "Secrets only",
  },
  {
    capability: "Hosted IDE MCP Server (Cursor, Claude Code, Antigravity)",
    devnote: "14 tools + HTTP & Stdio",
    notion: "Separate setup",
    sheets: false,
    infisical: "Secret injection",
  },
  {
    capability: "Domain & service renewal email alerts",
    devnote: "Automated 7-day cron",
    notion: false,
    sheets: "Manual scripts",
    infisical: false,
  },
  {
    capability: "Free-tier single Cloudflare Worker + D1 self-hosting",
    devnote: true,
    notion: false,
    sheets: false,
    infisical: "Docker / Postgres / Redis",
  },
];

const FAQS = [
  {
    q: "How is devnote different from Infisical or HashiCorp Vault?",
    a: "Infisical and Vault store sensitive runtime secrets and .env variables. devnote complements them as a calm ownership ledger—tracking which client email, billing tier, region, dashboard URL, and renewal date belongs to each Supabase, Vercel, Cloudflare, or Stripe resource without exposing raw passwords.",
  },
  {
    q: "Why use devnote instead of a Notion database or spreadsheet?",
    a: "Notion databases feel slow for quick lookups and don't automatically tokenize emails/IDs into copy pills, match 40+ cloud icons, group projects by owner email, or expose a native 14-tool MCP endpoint directly to Cursor and Claude Code.",
  },
];

const compareJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      name: "devnote vs Notion, Spreadsheets, Infisical & Wallos",
      url: `${SITE_URL}/compare/`,
      description:
        "Comparison of devnote against Notion, spreadsheets, Infisical, and Wallos for tracking client cloud accounts and infrastructure ownership.",
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQS.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "devnote", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Compare", item: `${SITE_URL}/compare/` },
      ],
    },
  ],
};

function Cell({ value }: { value: string | boolean }) {
  if (typeof value === "boolean") {
    return value ? (
      <Check className="h-4 w-4 text-primary mx-auto" />
    ) : (
      <X className="h-4 w-4 text-muted-foreground/50 mx-auto" />
    );
  }
  return <span>{value}</span>;
}

export default function ComparePage() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(compareJsonLd).replace(/</g, "\\u003c") }}
      />

      <header className="sticky top-0 z-40 border-b border-sidebar-border bg-sidebar/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2 transition-opacity hover:opacity-90">
              <Image src="/logo.png" alt="devnote logo" width={22} height={22} className="h-5.5 w-5.5 object-contain" />
              <BrandWordmark className="text-[17px]" />
            </Link>
            <span className="text-muted-foreground">/</span>
            <span className="text-[13px] font-medium text-foreground">Compare</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/mcp/" className="text-xs text-muted-foreground hover:text-foreground hidden sm:inline">
              MCP Docs
            </Link>
            <Link href="/self-host/" className="text-xs text-muted-foreground hover:text-foreground hidden sm:inline">
              Self-Host
            </Link>
            <Link href="/app/">
              <Button size="sm" className="h-8 px-3 text-xs font-medium gap-1.5">
                <span>Launch App</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 space-y-12">
        <section className="pb-8 border-b border-border space-y-4">
          <Link href="/" className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to devnote
          </Link>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            devnote vs. Notion, Spreadsheets &amp; Secrets Vaults
          </h1>
          <p className="max-w-2xl text-[15px] text-muted-foreground leading-relaxed">
            Built specifically for solo engineers and freelance studios who want instant answers to &ldquo;Which Gmail owns this Supabase cluster?&rdquo;—right in the browser or directly inside Cursor and Claude Code via MCP.
          </p>
        </section>

        <section className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-[12px] text-muted-foreground">
                  <th className="py-3 px-4 font-semibold">Capability</th>
                  <th className="py-3 px-4 text-center font-semibold text-primary">devnote</th>
                  <th className="py-3 px-4 text-center font-medium">Notion</th>
                  <th className="py-3 px-4 text-center font-medium">Spreadsheets</th>
                  <th className="py-3 px-4 text-center font-medium">Infisical / Vault</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {MATRIX.map((row) => (
                  <tr key={row.capability} className="hover:bg-secondary/20">
                    <td className="py-3.5 px-4 font-medium text-foreground">{row.capability}</td>
                    <td className="py-3.5 px-4 text-center font-medium text-primary">
                      <Cell value={row.devnote} />
                    </td>
                    <td className="py-3.5 px-4 text-center text-muted-foreground">
                      <Cell value={row.notion} />
                    </td>
                    <td className="py-3.5 px-4 text-center text-muted-foreground">
                      <Cell value={row.sheets} />
                    </td>
                    <td className="py-3.5 px-4 text-center text-muted-foreground">
                      <Cell value={row.infisical} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-foreground">Frequently Asked Questions</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {FAQS.map((faq) => (
              <div key={faq.q} className="rounded-xl border border-border bg-card p-5 space-y-2">
                <h3 className="text-sm font-semibold text-foreground">{faq.q}</h3>
                <p className="text-[13px] text-muted-foreground leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6 px-4 sm:px-6 text-center text-xs text-muted-foreground space-y-2">
        <div className="flex items-center justify-center gap-4 font-mono text-[11px]">
          <Link href="/" className="hover:text-foreground">Home</Link>
          <span>·</span>
          <Link href="/mcp/" className="hover:text-foreground">MCP Docs</Link>
          <span>·</span>
          <Link href="/self-host/" className="hover:text-foreground">Self-Host Guide</Link>
        </div>
        <p className="font-mono">MIT Licensed · Built by Adnan Samir &amp; Byzo</p>
      </footer>
    </div>
  );
}
