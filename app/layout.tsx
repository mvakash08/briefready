import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Source_Sans_3 } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const body = Source_Sans_3({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: { default: "BriefReady: check a client request before you quote", template: "%s | BriefReady" },
  description: "Paste a client request. See what is confirmed, unclear or missing, with the client's own words beside each point.",
};
export const viewport: Viewport = { themeColor: "#0f3a40", colorScheme: "light" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="top">
          <Link href="/" className="logo">BriefReady</Link>
          <nav aria-label="Main">
            <Link href="/review">Review a request</Link>
            <Link href="/accuracy">Accuracy</Link>
          </nav>
        </header>
        {children}
        <footer className="foot">
          <p>BriefReady, by Team HOPE. A review is a draft for you to check, not a contract.</p>
          <nav aria-label="Footer"><Link href="/accuracy">How accurate is it?</Link><Link href="/#privacy">Where your text goes</Link></nav>
        </footer>
      </body>
    </html>
  );
}
