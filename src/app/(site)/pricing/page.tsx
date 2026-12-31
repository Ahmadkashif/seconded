import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Do } from "@/client/account-forms";
import { Load } from "@/client/load";
export const metadata: Metadata = { title: "Pricing", description: `$${product.plans[0].monthly} a month for ${product.plans[0].limits.bodies} councils and boards, $${product.plans[1].monthly} for ${product.plans[1].limits.bodies}. ${product.trialDays}-day free trial, no card.`, alternates: { canonical: "/pricing" } };
export default function Page() {
  const [a, b] = product.plans, t = product.trial;
  return (
    <div className="pricing"><header><h1>Priced for the whole newsroom</h1><p className="lead">One price a month. Everyone on the desk can use it, and every plan does the same things.</p></header>
      <div className="plans">{[a, b, t].map((p) => <section key={p.id} data-id={p.id}><h2>{p.name}</h2><p className="amount">{p.monthly ? <><b>${p.monthly}</b> a month</> : <><b>$0</b> for {product.trialDays} days</>}</p><ul><li>{p.limits.bodies} councils and boards</li><li>{p.limits.hours} hours of recordings a month</li><li>{p.limits.members} people</li><li>{p.limits.storageMb / 1000} GB of files</li></ul></section>)}</div>
      <div className="row act"><Do path="/api/sample" then="/app">Try it with sample data</Do><Link className="button light" href="/sign-up">Create account</Link></div>
      <p>The trial needs no card.</p>
      <Load plans={product.plans} />
      <section className="qa"><div><h2>What happens when the trial ends?</h2><p>You can still open and download everything. You choose a plan to add meetings or make changes.</p></div><div><h2>What if we use up our hours?</h2><p>You can still add captions and transcripts, which don’t count. The hours start again on the first of the month.</p></div><div><h2>More councils, or a nonprofit newsroom?</h2><p><Link href="/contact">Write to us</Link> with how many you cover and how you pay.</p></div></section></div>
  );
}
