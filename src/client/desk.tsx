"use client";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import type { Method, Outcome, Vote } from "@/engine/find";
import { atMoment } from "@/engine/transcript";
import { type DeskItem, type Raw, readItem } from "@/ui/item";
import { Strokes } from "@/ui/strokes";
import { clock, doubts, listing, results, ways } from "@/ui/words";
import { usePlayer } from "./player";
import { send } from "./send";
import { type TLine, Transcript } from "./transcript";

const kinds = { vote: "Votes", money: "Money", watch: "Your words" } as const;

export function Desk({ meeting, items: first, lines, members, published }: { meeting: { id: string; seconds: number; audio: boolean; link: string }; items: DeskItem[]; lines: TLine[]; members: string[]; published: boolean }) {
  const [items, setItems] = useState(first), [show, setShow] = useState<"open" | "all" | keyof typeof kinds | "dropped">(() => (first.some((i) => i.state === "found") ? "open" : "all")), [adding, setAdding] = useState(false), [say, setSay] = useState(""), [busy, setBusy] = useState(false);
  const player = usePlayer(meeting.audio ? `/api/meetings/${meeting.id}/audio` : null, meeting.seconds, items.filter((i) => i.kind === "vote" && i.state !== "dropped").map((i) => ({ at: i.at, label: i.title }))), [spot, setSpot] = useState(0), at = player.has ? player.at : spot;
  const go = (s: number, until?: number) => (player.has ? player.seek(Math.max(0, s - 1), until === undefined ? undefined : until + 1.5) : setSpot(s)), live = items.filter((i) => i.state !== "dropped"), left = live.filter((i) => i.state === "found"), done = live.length - left.length;
  const list = items.filter((i) => (show === "dropped" ? i.state === "dropped" : i.state !== "dropped" && (show === "all" || (show === "open" ? i.state === "found" : i.kind === show)))).sort((a, b) => a.at - b.at), n = (k: typeof show) => (k === "dropped" ? items.length - live.length : k === "all" ? live.length : k === "open" ? left.length : live.filter((i) => i.kind === k).length);
  const put = (r: Raw) => { const i = readItem(r); setItems((all) => (all.some((x) => x.id === i.id) ? all.map((x) => (x.id === i.id ? i : x)) : [...all, i])); return i; };
  const change = async (id: string, g: object) => { const { item } = await send<{ item: Raw }>(`/api/items/${id}`, g, "PATCH"); return put(item); };
  async function again() { setBusy(true); setSay(""); try { await send(`/api/meetings/${meeting.id}/again`); window.location.reload(); } catch (e) { setSay((e as Error).message); setBusy(false); } }
  return (
    <div className="desk">
      <div className="desk-list">
        <div className="tally"><p role="status"><b>{done} of {live.length}</b> checked{left.length ? `, ${left.length} to go` : ""}</p><div className="meter" aria-hidden="true"><i style={{ width: `${live.length ? (100 * done) / live.length : 0}%` }} /></div>{done > 0 && <Link className="button" href={`/app/meetings/${meeting.id}/story`}>{published ? "Open the story" : "Go to the story"}</Link>}</div>
        <div className="tabs" role="group" aria-label="Show">{([["open", "To check"], ["all", "All"], ["vote", kinds.vote], ["money", kinds.money], ["watch", kinds.watch], ["dropped", "Dropped"]] as const).filter(([k]) => k === "open" || k === "all" || n(k)).map(([k, w]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)}>{w} <span>{n(k)}</span></button>)}</div>
        {!live.length && <div className="empty"><h2>We found no motions in this meeting</h2><p>That can be right for a workshop. If you know there was a vote, find it in the words beside this list and add it by hand.</p></div>}
        {live.length > 0 && !list.length && <p className="empty">{show === "open" ? "Everything here is checked. Write the story, or look through all items again." : "Nothing of this kind."}</p>}
        <ol className="slips">{list.map((i) => <Slip key={i.id} i={i} lines={lines} members={members} link={meeting.link} canPlay={player.has} play={go} change={change} />)}</ol>
        <div className="row more">{adding ? null : <button type="button" onClick={() => setAdding(true)}>Add something we missed</button>}<button type="button" className="quiet" disabled={busy} onClick={again}>Look for motions again</button></div><p role="alert">{say}</p>
        {adding && <Edit title="Something we missed" members={members} start={{ kind: "vote", at, title: "", mover: "", seconder: "", outcome: "passed", yes: null, no: null, abstain: null, method: "", votes: [], amount: "" }} here={at} save={async (g) => { const { item } = await send<{ item: Raw }>(`/api/meetings/${meeting.id}/items`, g); put(item); setAdding(false); setShow("all"); }} cancel={() => setAdding(false)} button="Add item" />}
      </div>
      <div className="desk-side">{player.bar}{!player.has && <p className="plain-note">This meeting came as text, so there is no sound here. {meeting.link ? "Each time opens the recording at its moment." : "Add a link to the recording to jump to a moment."}</p>}<Transcript meeting={meeting.id} lines={lines} at={at} on={player.has} play={(s) => go(s)} /></div>
    </div>
  );
}

