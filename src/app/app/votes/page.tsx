import type { Metadata } from "next";
import Link from "next/link";
import type { Vote } from "@/engine/find";
import { tallyOf } from "@/engine/story";
import { type Body, bodyMembers, read } from "@/product/meetings";
import { voteRows } from "@/product/out";
import { pageWorkspace } from "@/server/page";
import { Strokes } from "@/ui/strokes";
import { clock, results, sayDay } from "@/ui/words";
export const metadata: Metadata = { title: "Votes" };

export default async function Page({ searchParams }: PageProps<"/app/votes">) {
  const ws = await pageWorkspace(), p = await searchParams, g = (k: string) => (typeof p[k] === "string" ? p[k].slice(0, 120) : ""), f = { body: g("body"), who: g("who"), q: g("q") }, bodies = ws.data.list<Body>("body", { order: "name" }), rows = voteRows(ws.id, { ...f, limit: 500 }), people = [...new Set(bodies.filter((b) => !f.body || b.id === f.body).flatMap((b) => bodyMembers(b).map((m) => m.name)))].sort(), qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  return (
    <><h1>Votes</h1><p className="lead">Every vote you have checked, from every meeting.</p>
      <form className="filters" action="/app/votes"><p data-part="field"><label htmlFor="body">Council or board</label><select id="body" name="body" defaultValue={f.body}><option value="">All</option>{bodies.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></p><p data-part="field"><label htmlFor="who">Member</label><select id="who" name="who" defaultValue={f.who}><option value="">Anyone</option>{people.map((n) => <option key={n}>{n}</option>)}</select></p><p data-part="field"><label htmlFor="q">Words in the motion</label><input id="q" name="q" type="search" defaultValue={f.q} /></p><button type="submit">Show</button></form>
      {rows.length ? <><p><a className="button light" href={`/api/votes${qs && `?${qs}`}`} download>Download {rows.length} as a spreadsheet</a></p>
        <ul className="votes">{rows.map((r) => { const v = read<Vote[]>(r.votes), mine = f.who && v.find((x) => x.name === f.who), role = f.who && (r.mover === f.who ? "Moved it" : r.seconder === f.who ? "Seconded it" : ""); return <li key={r.id} data-outcome={r.outcome}><p className="when">{sayDay(r.held_on)}, {r.body}</p><h2>{r.title}</h2><p><span className="result">{results[r.outcome]} {tallyOf(r)} <Strokes yes={r.yes} no={r.no} abstain={r.abstain} /></span> {f.who ? <b>{f.who}: {[role, mine && `voted ${mine.vote === "abstain" ? "to abstain" : mine.vote}`].filter(Boolean).join(", ") || "vote not known"}</b> : r.mover && `Moved by ${r.mover}${r.seconder ? `, seconded by ${r.seconder}` : ""}`} <Link href={`/app/meetings/${r.meeting_id}`}>Open the meeting at {clock(r.at)}</Link></p></li>; })}</ul></>
        : <p className="empty">{qs ? "No checked vote fits. Try fewer filters." : "No checked votes yet. Open a meeting and check its votes. They then show up here."}</p>}</>
  );
}
