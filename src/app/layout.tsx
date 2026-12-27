import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "@/styles/theme.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://claude-code-feature.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Claude Code Feature Enhancer",
    template: "%s | Claude Code Feature Enhancer",
  },
  description:
    "Scope missing features for open-source repositories, analyze manifests, synthesize typed implementation files with unified git diffs, and export runnable Claude Code execution plans.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Claude Code Feature Enhancer",
    title: "Claude Code Feature Enhancer",
    description:
      "Generate scoped feature code, unified git patches, and executable Claude Code plans for open-source apps.",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Claude Code Feature Enhancer workbench preview",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Claude Code Feature Enhancer",
    description:
      "Generate scoped feature code, unified git patches, and executable Claude Code plans for open-source apps.",
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F8F9FA",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plusJakartaSans.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-[100svh] bg-canvas text-ink antialiased">{children}</body>
    </html>
  );
}
