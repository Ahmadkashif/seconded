import type { Metadata } from "next";
import Link from "next/link";
import { kick } from "@/product/listen";
import { type Body, type Meeting, read, type Story } from "@/product/meetings";
import { db } from "@/server/db";
import { pageWorkspace } from "@/server/page";
import { howLong, sayDay } from "@/ui/words";

export const metadata: Metadata = { title: "Meetings" };
type Count = { meeting_id: string; votes: number; found: number; checked: number };

export default async function Page() {
  const ws = await pageWorkspace(), bodies = ws.data.list<Body>("body", { order: "name" }), meetings = ws.data.list<Meeting>("meeting", { order: "held_on", desc: true, limit: 500 }), name = new Map(bodies.map((b) => [b.id, b.name])), stories = new Map(ws.data.list<Story>("story").map((s) => [s.meeting_id, s]));
  const counts = new Map((db().prepare("select meeting_id, sum(kind = 'vote' and state <> 'dropped') votes, sum(state = 'found') found, sum(state = 'checked') checked from item where workspace_id = ? group by meeting_id").all(ws.id) as Count[]).map((c) => [c.meeting_id, c])); if (meetings.some((m) => m.state === "waiting" || m.state === "listening")) kick();
  if (!bodies.length) return (
    <div className="start"><h1>Start with one council</h1><p>Tell us which council, school board or commission you follow, and who votes on it. Then add a recording of its last meeting.</p>
      <ol><li><b>Add the council.</b> Its name and its members, copied from the town’s website.</li><li><b>Add a meeting.</b> A video, a sound file or captions.</li><li><b>Check the votes.</b> Listen to each one, then take the story with you.</li></ol><p><Link className="button" href="/app/councils">Add a council or board</Link></p></div>);
  return (
    <><div className="head"><h1>Meetings</h1><Link className="button" href="/app/add">Add a meeting</Link></div>
      {!meetings.length ? <div className="empty"><h2>No meetings yet</h2><p>Add the recording of a meeting. An hour of talk takes several minutes to write down, and you don’t have to wait on the page.</p></div>
        : <ul className="meetings">{meetings.map((m) => { const c = counts.get(m.id), s = stories.get(m.id), told = read<unknown[]>(m.told).length; return (
          <li key={m.id} data-state={m.state}><p className="when">{sayDay(m.held_on)}</p><h2><Link href={`/app/meetings/${m.id}`}>{m.title}</Link></h2><p className="of">{!m.title.startsWith(name.get(m.body_id) ?? "?") && `${name.get(m.body_id)}, `}{m.seconds > 0 && howLong(m.seconds)}</p>
            <p className="now">{m.state === "ready" ? <>{c?.votes ?? 0} vote{c?.votes === 1 ? "" : "s"} found. {c?.found ? <b>{c.found} to check</b> : s?.state === "ready" ? <b className="ok">Story ready.</b> : s ? <b>Story in draft</b> : c?.checked ? <b>All checked</b> : "Nothing to check"}</> : m.state === "failed" ? <b className="bad">We could not read it</b> : m.state === "listening" ? `Writing it down, ${Math.round(m.progress * 100)}%` : "Waiting for its turn"}{told > 0 && <> <b className="bad">{told} note{told > 1 ? "s" : ""} from readers</b></>}</p></li>); })}</ul>}
    </>
  );
}
