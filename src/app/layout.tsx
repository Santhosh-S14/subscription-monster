import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  const metadataBase = host ? new URL(`${protocol}://${host}`) : undefined;

  return {
    metadataBase,
    title: {
      default: "Subscription Monster",
      template: "%s · Subscription Monster",
    },
    description: "A calm, clear view of every recurring charge.",
    openGraph: {
      title: "Subscription Monster",
      description: "Recurring charges, finally tamed.",
      type: "website",
      images: [{ url: "/og-card.png", width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Subscription Monster",
      description: "Recurring charges, finally tamed.",
      images: ["/og-card.png"],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body>{children}</body>
    </html>
  );
}
