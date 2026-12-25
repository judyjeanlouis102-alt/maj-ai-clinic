import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { isIsolatedRehearsal } from "@/lib/release-mode";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MAJClinic | Clinical Operations",
  description: "Clinic workflow and insurance readiness pilot. No live patient transactions.",
  robots: {index:false,follow:false},
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {(
          <div role="status" style={{ background: "#15304d", color: "#fff", textAlign: "center", padding: "10px 16px", fontSize: 14, fontWeight: 600 }}>
            {isIsolatedRehearsal()?"MAJClinic isolated rehearsal":"MAJClinic development demonstration"} — synthetic data only. Never enter real patient or insurance information.
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
