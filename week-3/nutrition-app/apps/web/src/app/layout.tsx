import type { Metadata, Viewport } from "next";
import { Montserrat, Open_Sans } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import { ThemeProvider, ThemeScript } from "@/components/ThemeProvider";

/** Clouducate body typeface — Open Sans. */
const body = Open_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

/** Clouducate display/heading typeface — Montserrat (bold for impact). */
const display = Montserrat({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "NutriTrack — Calorie & Macro Tracker",
  description:
    "Track daily calories and macros, plan your week, and build smart grocery lists.",
  applicationName: "NutriTrack",
};

export const viewport: Viewport = {
  themeColor: "#f4f2ec",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Per-request CSP nonce forwarded by middleware.ts; stamped onto the inline
  // theme script so the strict Content-Security-Policy allows it to run.
  const nonce = headers().get("x-nonce") ?? undefined;
  return (
    <html
      lang="en"
      className={`${body.variable} ${display.variable} light`}
      suppressHydrationWarning
    >
      <head>
        <ThemeScript nonce={nonce} />
      </head>
      <body className="min-h-screen font-sans">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
