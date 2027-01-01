"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { Part } from "@/engine/story";
import type { DeskItem } from "@/ui/item";
import { clock } from "@/ui/words";
import { usePlayer } from "./player";
import { send } from "./send";
import { type Fixed, type TLine, Transcript } from "./transcript";

type Trouble = { part: string; kind: "unchecked" | "stray" | "quote" | "bare"; say: string; what: string };
type Shown = Part & { words?: string };
type Story = { headline: string; parts: Shown[]; state: "draft" | "ready"; ready_by: string; ready_at: string | null };
const newId = () => Math.random().toString(36).slice(2, 10), keyOf = (t: Trouble) => `${t.part}|${t.what}`;

/** The story, one paragraph to a box, each with the items it rests on. */
export function StoryDesk({ meeting, story: first, troubles: t0, items, lines, members, plain }: { meeting: { id: string; seconds: number; audio: boolean }; story: Story; troubles: Trouble[]; items: DeskItem[]; lines: TLine[]; members: string[]; plain: string }) {
  const [s, setS] = useState(first), [troubles, setTroubles] = useState(t0), [sure, setSure] = useState<string[]>([]), [dirty, setDirty] = useState(false), [say, setSay] = useState(""), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), [lead, setLead] = useState(""), [asking, setAsking] = useState(false), copyRef = useRef<HTMLTextAreaElement>(null), router = useRouter(), [text, setText] = useState(plain);
  const player = usePlayer(meeting.audio ? `/api/meetings/${meeting.id}/audio` : null, meeting.seconds), by = new Map(items.map((i) => [i.id, i])), checked = items.filter((i) => i.state === "checked");
  const edit = (g: Partial<Story>) => { setS((x) => ({ ...x, ...g })); setDirty(true); setSay(""); }, part = (id: string, g: Partial<Shown>) => edit({ parts: s.parts.map((p) => (p.id === id ? { ...p, ...g } : p)) });
  const told = new Set(s.parts.flatMap((p) => p.items ?? [])), left = checked.filter((i) => !told.has(i.id));
  const move = (n: number, by: number) => { const p = [...s.parts], [x] = p.splice(n, 1); p.splice(n + by, 0, x); edit({ parts: p }); };
  const run = async (f: () => Promise<string>) => { setBusy(true); setBad(""); setSay(""); try { setSay(await f()); } catch (e) { setBad((e as Error).message); } finally { setBusy(false); } };
  async function save() { const out = await send<{ troubles: Trouble[] }>(`/api/meetings/${meeting.id}/story`, { headline: s.headline, parts: s.parts.map(({ words: _, ...p }) => p) }, "PUT"); setTroubles(out.troubles); setS((x) => ({ ...x, state: "draft" })); setDirty(false); const r = await fetch(`/api/meetings/${meeting.id}/out?as=txt`); if (r.ok) setText(await r.text()); }
  // A line was put right. Quotes follow it at once, and a story that was ready is a draft again.
  async function fixed(f: Fixed) { setS((x) => ({ ...x, ...(f.corrected ? { state: "draft" as const } : {}), parts: x.parts.map((p) => { const q = f.quotes.find((q) => q.id === p.id && q.from === p.quote?.from && q.to === p.quote.to); return q ? { ...p, words: q.words } : p; }) })); if (f.corrected) setTroubles(f.troubles); const r = await fetch(`/api/meetings/${meeting.id}/out?as=txt`); if (r.ok) setText(await r.text()); }
  const open = troubles.filter((t) => t.kind !== "stray" || !sure.includes(keyOf(t)));
  const quote = (l: TLine) => edit({ parts: [...s.parts, { id: newId(), text: `“${l.text}”`, items: [], words: l.text, quote: { from: l.from, to: l.to, at: l.at, who: l.who ?? "" } }] });
  const issues = (id: string) => troubles.filter((t) => t.part === id).map((t) => <li key={keyOf(t)}>{t.kind === "stray" ? <label><input type="checkbox" checked={sure.includes(keyOf(t))} onChange={(e) => setSure(e.target.checked ? [...sure, keyOf(t)] : sure.filter((x) => x !== keyOf(t)))} /> <span>{t.say} <b>I checked it myself.</b></span></label> : t.say}</li>);
  return (
    <div className="desk">
      <div className="paper">
        <p data-part="field" className="headline"><label htmlFor="headline">Headline</label><textarea id="headline" rows={2} maxLength={200} value={s.headline} onChange={(e) => edit({ headline: e.target.value.replace(/\n/g, " ") })} /></p><ul className="issues">{issues("headline")}</ul>
        <ol className="parts">{s.parts.map((p, n) => (
          <li key={p.id} data-quote={p.quote ? true : undefined}>
            {p.quote ? <Quote p={p} lines={lines} members={members} change={(g) => part(p.id, g)} /> : <p data-part="field"><label className="hide" htmlFor={`p-${p.id}`}>Paragraph {n + 1}</label><textarea id={`p-${p.id}`} rows={Math.max(2, Math.ceil(p.text.length / 62))} maxLength={4000} value={p.text} onChange={(e) => part(p.id, { text: e.target.value, edited: true })} /></p>}
            <div className="from">{(p.quote ? [{ id: p.id, at: p.quote.at, until: p.quote.at + 15, title: "this quote" }] : p.items.map((i) => by.get(i)).filter((x) => !!x)).slice(0, 6).map((i) => player.has ? <button key={i.id} type="button" className="at" onClick={() => player.seek(i.at - 1, i.until + 1.5)} aria-label={`Play ${clock(i.at)}, ${i.title}`}><span aria-hidden="true" className="tri">▸</span>{clock(i.at)}</button> : <span key={i.id} className="at">{clock(i.at)}</span>)}{!p.quote && !p.items.length && <small>Rests on no item</small>}
              <span className="row"><button type="button" className="quiet" disabled={!n} aria-label={`Move paragraph ${n + 1} up`} onClick={() => move(n, -1)}>Up</button><button type="button" className="quiet" disabled={n === s.parts.length - 1} aria-label={`Move paragraph ${n + 1} down`} onClick={() => move(n, 1)}>Down</button><button type="button" className="quiet" aria-label={`Take out paragraph ${n + 1}`} onClick={() => edit({ parts: s.parts.filter((x) => x.id !== p.id) })}>Take out</button></span></div>
            <ul className="issues">{issues(p.id)}</ul>
          </li>))}</ol>
        <div className="row more"><button type="button" onClick={() => edit({ parts: [...s.parts, { id: newId(), text: "", items: [] }] })}>Add a paragraph</button><small>For a quote, find the words in the transcript and choose Quote.</small></div>
        {left.length > 0 && <details className="left"><summary>{left.length} checked item{left.length > 1 ? "s" : ""} not in the story</summary><ul>{left.map((i) => <li key={i.id}>{i.title}</li>)}</ul><p><small>The draft leaves out routine motions, such as the agenda and the minutes. Add a paragraph if one matters.</small></p></details>}
        <div className="finish">
          <div className="row"><button type="button" className="main" disabled={busy || !dirty} onClick={() => run(async () => { if (s.parts.some((p) => !p.text.trim())) throw new Error("One paragraph is empty. Write it or take it out."); await save(); return "Saved."; })}>Save story</button>
            {s.state === "ready" && !dirty ? <p className="ok">Marked ready by {s.ready_by}</p> : <button type="button" disabled={busy || dirty || open.length > 0} onClick={() => run(async () => { const { story } = await send<{ story: { ready_by: string; ready_at: string } }>(`/api/meetings/${meeting.id}/ready`, { sure: troubles.filter((t) => t.kind === "stray").map((t) => ({ part: t.part, what: t.what })) }); setS((x) => ({ ...x, state: "ready", ready_by: story.ready_by, ready_at: story.ready_at })); setTroubles([]); const r = await fetch(`/api/meetings/${meeting.id}/out?as=txt`); if (r.ok) setText(await r.text()); router.refresh(); return "The story is ready. Nothing was sent anywhere: copy it or download it below."; })}>I checked it. Mark it ready</button>}</div>
          {dirty ? <p>Save before you mark it ready.</p> : open.length > 0 && <p>{open.length} thing{open.length > 1 ? "s" : ""} to settle before it can be marked ready.</p>}<p role="status">{say}</p><p role="alert">{bad}</p>
        </div>
        <section className="take" aria-labelledby="take-title"><h2 id="take-title">Take it with you</h2>{s.state !== "ready" && <p>Until it is marked ready, every copy says it is a draft.</p>}
          <div className="row"><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(text); setSay("Copied."); } catch { copyRef.current?.select(); setSay("Select the text and copy it."); } }}>Copy the text</button><a className="button light" href={`/api/meetings/${meeting.id}/out?as=docx`} download>Word document</a><a className="button light" href={`/api/meetings/${meeting.id}/out?as=html`} download>Web page</a><a className="button light" href={`/api/meetings/${meeting.id}/out?as=txt`} download>Plain text</a></div>
          <details><summary>See the plain text</summary><textarea ref={copyRef} readOnly rows={14} aria-label="Plain text of the story" value={text} /></details></section>
        <form className="again" onSubmit={(e) => { e.preventDefault(); setAsking(true); }}><h2>Start over from the checked items</h2><p data-part="field"><label htmlFor="lead">Lead with</label><select id="lead" value={lead} onChange={(e) => setLead(e.target.value)}><option value="">What matters most, by our rule</option>{checked.map((i) => <option key={i.id} value={i.id}>{i.title.slice(0, 90)}</option>)}</select></p>
          {asking ? <span className="row" role="group" aria-label="Write a new draft?">This replaces the story above. Versions marked ready are kept. <button type="button" disabled={busy} onClick={() => run(async () => { await send(`/api/meetings/${meeting.id}/story`, { lead: lead || undefined }); window.location.reload(); return ""; })}>Yes, write a new draft</button><button type="button" className="quiet" onClick={() => setAsking(false)}>Keep it</button></span> : <button type="submit">Write a new draft</button>}</form>
      </div>
      <div className="desk-side">{player.bar}<Transcript meeting={meeting.id} lines={lines} at={player.at} on={player.has} play={player.has ? (x) => player.seek(x) : null} onLine={quote} action="Quote" onFixed={(f) => void fixed(f)} /></div>
    </div>
  );
}

