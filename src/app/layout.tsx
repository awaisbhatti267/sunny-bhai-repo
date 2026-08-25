import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "EmpHCM — Smart Workforce and Project Management",
  description: "All-in-one workforce management platform for modern companies",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} light`} data-scroll-behavior="smooth" style={{ colorScheme: "light" }}>
      <body suppressHydrationWarning className={`${inter.className} bg-slate-50 text-slate-900 antialiased`}>{children}</body>
    </html>
  );
}
