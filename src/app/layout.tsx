import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "UstaadVoice — Hands-Free Job Card & Parts Estimator",
  description:
    "Voice-first job-card, garage memory, and parts estimator for Indian roadside two-wheeler and auto mechanics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-neutral-950 text-white">
        {children}
      </body>
    </html>
  );
}
