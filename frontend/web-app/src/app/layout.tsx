import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JanMitra AI — Web Portal (Phase 1 Skeleton)",
  description: "Multilingual, policy-grounded public grievance redressal web portal.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="peacock">
      <body className="antialiased">{children}</body>
    </html>
  );
}
