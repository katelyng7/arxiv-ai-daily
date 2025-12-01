import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "arXiv AI Daily",
  description: "Daily overview of arXiv cs.AI papers with AI-generated summaries",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, -apple-system, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}

