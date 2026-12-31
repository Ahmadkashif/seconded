import type { Metadata } from "next";
import { Told } from "@/client/told";
import { atMoment } from "@/engine/transcript";
import type { Meeting } from "@/product/meetings";
import { publicRecord } from "@/product/out";
import { pageShare } from "@/server/page";
import { scoped } from "@/server/scoped";
import { Logo } from "@/ui/logo";
import { Strokes } from "@/ui/strokes";
import { listing, results, sayDay } from "@/ui/words";
import "../../app/app.css";
export const metadata: Metadata = { title: "Vote record", robots: "noindex" };

/** The public vote record of one meeting. */
export default async function Page({ params }: PageProps<"/s/[token]">) {
  const { token } = await params, { row, workspaceId, workspaceName } = await pageShare<Meeting>("meeting", token), r = publicRecord(scoped(workspaceId), row);
  return (
    <main className="record" id="main"><p className="by">Vote record by {workspaceName}</p><h1>{r.body}</h1><p className="lead">{r.title !== `${r.body} meeting` && `${r.title}, `}{sayDay(r.held_on)}. A person at {workspaceName} listened to each vote below. {r.link && <a href={r.link} rel="noreferrer">Recording of the whole meeting</a>}</p>
      {r.corrections.length > 0 && <section className="notice"><h2>Corrections</h2><ul>{r.corrections.map((c, n) => <li key={n}><b>{sayDay(c.on)}.</b> {c.notice} <small>Before: {c.was}. Now: {c.is_now}.</small></li>)}</ul></section>}
      {r.votes.length ? <ol className="votes">{r.votes.map((v) => { const at = r.link ? atMoment(r.link, v.at) : "", of = (k: string) => v.votes.filter((x) => x.vote === k).map((x) => x.name); return (
        <li key={v.id} data-outcome={v.outcome}><h2>{v.title}</h2><p><span className="result">{results[v.outcome]} {v.tally} <Strokes yes={v.yes} no={v.no} abstain={v.abstain} /></span> {v.mover && `Moved by ${v.mover}${v.seconder ? `, seconded by ${v.seconder}` : ""}.`} {v.method === "voice" && !v.tally && "A voice vote. No count was read aloud."}</p>
          {v.votes.length > 0 && <p>{of("yes").length > 0 && `Yes: ${listing(of("yes"))}. `}{of("no").length > 0 && `No: ${listing(of("no"))}. `}{of("abstain").length > 0 && `Abstained: ${listing(of("abstain"))}. `}{v.yes !== null && of("yes").length + of("no").length < v.yes + (v.no ?? 0) && "Not every member’s vote is known."}</p>}<p>{at ? <a href={at} rel="noreferrer">Hear it at {v.time}</a> : `At ${v.time} in the recording`}</p></li>); })}</ol> : <p>No votes have been checked yet.</p>}
      <section className="told"><h2>Is something wrong?</h2><p>Tell the newsroom. Don’t send private details.</p><Told token={token} votes={r.votes.map((v) => ({ id: v.id, title: v.title }))} /></section><footer><Logo /><p>Made with Seconded. This is not the official minutes of the meeting.</p></footer></main>
  );
}
