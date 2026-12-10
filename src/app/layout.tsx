import type { Metadata } from "next";
import "./globals.css";
import AuthProvider from "@/components/providers/session-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";

export const metadata: Metadata = {
  title: "Shagun Saral 207 — Society Management Portal",
  description:
    "Complete society management and financial transparency portal for Shagun Saral 207, Gandhinagar, Gujarat. Manage maintenance, expenses, festivals, and more.",
  keywords: [
    "Shagun Saral 207",
    "Gandhinagar",
    "society management",
    "maintenance",
    "financial transparency",
  ],
  authors: [{ name: "Shagun Saral 207 Committee" }],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-surface-50 text-surface-900 antialiased transition-colors duration-200"
      >
        <ThemeProvider>
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
