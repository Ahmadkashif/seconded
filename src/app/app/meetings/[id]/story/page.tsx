import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { readItem } from "@/ui/item";
import { StoryDesk } from "@/client/story-desk";
import type { Part } from "@/engine/story";
import { type Body, bodyMembers, issuedOf, itemsOf, type Meeting, quoteText, read, storyOf, troubles, wordsOf } from "@/product/meetings";
import { issuedText, storyText } from "@/product/out";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";
import { sayDay } from "@/ui/words";
export const metadata: Metadata = { title: "Story" };

export default async function Page({ params }: PageProps<"/app/meetings/[id]/story">) {
  const ws = await pageWorkspace(), { id } = await params, m = ws.data.find<Meeting>("meeting", id), w = m && wordsOf(ws.data, id); if (!m || !w) notFound(); const s = storyOf(ws.data, id), issued = issuedOf(ws.data, id), items = itemsOf(ws.data, id).map((i) => readItem({ ...i })), n = items.filter((i) => i.state === "checked").length, left = items.filter((i) => i.state === "found").length;
  return (
    <><div className="head"><div><p className="crumb"><Link href="/app">Meetings</Link> / <Link href={`/app/meetings/${id}`}>{m.title}</Link></p><h1>Story</h1></div></div>
      {s ? <><p className="lead">Written from what you checked. Change any word. Seconded points out names and figures that no checked item holds.</p><StoryDesk meeting={{ id, seconds: m.seconds, audio: !!m.audio_id }} story={{ headline: s.headline, state: s.state, ready_by: s.ready_by, ready_at: s.ready_at, parts: read<Part[]>(s.parts).map((p) => (p.quote ? { ...p, words: quoteText(ws.data, id, p.quote) } : p)) }} troubles={s.state === "ready" ? [] : troubles(ws.data, m, s)} items={items} lines={w.lines} members={bodyMembers(ws.data.get<Body>("body", m.body_id)).map((x) => x.name)} plain={storyText(ws.data, m)} />
        {issued.length > 0 && <section className="about"><h2>Versions marked ready</h2><p>Each one is kept word for word, whatever you change above.</p>{issued.map((v, n) => <details key={v.id}><summary>{sayDay(dayOf(ws, v.ready_at))}, by {v.ready_by}{n === 0 && ", the latest"}</summary><p data-part="field"><textarea readOnly rows={12} aria-label={`The story as ${v.ready_by} marked it ready, version ${issued.length - n}`} value={issuedText(ws.data, m, v)} /></p></details>)}</section>}</>
        : <div className="empty"><h2>{n ? `${n} checked item${n > 1 ? "s" : ""} to write from` : "Nothing is checked yet"}</h2><p>{n ? `The draft uses only what you checked.${left ? ` ${left} more ${left > 1 ? "are" : "is"} waiting, and will be left out.` : ""}` : "Go back and check at least one item. The story uses only those."}</p>{n ? <Do path={`/api/meetings/${id}/story`}>Write the draft</Do> : <Link className="button" href={`/app/meetings/${id}`}>Back to the items</Link>}</div>}</>
  );
}