/** A quote can be made shorter from either end, but its words can't be typed over. */
function Quote({ p, lines, members, change }: { p: Shown; lines: TLine[]; members: string[]; change: (g: Partial<Shown>) => void }) {
  const [cut, setCut] = useState<null | "start" | "end">(null), q = p.quote!, words = (p.words ?? "").split(" "), whole = words.length === q.to - q.from && !lines.some((l) => l.fixed && l.from < q.to && l.to > q.from), id = `who-${p.id}`;
  const at = (n: number) => { const next = cut === "start" ? { from: q.from + n, to: q.to } : { from: q.from, to: q.from + n + 1 }, w = cut === "start" ? words.slice(n) : words.slice(0, n + 1); change({ quote: { ...q, ...next }, words: w.join(" "), text: `“${w.join(" ")}”` }); setCut(null); };
  return (
    <div className="quote"><blockquote>{cut ? <p>{words.map((w, n) => <button key={n} type="button" className="word" onClick={() => at(n)}>{w}</button>)}</p> : <p>“{p.words}”</p>}</blockquote>
      {cut && <p role="status">Choose the {cut === "start" ? "first" : "last"} word to keep.</p>}{whole && <span className="row"><button type="button" className="quiet" onClick={() => setCut(cut === "start" ? null : "start")}>Cut the start</button><button type="button" className="quiet" onClick={() => setCut(cut === "end" ? null : "end")}>Cut the end</button></span>}
      <p data-part="field"><label htmlFor={id}>Who said it</label><input id={id} list={`${id}-m`} maxLength={80} value={q.who} onChange={(e) => change({ quote: { ...q, who: e.target.value } })} /><datalist id={`${id}-m`}>{members.map((m) => <option key={m} value={m} />)}</datalist><small>Listen before you name someone. The machine can’t tell voices apart.</small></p></div>
  );
}
