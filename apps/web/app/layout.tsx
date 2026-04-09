import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";

import { SidebarLayout } from "@/components/sidebar/SidebarLayout";
import { Toaster } from "@/components/ui/sonner";
import { WebVitals } from "@/lib/logger/client";
import { ReactQueryProvider } from "@/lib/providers/ReactQueryProvider";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SEO Machine",
  description: "AI-powered content studio",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <WebVitals />
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ReactQueryProvider>
          <SidebarLayout>{children}</SidebarLayout>
        </ReactQueryProvider>
        <Toaster />
      </body>
    </html>
  );
}
