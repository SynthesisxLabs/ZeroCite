import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CiteDiff — Open-Source GEO Citation Debugger",
  description:
    "Diagnose why #1 Google organic pages lose AI citations in Google AI Overviews, Google AI Mode, and ChatGPT — and generate structural Markdown + JSON-LD fixes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
