import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { product } from "@config";
import { Do } from "@/client/account-forms";
import { Checked } from "@/client/checked";
import { Live } from "@/client/live";
import { example } from "@/product/example";
import { Bars } from "@/ui/bars";
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Page() {
  const x = example(), facts = x.votes.map(({ id, kind, at, title, mover, seconder, outcome, yes, no, abstain, method, votes, amount }) => ({ id, kind, at, title, mover, seconder, outcome, yes, no, abstain, method, votes, amount })), [a] = product.plans;
  return (
    <>
      <section className="hero"><div><h1>You can’t sit through every council meeting. Start with the votes.</h1><p className="lead">Give Seconded the recording. It writes down what was said and lists each motion it hears: what it was for, how it ended, and the second to listen to. You check it. Then you have a story.</p><div className="row act"><Do path="/api/sample" then="/app">Try it with sample data</Do><Link className="button light" href="/sign-up">Create account</Link></div><p className="made-up">Press play. The town and its people are made up and the voices are computer voices, but the list comes from the same program you would use. It mishears names. The list of members puts them right.</p></div><Suspense><Live x={x} /></Suspense></section>
      <section className="only"><header><h2>The story holds only what you checked</h2><p>Tick a vote and it goes in. Untick it and it is gone. If you type a name or a figure that no checked vote holds, Seconded points at it before you can mark the story ready.</p></header><Suspense><Checked facts={facts} heldOn="2026-12-29" /></Suspense></section>
      <section className="ear"><div><h2>What a machine can’t hear</h2><p>In many councils the chair says “all in favor” and goes on. Nobody says who moved, and nobody reads out a count.</p></div><dl><div><dt>Nobody named the mover</dt><dd>It says so, plays you the moment, and shows the members’ names as buttons.</dd></div><div><dt>No count was read out</dt><dd>It writes “voice vote”. It never works out a count from the size of the council.</dd></div><div><dt>The room talked over the vote</dt><dd>It marks the result as not clear and tells you what to listen for.</dd></div></dl></section>
      <section className="measured"><div><h2>How much it finds</h2><p>We ran it on meetings it had never heard and compared the list with the official minutes. The other bar is a simple word search for “motion” and “in favor”.</p><p><Link href="/method">How we measured, and where it fails</Link></p></div><Bars /></section>
      <section className="wrong"><h2>And when a vote was printed wrong</h2><div><p>You put the vote right and write what readers should know. The public record then shows both.</p><p>Each meeting can have a page for readers, with the checked votes, a link to each moment in the recording, and a way to tell you that something is off. You decide if it is on.</p></div><blockquote><p><b>Correction.</b> An earlier version of this record had two names the wrong way round. Grace Okafor moved to put off the lunch contract, and Theo Marchetti seconded it.</p><footer>From the sample newsroom</footer></blockquote></section>
      <section className="close"><h2>${a.monthly} a month for {a.limits.bodies} councils and boards</h2><p>{a.limits.hours} hours of recordings each month, for {a.limits.members} people. The first {product.trialDays} days are free and need no card.</p><div className="row"><Link className="button" href="/sign-up">Create account</Link><Link href="/pricing">See both plans</Link></div></section>
    </>
  );
}
