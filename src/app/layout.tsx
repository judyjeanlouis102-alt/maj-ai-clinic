import type { Metadata } from "next";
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
  title: "MAJClinic | Clinical Operations",
  description: "Clinic workflow and insurance readiness pilot. No live patient transactions." ,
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
        {process.env.NEXT_PUBLIC_MAJ_SYNTHETIC_ONLY === "1" && (
          <div role="status" style={{ background: "#15304d", color: "#fff", textAlign: "center", padding: "10px 16px", fontSize: 14, fontWeight: 600 }}>
            MAJClinic isolated rehearsal — synthetic data only. Never enter real patient or insurance information.
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
