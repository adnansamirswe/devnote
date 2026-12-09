import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Workstation",
  description: "Sign in to your devnote workstation to manage clients, projects, cloud services, and renewals.",
  alternates: {
    canonical: "/app/",
  },
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return children;
}
