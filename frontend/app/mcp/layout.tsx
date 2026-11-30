import type { Metadata } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://devnote.byzo.cc";

export const metadata: Metadata = {
  title: "MCP Server Docs — Connect Cursor, Claude Code & Antigravity",
  description:
    "Connect devnote's hosted Model Context Protocol (MCP) server to Cursor, Claude Code, Antigravity, or VS Code. Query clients, projects, owner accounts, and sync stacks with revocable personal API keys.",
  keywords: [
    "devnote mcp",
    "model context protocol server",
    "cursor mcp server",
    "claude code mcp",
    "antigravity mcp",
    "cloudflare workers mcp",
    "developer infrastructure mcp",
    "Adnan Samir",
  ],
  alternates: {
    canonical: "/mcp/",
  },
  openGraph: {
    type: "article",
    url: `${SITE_URL}/mcp/`,
    title: "devnote MCP Server Docs — Cursor, Claude Code & Antigravity",
    description:
      "Connect your IDE AI agent directly to devnote via Streamable HTTP or Stdio MCP using revocable personal API keys.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "devnote MCP Server documentation for Cursor, Claude Code, and Antigravity",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "devnote MCP Server Docs — Cursor, Claude Code & Antigravity",
    description:
      "Connect your IDE AI agent directly to devnote via Streamable HTTP or Stdio MCP using revocable personal API keys.",
    images: ["/og-image.png"],
  },
};

const mcpJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "TechArticle",
      headline: "devnote MCP Server Documentation — Connect Cursor, Claude Code & Antigravity",
      description:
        "Guide to connecting devnote's Model Context Protocol (MCP) server over Streamable HTTP or Stdio to read and update clients, projects, and cloud services from your IDE.",
      url: `${SITE_URL}/mcp/`,
      image: `${SITE_URL}/og-image.png`,
      author: {
        "@type": "Person",
        "@id": "https://samir.byzo.cc/#person",
        name: "Adnan Samir",
        url: "https://samir.byzo.cc",
      },
      publisher: {
        "@type": "Organization",
        "@id": "https://byzo.cc/#organization",
        name: "Byzo",
        url: "https://byzo.cc",
      },
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": `${SITE_URL}/mcp/`,
      },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "devnote",
          item: `${SITE_URL}/`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "MCP Docs",
          item: `${SITE_URL}/mcp/`,
        },
      ],
    },
  ],
};

export default function McpLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(mcpJsonLd) }}
      />
      {children}
    </>
  );
}
