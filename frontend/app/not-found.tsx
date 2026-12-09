import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandWordmark } from "@/components/brand-wordmark";

export const metadata: Metadata = {
  title: "Page Not Found",
  robots: {
    index: false,
    follow: false,
  },
};

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans flex flex-col items-center justify-center px-4 text-center">
      <Link href="/" className="mb-8 inline-flex items-center gap-2">
        <Image src="/logo.png" alt="devnote logo" width={24} height={24} className="h-6 w-6 object-contain" />
        <BrandWordmark className="text-[18px]" />
      </Link>
      <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
        Page not found
      </h1>
      <p className="mt-3 max-w-md text-sm text-muted-foreground">
        The page you requested does not exist. Explore devnote, our MCP documentation, or our Cloudflare Workers self-hosting guide.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link href="/">
          <Button size="sm" className="gap-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Button>
        </Link>
        <Link href="/mcp/">
          <Button variant="outline" size="sm" className="text-xs">
            MCP Docs
          </Button>
        </Link>
        <Link href="/self-host/">
          <Button variant="outline" size="sm" className="text-xs">
            Self-Host Guide
          </Button>
        </Link>
      </div>
    </div>
  );
}