function Slip({ i, lines, members, link, canPlay, play, change }: { i: DeskItem; lines: TLine[]; members: string[]; link: string; canPlay: boolean; play: (s: number, until?: number) => void; change: (id: string, g: object) => Promise<DeskItem> }) {
  const [edit, setEdit] = useState(false), [say, setSay] = useState(""), [busy, setBusy] = useState(false), [note, setNote] = useState<object | null>(null), [why, setWhy] = useState(""), id = useId(), head = useRef<HTMLHeadingElement>(null), vote = i.kind === "vote", tally = i.yes !== null && i.no !== null ? `${i.yes}-${i.no}` : "";
  const proof = lines.filter((l) => i.words.some(([a, b]) => l.from < b && l.to > a)).slice(0, 14), who = (["mover", "seconder"] as const).filter((k) => vote && !i[k] && !(k === "seconder" && i.outcome === "died")), out = link ? atMoment(link, i.at) : "", was = i.first?.title && i.first.title !== i.title ? i.first.title : "";
  async function act(g: object) { setBusy(true); setSay(""); try { await change(i.id, g); setEdit(false); setNote(null); setWhy(""); } catch (e) { const m = (e as Error).message; if (/correction for readers/.test(m)) setNote(g); else setSay(m); throw e; } finally { setBusy(false); } }
  const quiet = (g: object) => { void act(g).catch(() => {}); };
  return (
    <li className="slip" data-kind={i.kind} data-state={i.state} data-outcome={vote ? i.outcome : undefined}>
      <div className="slip-top">{canPlay ? <button type="button" className="at" onClick={() => play(i.at, i.until)} aria-label={`Play ${clock(i.at)}`}><span aria-hidden="true" className="tri">▸</span>{clock(i.at)}</button> : <button type="button" className="at" onClick={() => play(i.at)} aria-label={`Show ${clock(i.at)} in the transcript`}>{clock(i.at)}</button>}{vote ? <span className="result">{results[i.outcome]}{tally && ` ${tally}`}{i.abstain ? `, ${i.abstain} abstained` : ""} <Strokes yes={i.yes} no={i.no} abstain={i.abstain} /></span> : <span className="result">{i.kind === "money" ? i.amount || "Money" : "Your word"}</span>}{i.state === "checked" && <span className="ok">Checked by {i.checked_by}</span>}</div>
      <h3 ref={head}>{i.title}</h3>
      {vote && <p className="who">{i.mover && `Moved by ${i.mover}`}{i.mover && i.seconder && ", "}{i.seconder && `${i.mover ? "seconded" : "Seconded"} by ${i.seconder}`}{(i.mover || i.seconder) && ". "}{i.votes.length > 0 && <>Yes: {listing(i.votes.filter((v) => v.vote === "yes").map((v) => v.name)) || "nobody"}. No: {listing(i.votes.filter((v) => v.vote === "no").map((v) => v.name)) || "nobody"}. {i.yes !== null && i.votes.filter((v) => v.vote !== "abstain").length < i.yes + (i.no ?? 0) && "Not every name was heard. "}</>}{i.agenda_item && <span className="agenda">Agenda: {i.agenda_item}</span>}</p>}
      {was && <p className="was"><small>We heard: {was}</small></p>}
      {i.state === "found" && i.unsure.length > 0 && <p className="unsure">Listen for {listing(i.unsure.map((u) => doubts[u]))}.</p>}
      <details><summary>Words behind it</summary><ul className="proof">{proof.map((l) => <li key={l.from}><button type="button" className="at" onClick={() => play(l.at, l.until)} aria-label={`${canPlay ? "Play" : "Show"} ${clock(l.at)}`}>{clock(l.at)}</button> <span>{l.who && <b>{l.who}: </b>}{l.text}</span></li>)}</ul>{out && <p><a href={out} target="_blank" rel="noreferrer">Open the recording at {clock(i.at)}</a></p>}</details>
      {i.state !== "dropped" && !edit && members.length > 0 && who.map((k) => <div key={k} className="pick" role="group" aria-label={k === "mover" ? "Who moved it?" : "Who seconded it?"}><span>{k === "mover" ? "Who moved it?" : "Who seconded it?"}</span>{members.filter((m) => m !== i[k === "mover" ? "seconder" : "mover"]).map((m) => <button key={m} type="button" disabled={busy} onClick={() => quiet({ [k]: m })}>{m.split(" ").at(-1)}</button>)}</div>)}
      {edit ? <Edit title="Put it right" members={members} start={i} save={(g) => act({ ...g, state: "checked" })} cancel={() => setEdit(false)} button="Save and mark checked" />
        : <div className="row do">{i.state === "found" && <button type="button" className="main" disabled={busy} onClick={() => quiet({ state: "checked" })}>That’s right</button>}{i.state !== "dropped" && <button type="button" disabled={busy} onClick={() => setEdit(true)}>Put it right</button>}{i.state === "found" && <button type="button" className="quiet" disabled={busy} onClick={() => quiet({ state: "dropped" })}>Drop it</button>}{i.state !== "found" && <button type="button" className="quiet" disabled={busy} onClick={() => quiet({ state: "found" })}>{i.state === "dropped" ? "Bring it back" : "Check it again"}</button>}</div>}
      {note && <form className="notice" onSubmit={(e) => { e.preventDefault(); quiet({ ...note, notice: why }); }}><label htmlFor={`${id}-why`}><b>The story about this is marked ready.</b> Write the correction your readers will see.</label><textarea id={`${id}-why`} rows={3} required minLength={10} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="An earlier version of this story gave the wrong count. The vote was 3-2, not 4-1." /><span className="row"><button type="submit" disabled={busy}>Save with this correction</button><button type="button" className="quiet" onClick={() => setNote(null)}>Leave it as it was</button></span></form>}
      <p role="alert">{say}</p>
    </li>
  );
}

