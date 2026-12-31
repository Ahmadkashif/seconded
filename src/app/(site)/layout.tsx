import Link from "next/link";
import type { ReactNode } from "react";
import { Menu } from "@/client/menu";
import { pageUser } from "@/server/page";
import { Logo } from "@/ui/logo";
import "./site.css";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const who = await pageUser();
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="top">
        <Link href="/" aria-label="Seconded home"><Logo /></Link>
        <Menu><nav aria-label="Main"><Link href="/how-it-works">How it works</Link><Link href="/method">How well it hears</Link><Link href="/pricing">Pricing</Link><Link href="/help">Help</Link></nav>
          <p className="top-end">{who ? <Link href="/app" className="button">Open my meetings</Link> : <><Link href="/sign-in">Sign in</Link><Link href="/sign-up" className="button">Create account</Link></>}</p></Menu>
      </header>
      <main id="main">{children}</main>
      <footer className="foot"><div><Logo /><p>Seconded is not run by any government. What it lists is not the official minutes. A person at the newsroom checks every vote.</p></div><nav aria-label="More"><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav></footer>
    </>
  );
}
