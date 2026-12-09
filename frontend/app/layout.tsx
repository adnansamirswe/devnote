import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://devnote.byzo.cc";
const DEVELOPER_URL = "https://samir.byzo.cc";
const ORG_URL = "https://byzo.cc";
const REPO_URL = "https://github.com/adnansamirswe/devnote";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0d" },
  ],
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "devnote — Developer Notepad for Clients, Projects & Cloud Accounts",
    template: "%s | devnote",
  },
  description:
    "Open-source, self-hosted developer notepad by Adnan Samir & Byzo. Track clients, projects, cloud services (Supabase, Vercel, Cloudflare, AWS, Stripe), owner accounts, domain renewals, and connect Cursor or Claude Code via MCP.",
  applicationName: "devnote",
  category: "technology",
  keywords: [
    "devnote",
    "developer notepad",
    "client project tracker",
    "cloud account tracker",
    "infrastructure notes",
    "developer workstation",
    "supabase account tracker",
    "domain renewal tracker",
    "mcp server developer tools",
    "self-hosted cloudflare workers d1",
    "open source developer tools",
    "cursor mcp server",
    "claude code mcp server",
    "Adnan Samir",
    "Byzo",
  ],
  authors: [
    { name: "Adnan Samir", url: DEVELOPER_URL },
    { name: "Byzo", url: ORG_URL },
  ],
  creator: "Adnan Samir",
  publisher: "Byzo",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/logo.png", type: "image/png" }],
    apple: [{ url: "/logo.png", type: "image/png" }],
    shortcut: "/logo.png",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${SITE_URL}/`,
    siteName: "devnote",
    title: "devnote — Developer Notepad for Clients, Projects & Cloud Accounts",
    description:
      "Track every client's stack, cloud accounts, and renewals in one fast, self-hosted developer workstation with built-in MCP support. Developed by Adnan Samir at Byzo.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "devnote — Developer notepad for tracking clients, projects, and cloud services",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "devnote — Developer Notepad for Clients, Projects & Cloud Accounts",
    description:
      "Never lose track of which account owns what service. Open-source, self-hosted on Cloudflare Workers + D1 with MCP support.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${DEVELOPER_URL}/#person`,
      name: "Adnan Samir",
      url: DEVELOPER_URL,
      jobTitle: "Software Engineer",
      sameAs: [DEVELOPER_URL, "https://github.com/adnansamirswe"],
      worksFor: {
        "@id": `${ORG_URL}/#organization`,
      },
    },
    {
      "@type": "Organization",
      "@id": `${ORG_URL}/#organization`,
      name: "Byzo",
      url: ORG_URL,
      founder: {
        "@id": `${DEVELOPER_URL}/#person`,
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "devnote",
      description:
        "Open-source, self-hosted developer notepad to track clients, projects, cloud services, owner accounts, and renewals.",
      inLanguage: "en-US",
      author: {
        "@id": `${DEVELOPER_URL}/#person`,
      },
      publisher: {
        "@id": `${ORG_URL}/#organization`,
      },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#software`,
      name: "devnote",
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Web",
      url: `${SITE_URL}/`,
      image: `${SITE_URL}/og-image.png`,
      codeRepository: REPO_URL,
      license: "https://opensource.org/licenses/MIT",
      description:
        "Open-source developer notepad to track clients, projects, and cloud services with auto-matched brand badges, reverse account lookup, renewal reminders, and a hosted MCP server.",
      featureList: [
        "Clients, Projects, and Services hierarchy with 600ms autosave",
        "Auto-matched brand badges for Supabase, Vercel, Cloudflare, Stripe, AWS, and more",
        "Reverse lookup by owner email across all projects and providers",
        "Domain and service renewal tracking with daily email reminders",
        "Hosted Model Context Protocol (MCP) server for Cursor, Claude Code, and Antigravity",
        "Self-hosted on Cloudflare Workers and D1 SQLite free tier",
      ],
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      author: {
        "@id": `${DEVELOPER_URL}/#person`,
      },
      creator: {
        "@id": `${DEVELOPER_URL}/#person`,
      },
      publisher: {
        "@id": `${ORG_URL}/#organization`,
      },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="humans" href="/humans.txt" />
      </head>
      <body
        className={`${plusJakartaSans.variable} ${geistMono.variable} font-sans antialiased min-h-screen bg-background text-foreground`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
