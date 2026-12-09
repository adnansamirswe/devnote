import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, CheckCircle2, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandWordmark } from "@/components/brand-wordmark";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://devnote.byzo.cc";

export const metadata: Metadata = {
  title: "Self-Host Guide — Deploy devnote on Cloudflare Workers & D1",
  description:
    "Step-by-step guide to self-hosting devnote on the Cloudflare Workers + D1 SQLite free tier. Deploy static Next.js frontend, Hono API, Workers AI assistant, and MCP endpoint in 5 minutes.",
  keywords: [
    "self-hosted developer notepad",
    "cloudflare workers d1 template",
    "self host devnote",
    "cloudflare d1 hono nextjs",
    "free tier self hosted developer tools",
    "open source client infrastructure tracker",
  ],
  alternates: {
    canonical: "/self-host/",
  },
  openGraph: {
    type: "article",
    url: `${SITE_URL}/self-host/`,
    title: "Self-Host devnote on Cloudflare Workers & D1 Free Tier",
    description:
      "Deploy a complete Next.js + Hono + D1 SQLite developer workspace with Workers AI and MCP server on one Cloudflare Worker.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Self-host devnote on Cloudflare Workers" }],
  },
};

const selfHostJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "TechArticle",
      headline: "Self-Host devnote on Cloudflare Workers & D1 Free Tier",
      description:
        "Complete deployment guide for running devnote's static Next.js frontend, Hono API, D1 SQLite database, Workers AI, and MCP server on a single Cloudflare Worker.",
      url: `${SITE_URL}/self-host/`,
      author: { "@type": "Person", "@id": "https://samir.byzo.cc/#person", name: "Adnan Samir" },
      publisher: { "@type": "Organization", "@id": "https://byzo.cc/#organization", name: "Byzo" },
    },
    {
      "@type": "HowTo",
      name: "Deploy devnote to Cloudflare Workers",
      step: [
        {
          "@type": "HowToStep",
          position: 1,
          name: "Clone repository and install dependencies",
          text: "Clone adnansamirswe/devnote and install root, frontend, and backend npm dependencies.",
        },
        {
          "@type": "HowToStep",
          position: 2,
          name: "Provision Cloudflare D1 database and apply migrations",
          text: "Create a D1 database with wrangler d1 create devnote-db, copy database_id into backend/wrangler.jsonc, and run remote migrations.",
        },
        {
          "@type": "HowToStep",
          position: 3,
          name: "Set JWT_SECRET and deploy",
          text: "Put a 32+ character JWT_SECRET via wrangler secret put JWT_SECRET and run npm run deploy from the repo root.",
        },
      ],
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "devnote", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Self-Host Guide", item: `${SITE_URL}/self-host/` },
      ],
    },
  ],
};

export default function SelfHostPage() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(selfHostJsonLd).replace(/</g, "\\u003c") }}
      />

      <header className="sticky top-0 z-40 border-b border-sidebar-border bg-sidebar/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2 transition-opacity hover:opacity-90">
              <Image src="/logo.png" alt="devnote logo" width={22} height={22} className="h-5.5 w-5.5 object-contain" />
              <BrandWordmark className="text-[17px]" />
            </Link>
            <span className="text-muted-foreground">/</span>
            <span className="text-[13px] font-medium text-foreground">Self-Host</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/mcp/" className="text-xs text-muted-foreground hover:text-foreground hidden sm:inline">
              MCP Docs
            </Link>
            <Link href="/compare/" className="text-xs text-muted-foreground hover:text-foreground hidden sm:inline">
              Compare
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

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 space-y-10">
        <section className="pb-8 border-b border-border space-y-4">
          <Link href="/" className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to devnote
          </Link>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Self-host devnote on Cloudflare Workers &amp; D1
          </h1>
          <p className="text-[15px] text-muted-foreground leading-relaxed">
            A single Cloudflare Worker serves the static Next.js export (<code className="font-mono text-foreground">frontend/out</code>), the Hono REST API, Cloudflare D1 SQLite storage, Workers AI assistant, cron renewal reminders, and the <code className="font-mono text-foreground">/api/mcp</code> endpoint on the same origin—at zero monthly hosting cost on the Cloudflare free tier.
          </p>
        </section>

        <section className="space-y-6">
          {[
            {
              step: "1",
              title: "Clone and install dependencies",
              body: "Clone the MIT-licensed repository and install packages for the root workspace, Next.js frontend, and Hono Worker backend.",
              code: `git clone https://github.com/adnansamirswe/devnote.git
cd devnote
npm install
npm install --prefix frontend
npm install --prefix backend`,
            },
            {
              step: "2",
              title: "Create your Cloudflare D1 database",
              body: "Authenticate Wrangler, provision the D1 SQLite database, paste the returned database_id into backend/wrangler.jsonc, and apply remote migrations.",
              code: `npx wrangler login
cd backend
npx wrangler d1 create devnote-db
npx wrangler d1 migrations apply devnote-db --remote`,
            },
            {
              step: "3",
              title: "Configure JWT_SECRET and deploy",
              body: "Store a cryptographically random 32+ character signing secret in Cloudflare Workers Secrets, then build the static frontend and deploy.",
              code: `npx wrangler secret put JWT_SECRET
cd ..
NEXT_PUBLIC_SITE_URL=https://devnote.yourdomain.com npm run deploy`,
            },
          ].map((item) => (
            <div key={item.step} className="rounded-xl border border-border bg-card p-6 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-accent font-mono text-xs font-semibold text-accent-foreground">
                  {item.step}
                </span>
                <h2 className="text-base font-semibold text-foreground">{item.title}</h2>
              </div>
              <p className="text-[13px] text-muted-foreground leading-relaxed">{item.body}</p>
              <pre className="rounded-lg border border-border bg-background p-4 font-mono text-xs text-foreground overflow-x-auto leading-relaxed">
                <code>{item.code}</code>
              </pre>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-border bg-notes-surface p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold text-foreground">What runs on the free tier</h2>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px] text-muted-foreground">
            {[
              "Static Next.js App Router bundle via Cloudflare Assets",
              "Drizzle ORM + D1 SQLite relational storage",
              "Daily 08:00 UTC Cron Trigger for renewal reminders",
              "Cloudflare Workers AI chat widget (Cmd+J)",
              "Streamable HTTP MCP server (/api/mcp)",
              "Bcrypt auth, rotating HttpOnly refresh cookies & rate limits",
            ].map((point) => (
              <li key={point} className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-border py-6 px-4 sm:px-6 text-center text-xs text-muted-foreground space-y-2">
        <div className="flex items-center justify-center gap-4 font-mono text-[11px]">
          <Link href="/" className="hover:text-foreground">Home</Link>
          <span>·</span>
          <Link href="/mcp/" className="hover:text-foreground">MCP Docs</Link>
          <span>·</span>
          <Link href="/compare/" className="hover:text-foreground">Compare</Link>
        </div>
        <p className="font-mono">MIT Licensed · Built by Adnan Samir &amp; Byzo</p>
      </footer>
    </div>
  );
}
