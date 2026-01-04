import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StrangeDB - Distributed Key-Value Store",
  description: "A distributed, highly available key-value store with consistent hashing and quorum-based replication",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
