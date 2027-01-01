import Link from "next/link";
import type { ReactNode } from "react";
import { Do } from "@/client/account-forms";
import { Menu } from "@/client/menu";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
import { dayOf } from "@/server/zone";
import { Logo } from "@/ui/logo";
import { sayDay } from "@/ui/words";
import "./app.css";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const ws = await pageWorkspace(), { state, trialEndsAt, billing } = standing(ws.id);
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="top">
        <Link href="/app" aria-label="Seconded, your meetings"><Logo /></Link>
        <Menu>
          <nav aria-label="Main"><Link href="/app">Meetings</Link><Link href="/app/votes">Votes</Link><Link href="/app/search">Search</Link><Link href="/app/councils">Councils</Link><Link href="/app/history">History</Link><Link href="/app/settings">Settings</Link>{!ws.sample && <Link href="/app/account">Account</Link>}</nav>
          <div className="top-end"><span>{ws.name}</span>{!ws.sample && <Do path="/api/auth/sign-out" then="/">Sign out</Do>}</div>
        </Menu>
      </header>
      {state === "sample" && <p role="note" className="strip">This is sample data. The town, the people and the voices are made up. It is deleted after 24 hours. <Link href="/sign-up">Create an account for your own meetings</Link></p>}
      {state === "trial" && billing && <p role="note" className="strip">Free trial until {sayDay(dayOf(ws, trialEndsAt))}. <Link href="/app/settings#plan">See plans</Link></p>}
      {state === "ended" && <p role="note" className="strip">Your free trial has ended. You can read and export everything. <Link href="/app/settings#plan">Choose a plan to make changes</Link></p>}
      <main id="main" className="work">{children}</main>
    </>
  );
}
