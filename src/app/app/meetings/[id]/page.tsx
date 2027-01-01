import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do, ShareLink } from "@/client/account-forms";
import { Desk } from "@/client/desk";
import { MeetingForm } from "@/client/meeting-form";
import { Waiting } from "@/client/waiting";
import type { AgendaItem } from "@/engine/agenda";
import { kick } from "@/product/listen";
import { askOwner, canDelete } from "@/product/finished";
import { type Body, bodyMembers, correctionsOf, issuedOf, itemsOf, type Meeting, read, storyOf, wordsOf } from "@/product/meetings";
import { pageWorkspace } from "@/server/page";
import { getShare } from "@/server/share";
import { dayOf } from "@/server/zone";
import { readItem } from "@/ui/item";
import { howLong, sayDay } from "@/ui/words";
export const metadata: Metadata = { title: "Meeting" };

export default async function Page({ params }: PageProps<"/app/meetings/[id]">) {
  const ws = await pageWorkspace(), { id } = await params, m = ws.data.find<Meeting>("meeting", id); if (!m) notFound(); const b = ws.data.get<Body>("body", m.body_id), w = m.state === "ready" ? wordsOf(ws.data, id) : null, items = itemsOf(ws.data, id), told = read<{ at: string; item: string; text: string }[]>(m.told), c = correctionsOf(ws.data, id), issued = issuedOf(ws.data, id).length; if (m.state === "waiting" || m.state === "listening") kick();
  return (
    <><div className="head"><div><p className="crumb"><Link href="/app">Meetings</Link></p><h1>{m.title}</h1><p>{!m.title.startsWith(b.name) && `${b.name}, `}{sayDay(m.held_on)}{m.seconds > 0 && `, ${howLong(m.seconds)}`}. {m.link && <a href={m.link} target="_blank" rel="noreferrer">Recording online</a>}</p></div></div>
      {(m.state === "waiting" || m.state === "listening") && <Waiting id={id} first={{ state: m.state, progress: m.progress, problem: m.problem }} seconds={m.seconds} />}
      {m.state === "failed" && <section className="notice"><h2>We could not read this recording</h2><p role="alert">{m.problem}</p>{m.source === "audio" && <Do path={`/api/meetings/${id}/again`}>Try again</Do>}</section>}
      {told.length > 0 && <section className="notice"><h2>Notes from readers</h2><ul>{told.map((t, n) => <li key={n}>{sayDay(dayOf(ws, t.at))}{items.find((i) => i.id === t.item) && `, about “${items.find((i) => i.id === t.item)!.title}”`}: {t.text}</li>)}</ul></section>}
      {w && <Desk meeting={{ id, seconds: m.seconds, audio: !!m.audio_id, link: m.link }} items={items.map((i) => readItem({ ...i }))} lines={w.lines} members={bodyMembers(b).map((x) => x.name)} published={!!storyOf(ws.data, id)} />}
      <section className="about"><h2>About this meeting</h2>
        {w && <div className="about-part"><h3>Public vote record</h3><p>A page for your readers with the votes you have checked and your corrections. It never shows the draft or anything unchecked, and you can switch it off.</p><ShareLink kind="meeting" id={id} link={getShare(ws, "meeting", id)} /></div>}
        {c.length > 0 && <div className="about-part"><h3>Corrections</h3><ul>{c.map((x) => <li key={x.id}>{sayDay(x.printed_on)}, {x.by_name}: {x.notice} <small>Was: {x.was}. Now: {x.is_now}.</small></li>)}</ul></div>}
        {w && <div className="about-part"><h3>Files</h3><p className="row"><a href={`/api/meetings/${id}/out?as=votes`} download>Votes as a spreadsheet</a><a href={`/api/meetings/${id}/out?as=words`} download>Transcript</a><a href={`/api/meetings/${id}/out?as=vtt`} download>Captions</a></p></div>}
        <details><summary>Change the date, title, link or agenda</summary><MeetingForm id={id} held_on={m.held_on} title={m.title} link={m.link} agenda={read<AgendaItem[]>(m.agenda).map((a) => [a.label && `${a.label}.`, a.title].filter(Boolean).join(" ")).join("\n")} /></details>
        {canDelete(ws, m.finished_at) ? <Do path={`/api/meetings/${id}`} method="DELETE" then="/app" confirm={`Delete this meeting with its ${m.audio_id ? "recording, " : ""}transcript, items and story${issued ? `, and the ${issued > 1 ? `${issued} versions` : "version"} marked ready` : ""}? ${m.finished_at ? "The story may be in print. " : ""}This can't be undone.`}>Delete meeting</Do> : <p>The story about this meeting was marked ready once, so the meeting stays. {askOwner(ws)}</p>}</section></>
  );
}
