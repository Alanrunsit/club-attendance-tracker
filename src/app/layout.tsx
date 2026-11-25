import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Club Check-In",
  description: "Attendance for school clubs: scan an ID at the door, export the list.",
};

// Almost every page reads the officer's session, which is request-time data.
// With Cache Components that read has to sit inside a Suspense boundary.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Suspense fallback={<div className="p-8 text-zinc-500">Loading…</div>}>{children}</Suspense>
      </body>
    </html>
  );
}
