import type { Metadata } from "next";
import LandingPageClient from "./landing-client";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://devnote.byzo.cc";

export const metadata: Metadata = {
  title: "devnote — Developer Notepad for Clients, Projects & Cloud Accounts",
  description:
    "Open-source, self-hosted developer notepad by Adnan Samir & Byzo. Track clients, projects, cloud services (Supabase, Vercel, Cloudflare, AWS, Stripe), owner accounts, renewals, and connect Cursor or Claude Code via MCP.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${SITE_URL}/`,
    siteName: "devnote",
    title: "devnote — Developer Notepad for Clients, Projects & Cloud Accounts",
    description:
      "Track every client's stack, cloud accounts, and renewals in one fast, self-hosted developer workstation with built-in MCP support.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "devnote — Developer notepad for tracking clients, projects, and cloud services",
      },
    ],
  },
};

const homeFaqAndHowToJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "What is devnote?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "devnote is an open-source, self-hosted developer notepad built to organize clients, projects, cloud services, owner accounts, and renewals in one calm workspace.",
          },
        },
        {
          "@type": "Question",
          name: "How does it track which account owns each service?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Each service card records the provider, owner email, dashboard URL, plan tier, and notes — with reverse lookup by email in the Accounts view and Cmd+K palette.",
          },
        },
        {
          "@type": "Question",
          name: "Can I connect Cursor, Claude Code, or Antigravity?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. Generate a revocable personal API key in Settings to connect via Streamable HTTP (/api/mcp) or Stdio MCP so your AI coding agent can read and sync stacks.",
          },
        },
        {
          "@type": "Question",
          name: "Can I self-host devnote on the free tier?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. devnote is MIT-licensed and deploys to a single Cloudflare Worker with Cloudflare D1 SQLite, running comfortably on the Cloudflare free tier.",
          },
        },
        {
          "@type": "Question",
          name: "Does devnote send domain and service renewal reminders?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. Add a YYYY-MM-DD renewal date to any service card and Cloudflare Workers Cron sends consolidated email reminders 7 days before expiry.",
          },
        },
        {
          "@type": "Question",
          name: "Should I store raw passwords or secret API keys in devnote?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "No. devnote is an infrastructure ledger for mapping accounts, tiers, regions, project IDs, and owner emails—store raw secrets in a dedicated secrets vault.",
          },
        },
      ],
    },
    {
      "@type": "HowTo",
      name: "How to organize client infrastructure and cloud accounts in devnote",
      step: [
        {
          "@type": "HowToStep",
          position: 1,
          name: "Create a Client and Project",
          text: "Add each client or organization in the 2-pane sidebar tree and group active repositories and live URLs under project cards.",
        },
        {
          "@type": "HowToStep",
          position: 2,
          name: "Attach Service Cards with Owner Emails",
          text: "Record Supabase, Vercel, Cloudflare, Stripe, or domain registrars with owner email, plan tier, dashboard link, and renewal date.",
        },
        {
          "@type": "HowToStep",
          position: 3,
          name: "Query via Cmd+K, Accounts View, or IDE MCP",
          text: "Search across clients, projects, or reverse-lookup every project tied to an email via Cmd+K or your Cursor/Claude Code MCP server.",
        },
      ],
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(homeFaqAndHowToJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <LandingPageClient />
    </>
  );
}