type Fields = Pick<DeskItem, "at" | "title" | "mover" | "seconder" | "outcome" | "yes" | "no" | "abstain" | "method" | "votes" | "amount"> & { kind: DeskItem["kind"] };
const numeral = (s: string) => (s.trim() === "" ? null : Number(s));
const time = (s: string): number | null => { const p = s.trim().split(":").map(Number); return p.length > 3 || p.some((x) => !Number.isFinite(x) || x < 0) ? null : p.reduce((a, b) => a * 60 + b, 0); };
function Edit({ title, members, start, here, save, cancel, button }: { title: string; members: string[]; start: Fields; here?: number; save: (g: object) => Promise<void>; cancel: () => void; button: string }) {
  const id = useId(), [f, setF] = useState({ ...start, time: clock(start.at), yes: start.yes === null ? "" : String(start.yes), no: start.no === null ? "" : String(start.no), abstain: start.abstain === null ? "" : String(start.abstain) }), [say, setSay] = useState(""), [busy, setBusy] = useState(false), set = (g: Partial<typeof f>) => setF((x) => ({ ...x, ...g })), names = [...new Set([...members, ...f.votes.map((v) => v.name)])];
  const voteOf = (n: string) => f.votes.find((v) => v.name === n)?.vote ?? "", mark = (n: string, v: string) => { const votes = [...f.votes.filter((x) => x.name !== n), ...(v ? [{ name: n, vote: v as Vote["vote"] }] : [])], c = (k: string) => String(votes.filter((x) => x.vote === k).length); set({ votes, ...(votes.length ? { yes: c("yes"), no: c("no"), abstain: c("abstain") } : {}) }); };
  async function go(e: { preventDefault: () => void }) {
    e.preventDefault(); const at = time(f.time); if (at === null) return setSay("Write the time as 1:02:03."); setBusy(true); setSay("");
    const vote = f.kind === "vote", g = { kind: f.kind, title: f.title, amount: f.amount, ...(Math.abs(at - Math.floor(start.at)) >= 1 || here !== undefined ? { at } : {}), ...(vote ? { mover: f.mover, seconder: f.outcome === "died" ? "" : f.seconder, outcome: f.outcome, yes: numeral(f.yes), no: numeral(f.no), abstain: numeral(f.abstain), method: f.method, votes: f.votes } : {}) };
    try { await save(g); } catch (x) { if (!/correction for readers/.test((x as Error).message)) setSay((x as Error).message); setBusy(false); }
  }
  const sel = (k: "mover" | "seconder", label: string) => <p data-part="field"><label htmlFor={`${id}-${k}`}>{label}</label><input id={`${id}-${k}`} list={`${id}-m`} value={f[k]} maxLength={80} onChange={(e) => set({ [k]: e.target.value })} /></p>;
  return (
    <form className="edit" onSubmit={go} aria-label={title}><h4>{title}</h4><datalist id={`${id}-m`}>{members.map((m) => <option key={m} value={m} />)}</datalist>
      <div className="pair">{here !== undefined && <p data-part="field"><label htmlFor={`${id}-kind`}>Kind</label><select id={`${id}-kind`} value={f.kind} onChange={(e) => set({ kind: e.target.value as DeskItem["kind"] })}><option value="vote">A motion or vote</option><option value="money">Money</option><option value="watch">Something said</option></select></p>}
        <p data-part="field"><label htmlFor={`${id}-time`}>Time</label><span className="row"><input id={`${id}-time`} value={f.time} inputMode="numeric" required onChange={(e) => set({ time: e.target.value })} />{here !== undefined && <button type="button" onClick={() => set({ time: clock(here) })}>Use {clock(here)}</button>}</span></p></div>
      <p data-part="field"><label htmlFor={`${id}-title`}>{f.kind === "vote" ? "What the motion was for" : "What was said"}</label><textarea id={`${id}-title`} rows={2} required minLength={3} maxLength={400} value={f.title} onChange={(e) => set({ title: e.target.value })} />{f.kind === "vote" && <small>Start with what it does: Close Lincoln Elementary at the end of June.</small>}</p>
      {f.kind === "vote" && <><div className="pair">{sel("mover", "Moved by")}{f.outcome !== "died" && sel("seconder", "Seconded by")}</div>
        <div className="pair"><p data-part="field"><label htmlFor={`${id}-out`}>Result</label><select id={`${id}-out`} value={f.outcome} onChange={(e) => set({ outcome: e.target.value as Outcome })}>{Object.entries(results).map(([k, w]) => <option key={k} value={k}>{w}</option>)}</select></p><p data-part="field"><label htmlFor={`${id}-how`}>How they voted</label><select id={`${id}-how`} value={f.method} onChange={(e) => set({ method: e.target.value as Method })}>{Object.entries(ways).map(([k, w]) => <option key={k} value={k}>{w}</option>)}</select></p></div>
        <div className="counts">{(["yes", "no", "abstain"] as const).map((k) => <p key={k} data-part="field"><label htmlFor={`${id}-${k}`}>{k === "yes" ? "Yes" : k === "no" ? "No" : "Abstained"}</label><input id={`${id}-${k}`} type="number" min={0} max={500} value={f[k]} onChange={(e) => set({ [k]: e.target.value })} /></p>)}</div><p><small>Leave the count empty if nobody said it. A story then says it was a voice vote.</small></p>
        {names.length > 0 && <details open={f.votes.length > 0}><summary>Each member’s vote</summary><div className="ballot">{names.map((n, k) => <p key={n}><label htmlFor={`${id}-v-${k}`}>{n}</label><select id={`${id}-v-${k}`} value={voteOf(n)} onChange={(e) => mark(n, e.target.value)}><option value="">Not known</option><option value="yes">Yes</option><option value="no">No</option><option value="abstain">Abstained</option></select></p>)}</div></details>}</>}
      {f.kind !== "watch" && <p data-part="field"><label htmlFor={`${id}-sum`}>Sum of money, if any</label><input id={`${id}-sum`} value={f.amount} maxLength={40} onChange={(e) => set({ amount: e.target.value })} /></p>}
      <p role="alert">{say}</p><span className="row"><button type="submit" className="main" disabled={busy}>{button}</button><button type="button" className="quiet" onClick={cancel}>Leave it</button></span>
    </form>
  );
}
