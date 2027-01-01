import { randomUUID } from "node:crypto";
import { z } from "zod";
import { type AgendaItem, readAgenda } from "../engine/agenda.ts";
import { findAll, type Found, type Unsure, type Vote } from "../engine/find.ts";
import type { Member } from "../engine/names.ts";
import { draft, type Fact, type Part, strays } from "../engine/story.ts";
import { type Line, linesOf, type Transcript, type Word } from "../engine/transcript.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { deleteFile } from "../server/files.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Workspace } from "../server/workspace.ts";
import { today } from "../server/zone.ts";
import { assertCanDelete } from "./finished.ts";
import { storyText } from "./out.ts";

export type Body = { id: string; name: string; place: string; members: string; watch: string; money_over: number; created_at: string };
export type Meeting = { id: string; workspace_id: string; body_id: string; held_on: string; title: string; link: string; source: "audio" | "text"; audio_id: string | null; audio_type: string; state: "waiting" | "listening" | "ready" | "failed"; progress: number; problem: string; tries: number; seconds: number; agenda: string; added_by: string; told: string; created_at: string; updated_at: string; finished_at: string | null };
export type Item = { id: string; meeting_id: string; kind: Found["kind"]; at: number; until: number; title: string; mover: string; seconder: string; outcome: Found["outcome"]; yes: number | null; no: number | null; abstain: number | null; method: Found["method"]; votes: string; amount: string; agenda_item: string; words: string; unsure: string; state: "found" | "checked" | "dropped"; by_machine: number; first: string | null; checked_by: string; checked_at: string | null; updated_at: string };
export type Story = { id: string; meeting_id: string; headline: string; parts: string; state: "draft" | "ready"; ready_by: string; ready_at: string | null; updated_at: string };
export type Correction = { id: string; meeting_id: string; item_id: string | null; was: string; is_now: string; notice: string; by_name: string; created_at: string; printed_on: string };
/** A version that was marked ready, as it was then. */
export type Issued = { id: string; meeting_id: string; headline: string; parts: string; words: string; ready_by: string; ready_at: string };
type Kept = { id: string; meeting_id: string; heard: string; fixes: string; plain: string };
export const read = <T>(s: string) => JSON.parse(s) as T;
const it = "That meeting";

const text = (max: number) => z.string().trim().max(max);
export const BodyIn = z.object({
  name: text(120).min(2, "Give the council or board a name"), place: text(120).default(""),
  members: z.array(z.object({ name: text(80).min(2, "A member needs a name"), title: text(40).optional() })).max(60).default([]),
  watch: z.array(text(60).min(2)).max(40).default([]), money_over: z.number().int().min(0).max(1e10).default(10_000),
});
const day = z.iso.date("Choose the day of the meeting"), link = text(500).refine((s) => !s || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(s), "A link starts with https://");
export const MeetingIn = z.object({ body_id: text(60).min(1, "Choose the council or board"), held_on: day, title: text(160).default(""), link: link.default(""), agenda: text(60_000).default("") });
export const MeetingChange = z.object({ held_on: day, title: text(160).min(1, "Give the meeting a title"), link, agenda: text(60_000) }).partial();
const count = z.number().int().min(0).max(500).nullable();
export const ItemIn = z.object({
  kind: z.enum(["vote", "money", "watch"]), at: z.number().min(0).max(1e6), title: text(400).min(3, "Say what it was about"), mover: text(80), seconder: text(80), outcome: z.enum(["passed", "failed", "tabled", "withdrawn", "died", "unclear"]),
  yes: count, no: count, abstain: count, method: z.enum(["", "voice", "roll call", "no objection", "hands"]), votes: z.array(z.object({ name: text(80).min(1), vote: z.enum(["yes", "no", "abstain"]) })).max(60), amount: text(40),
  state: z.enum(["found", "checked", "dropped"]), notice: text(600),
}).partial();
export const NewItem = ItemIn.omit({ state: true, notice: true }).required({ kind: true, at: true, title: true });
export const StoryIn = z.object({ headline: text(200).min(3, "The story needs a headline"), parts: z.array(z.object({ id: text(40), text: text(4000).min(1), items: z.array(text(60)).max(60), quote: z.object({ from: z.number().int().min(0), to: z.number().int().min(1), at: z.number().min(0), who: text(80) }).optional(), edited: z.boolean().optional() })).max(200) });

export const bodyMembers = (b: Body) => read<Member[]>(b.members);

// The recording and its words

/** Stores what was heard and lists what the meeting did. */
export function take(d: Scoped, meetingId: string, t: Transcript) {
  db().transaction(() => {
    db().prepare("delete from transcript where meeting_id = ?").run(meetingId);
    d.insert("transcript", { meeting_id: meetingId, heard: JSON.stringify(t), plain: t.words.map((w) => w[1].replace(/\s+/g, "")).join(" ").toLowerCase() });
    d.update("meeting", meetingId, { seconds: t.seconds, state: "ready", progress: 1, problem: "" }); look(d, meetingId);
  })();
}
const kept = (d: Scoped, meetingId: string) => d.list<Kept>("transcript", { where: { meeting_id: meetingId } })[0];
/** The transcript with the corrections people made to its lines. */
export function wordsOf(d: Scoped, meetingId: string): { t: Transcript; lines: (Line & { fixed?: string })[] } | null {
  const k = kept(d, meetingId); if (!k) return null; const t = read<Transcript>(k.heard), fixes = read<Record<string, { text: string; by: string }>>(k.fixes); return { t, lines: linesOf(t).map((l) => (fixes[l.from] ? { ...l, text: fixes[l.from].text, fixed: fixes[l.from].by } : l)) };
}
export const LineIn = z.object({ from: z.number().int().min(0), text: text(3000), notice: text(600).optional() });
export function fixLine(ws: Workspace, meetingId: string, { from, text: to, notice }: z.infer<typeof LineIn>) {
  const m = ws.data.get<Meeting>("meeting", meetingId, it); const k = kept(ws.data, meetingId); if (!k) throw new Oops(409, "This meeting has no words yet."); const line = linesOf(read<Transcript>(k.heard)).find((l) => l.from === from); if (!line) throw new Oops(400, "That line is not in this meeting.");
  return db().transaction(() => {
    const s = storyOf(ws.data, meetingId), quotes = () => read<Part[]>(s?.parts ?? "[]").flatMap((p) => (p.quote ? [{ id: p.id, from: p.quote.from, to: p.quote.to, words: quoteText(ws.data, meetingId, p.quote) }] : [])), before = quotes();
    const fixes = read<Record<string, { text: string; by: string }>>(k.fixes), was = fixes[from]?.text ?? line.text; if (!to || to === line.text) delete fixes[from]; else fixes[from] = { text: to, by: ws.userName }; ws.data.update("transcript", k.id, { fixes }); if (was !== (to || line.text)) ws.record("line.corrected", m.title, was, to || line.text);
    // A story that is ready takes its quotes from these words. It must not change under the name of the person who checked it.
    const after = quotes(), moved = after.flatMap((q, n) => (q.words === before[n].words ? [] : [n])), corrected = s?.state === "ready" && moved.length > 0, list = (of: typeof after) => `quote: ${[...new Set(moved.map((n) => of[n].words.replace(/[.,;]$/, "")))].join("; ")}`;
    if (corrected) putRight(ws, m, s, { item_id: null, was: list(before), is_now: list(after) }, m.title, notice, "A story that is marked ready quotes this line.");
    return { corrected, quotes: after, troubles: s ? troubles(ws.data, m, s) : [] };
  })();
}

/** Runs the finder. Items a person has touched stay as they are. */
export function look(d: Scoped, meetingId: string): number {
  const m = d.get<Meeting>("meeting", meetingId, it), b = d.get<Body>("body", m.body_id), k = kept(d, meetingId); if (!k) return 0;
  const found = findAll(read<Transcript>(k.heard), { members: bodyMembers(b), watch: read<string[]>(b.watch), moneyOver: b.money_over, agenda: read<AgendaItem[]>(m.agenda) }), old = d.list<Item>("item", { where: { meeting_id: meetingId }, limit: 5000 }), touched = old.filter((i) => i.state !== "found" || !i.by_machine || i.first); let n = 0;
  db().transaction(() => {
    for (const i of old) if (!touched.includes(i)) d.remove("item", i.id);
    for (const f of found) { if (touched.some((i) => i.kind === f.kind && Math.abs((i.first ? (read<Found>(i.first).at ?? i.at) : i.at) - f.at) < 4)) continue; d.insert("item", { ...f, meeting_id: meetingId, votes: f.votes, words: f.words, unsure: f.unsure }); n++; }
  })(); return n;
}
export function lookAgain(ws: Workspace, meetingId: string) { const m = ready(ws, meetingId), found = look(ws.data, m.id); ws.record("meeting.read.again", m.title, null, `${found} items not checked yet`); return { found }; }

/** A meeting that is added here has been held. */
export function held(ws: Workspace, day: string) { if (day > today(ws)) throw new Oops(400, "That day has not come yet. Choose the day the meeting was held."); }
export function setMeeting(ws: Workspace, id: string, g: z.infer<typeof MeetingChange>) {
  const m = ws.data.get<Meeting>("meeting", id, it); if (g.held_on && g.held_on !== m.held_on) held(ws, g.held_on); const next = ws.data.update<Meeting>("meeting", id, { ...g, ...(g.agenda !== undefined ? { agenda: readAgenda(g.agenda) } : {}) }); for (const k of ["held_on", "title", "link"] as const) if (m[k] !== next[k]) ws.record("meeting.changed", next.title, m[k], next[k]);
  if (g.agenda !== undefined && m.agenda !== next.agenda) { ws.record("agenda.changed", next.title, null, `${read<AgendaItem[]>(next.agenda).length} agenda items`); if (next.state === "ready") look(ws.data, id); } return { meeting: next };
}
export function removeMeeting(ws: Workspace, id: string) {
  const m = ws.data.get<Meeting>("meeting", id, it); assertCanDelete(ws, m.finished_at, "The story about this meeting was marked ready once, so it may be in print."); if (m.audio_id) try { deleteFile(ws.id, m.audio_id); } catch { /* Already gone. */ }
  db().prepare("delete from share where kind = 'meeting' and record_id = ? and workspace_id = ?").run(id, ws.id); ws.data.remove("meeting", id); ws.record("meeting.deleted", m.title); return m;
}
export function removeBody(ws: Workspace, id: string) {
  const b = ws.data.get<Body>("body", id, "That council or board"), all = ws.data.list<Meeting>("meeting", { where: { body_id: id }, limit: 100_000 }); assertCanDelete(ws, all.find((m) => m.finished_at)?.finished_at ?? null, `${b.name} has a story that was marked ready.`); for (const m of all) removeMeeting(ws, m.id); ws.data.remove("body", id); ws.record("body.deleted", b.name);
}
function ready(ws: Workspace, id: string) { const m = ws.data.get<Meeting>("meeting", id, it); if (m.state !== "ready") throw new Oops(409, "We have not finished writing down this meeting."); return m; }

// What the meeting did

export const itemsOf = (d: Scoped, meetingId: string) => d.list<Item>("item", { where: { meeting_id: meetingId }, order: "at", limit: 5000 });
export const factOf = (i: Item): Fact => ({ id: i.id, kind: i.kind, at: i.at, title: i.title, mover: i.mover, seconder: i.seconder, outcome: i.outcome, yes: i.yes, no: i.no, abstain: i.abstain, method: i.method, votes: read<Vote[]>(i.votes), amount: i.amount });
const SAY: [keyof Item, string][] = [["title", "what"], ["mover", "moved by"], ["seconder", "seconded by"], ["outcome", "result"], ["yes", "yes"], ["no", "no"], ["abstain", "abstaining"], ["method", "way of voting"], ["amount", "sum"], ["votes", "votes by name"]];
const plainly = (k: keyof Item, i: Item) => (k === "votes" ? read<Vote[]>(i.votes).map((v) => `${v.name} ${v.vote}`).join(", ") || "none" : k === "outcome" && i.outcome === "unclear" ? "not clear" : k === "outcome" && i.outcome === "died" ? "no second" : (i[k] ?? "not known") === "" ? "not known" : String(i[k] ?? "not known"));
const differ = (a: Item, b: Item) => SAY.filter(([k]) => a[k] !== b[k]).map(([k, w]) => ({ word: w, was: plainly(k, a), now: plainly(k, b) }));

export function addItem(ws: Workspace, meetingId: string, g: z.infer<typeof NewItem>) {
  const m = ready(ws, meetingId), w = wordsOf(ws.data, meetingId)!, at = Math.min(g.at, Math.max(0, m.seconds)), l = [...w.lines].reverse().find((x) => x.at <= at + 0.5) ?? w.lines[0]; sane(g);
  const i = ws.data.insert<Item>("item", { mover: "", seconder: "", outcome: "unclear", method: "", amount: "", votes: [], ...g, at, until: Math.max(at + 5, l?.until ?? 0), meeting_id: meetingId, words: l ? [[l.from, l.to]] : [], by_machine: 0, state: "checked", checked_by: ws.userName, checked_at: new Date().toISOString() }); ws.record("item.added", i.title, null, m.title); return { item: i };
}
function sane(g: { yes?: number | null; no?: number | null; outcome?: string; mover?: string; seconder?: string }) {
  if ((g.yes == null) !== (g.no == null)) throw new Oops(400, "Give both the yes and the no count, or leave both empty.");
  if (g.mover && g.mover === g.seconder) throw new Oops(400, "The same person can't move and second a motion.");
}
/** Changes, checks or drops an item. Once the story is out, a change needs a note for readers. */
/** Something a ready story says was wrong: readers get a line about it, and the story goes back to draft. */
function putRight(ws: Workspace, m: Meeting, s: Story, g: { item_id: string | null; was: string; is_now: string }, subject: string, notice: string | undefined, why: string) {
  if (!notice || notice.length < 10) throw new Oops(409, `${why} Write a correction for readers, so they can see what was wrong.`, "needs_notice");
  ws.data.insert("correction", { ...g, meeting_id: m.id, notice, by_name: ws.userName, printed_on: today(ws) }); ws.data.update("story", s.id, { state: "draft", ready_by: "", ready_at: null }); ws.record("correction.written", subject, null, notice);
}
export function setItem(ws: Workspace, id: string, { notice, ...g }: z.infer<typeof ItemIn>) {
  const was = ws.data.get<Item>("item", id, "That item"), m = ws.data.get<Meeting>("meeting", was.meeting_id), now = new Date().toISOString();
  return db().transaction(() => {
    const touches = SAY.some(([k]) => k in g) || "at" in g || "kind" in g, unsure = "votes" in g || touches ? [] : read<Unsure[]>(was.unsure), next: Record<string, unknown> = { ...g, unsure };
    if (g.at !== undefined) { const w = wordsOf(ws.data, m.id), l = w && [...w.lines].reverse().find((x) => x.at <= g.at! + 0.5); if (Math.abs(g.at - was.at) > 0.5 && l) { next.words = [[l.from, l.to]]; next.until = Math.max(g.at + 5, l.until); } else delete next.at; }
    if (touches && was.by_machine && !was.first) next.first = { ...factOf(was) };
    if (g.state === "checked") { next.checked_by = ws.userName; next.checked_at = now; } else if (g.state === "found" || g.state === "dropped") { next.checked_by = g.state === "dropped" ? ws.userName : ""; next.checked_at = g.state === "dropped" ? now : null; }
    const i = ws.data.update<Item>("item", id, next), changed = differ(was, i); sane({ yes: i.yes, no: i.no, mover: i.mover, seconder: i.seconder }); const s = storyOf(ws.data, m.id), out = s?.state === "ready" && read<Part[]>(s.parts).some((p) => p.items.includes(id));
    if (out && (changed.length || (i.state !== "checked" && was.state === "checked"))) {
      putRight(ws, m, s, { item_id: id, was: changed.map((c) => `${c.word}: ${c.was}`).join("; ") || was.title, is_now: changed.map((c) => `${c.word}: ${c.now}`).join("; ") || "Removed" }, i.title, notice, "The story about this meeting is marked ready.");
    }
    if (changed.length) ws.record("item.changed", i.title, changed.map((c) => `${c.word}: ${c.was}`).join("; "), changed.map((c) => `${c.word}: ${c.now}`).join("; ")); if (g.state && g.state !== was.state) ws.record(`item.${g.state === "found" ? "reopened" : g.state}`, i.title, null, m.title); return { item: i };
  })();
}

// The story

export const storyOf = (d: Scoped, meetingId: string): Story | undefined => d.list<Story>("story", { where: { meeting_id: meetingId } })[0];
const about = (d: Scoped, m: Meeting) => { const b = d.get<Body>("body", m.body_id); return { b, meeting: { body: b.name, place: b.place, heldOn: m.held_on, title: m.title, seconds: m.seconds } }; };
export function makeDraft(ws: Workspace, meetingId: string, lead?: string) {
  const m = ready(ws, meetingId), facts = itemsOf(ws.data, meetingId).filter((i) => i.state === "checked").map(factOf); if (!facts.length) throw new Oops(409, "Check at least one item first. The story uses only what you have checked.");
  const d = draft(about(ws.data, m).meeting, facts, lead), s = storyOf(ws.data, meetingId), row = { headline: d.headline, parts: d.parts.map((p) => ({ ...p, id: randomUUID().slice(0, 8) })), state: "draft", ready_by: "", ready_at: null }; const story = s ? ws.data.update<Story>("story", s.id, row) : ws.data.insert<Story>("story", { ...row, meeting_id: meetingId }); ws.record("story.drafted", m.title, null, `${facts.length} checked items`); return { story, troubles: troubles(ws.data, m, story) };
}
export function saveStory(ws: Workspace, meetingId: string, g: z.infer<typeof StoryIn>) {
  const m = ready(ws, meetingId), s = storyOf(ws.data, meetingId); if (!s) throw new Oops(409, "Write the draft first."); const ids = new Set(itemsOf(ws.data, meetingId).map((i) => i.id)), n = kept(ws.data, meetingId) ? read<Transcript>(kept(ws.data, meetingId)!.heard).words.length : 0;
  for (const p of g.parts) { p.items = p.items.filter((i) => ids.has(i)); if (p.quote && (p.quote.to <= p.quote.from || p.quote.to > n || p.quote.to - p.quote.from > 200)) throw new Oops(400, "That quote is not in this recording."); }
  const story = ws.data.update<Story>("story", s.id, { headline: g.headline, parts: g.parts, state: "draft", ready_by: "", ready_at: null }); if (s.state === "ready") ws.record("story.reopened", m.title); ws.record("story.edited", m.title); return { story, troubles: troubles(ws.data, m, story) };
}
/** The words of a quote, always taken from the transcript, so they can't be changed by accident. */
export function quoteText(d: Scoped, meetingId: string, q: { from: number; to: number }): string {
  const k = kept(d, meetingId); if (!k) return ""; const words = read<Transcript>(k.heard).words, w = wordsOf(d, meetingId)!, out: string[] = []; for (const l of w.lines) { if (l.to <= q.from || l.from >= q.to) continue; if (l.fixed && l.from >= q.from && l.to <= q.to) out.push(l.text); else out.push(words.slice(Math.max(l.from, q.from), Math.min(l.to, q.to)).map((x) => x[1]).join(" ")); } return out.join(" ");
}
export type Trouble = { part: string; kind: "unchecked" | "stray" | "quote" | "bare"; say: string; what: string };
/** What stands between this story and "ready". */
export function troubles(d: Scoped, m: Meeting, s: Pick<Story, "headline" | "parts">): Trouble[] {
  const items = new Map(itemsOf(d, m.id).map((i) => [i.id, i])), { b, meeting } = about(d, m), out: Trouble[] = [], when = new Date(`${m.held_on}T12:00:00Z`), base = `${b.name} ${b.place} ${m.title} ${meeting.heldOn} ${when.getUTCDate()} ${when.getUTCFullYear()} ${bodyMembers(b).map((x) => `${x.title ?? ""} ${x.name}`).join(" ")} ${Math.floor(m.seconds / 3600)} ${Math.round((m.seconds % 3600) / 60)}`;
  const known = (i: Item) => { const v = read<Vote[]>(i.votes); return `${i.title} ${i.mover} ${i.seconder} ${i.yes ?? ""} ${i.no ?? ""} ${i.abstain ?? ""} ${i.yes ?? ""}-${i.no ?? ""} ${i.amount} ${v.map((x) => x.name).join(" ")}`; }, parts = read<Part[]>(s.parts), all = [...items.values()].filter((i) => i.state === "checked").map(known).join(" ");
  for (const x of strays(s.headline, `${base} ${all}`)) out.push({ part: "headline", kind: "stray", what: x, say: `"${x}" in the headline is not in any checked item.` });
  for (const p of parts) {
    for (const id of p.items) { const i = items.get(id); if (!i || i.state !== "checked") out.push({ part: p.id, kind: "unchecked", what: id, say: i ? `This paragraph uses an item nobody has checked: ${i.title}` : "This paragraph uses an item that is gone." }); }
    if (p.quote) { if (!p.quote.who) out.push({ part: p.id, kind: "quote", what: "", say: "Say who is quoted. Listen first: the machine can't tell voices apart." }); continue; }
    const mine = p.items.length ? p.items.map((id) => items.get(id)).filter(Boolean).map((i) => known(i!)).join(" ") : all; for (const x of strays(p.text, `${base} ${mine}`)) out.push({ part: p.id, kind: "stray", what: x, say: `"${x}" is not in the item${p.items.length > 1 ? "s" : ""} behind this paragraph.` });
  }
  return out;
}
export const ReadyIn = z.object({ sure: z.array(z.object({ part: text(40), what: text(200) })).max(500).default([]) });
/** A named person says the story is right. Nothing goes out because a machine thinks so. */
export function markReady(ws: Workspace, meetingId: string, g: z.infer<typeof ReadyIn>) {
  const m = ready(ws, meetingId), s = storyOf(ws.data, meetingId); if (!s || !read<Part[]>(s.parts).length) throw new Oops(409, "There is no story yet."); if (s.state === "ready") throw new Oops(409, `${s.ready_by} has already marked this story ready.`); const t = troubles(ws.data, m, s), hard = t.find((x) => x.kind !== "stray"); if (hard) throw new Oops(409, hard.say, "not_ready");
  const open = t.filter((x) => !g.sure.some((y) => y.part === x.part && y.what === x.what)); if (open.length) throw new Oops(409, `${open[0].say} Check it, then tick it off.`, "not_ready");
  return db().transaction(() => {
    const story = ws.data.update<Story>("story", s.id, { state: "ready", ready_by: ws.userName, ready_at: new Date().toISOString() });
    // The database has just kept this version. Its words go in too, because a later change to the transcript would change its quotes.
    ws.data.update("issued", issuedOf(ws.data, meetingId).find((v) => !v.words)!.id, { words: storyText(ws.data, m) }); ws.record("story.ready", s.headline, null, t.length ? `Also vouched for: ${t.map((x) => x.what).join(", ")}` : null); return { story };
  })();
}
/** Every version that was marked ready, newest first. */
export const issuedOf = (d: Scoped, meetingId: string) => d.list<Issued>("issued", { where: { meeting_id: meetingId }, order: "ready_at", desc: true });
export const correctionsOf = (d: Scoped, meetingId: string) => d.list<Correction>("correction", { where: { meeting_id: meetingId }, desc: true });

// Search

export type Hit = { meeting: string; title: string; held_on: string; body: string; at: number; before: string; hit: string; after: string };
/** Finds words in every meeting this newsroom has. */
export function search(d: Scoped, workspaceId: string, q: string, max = 60): { hits: Hit[]; more: boolean } {
  const want = q.toLowerCase().replace(/\s+/g, " ").trim(); if (want.length < 2) return { hits: [], more: false }; const hits: Hit[] = [];
  const rows = db().prepare("select t.plain, t.heard, m.id, m.title, m.held_on, b.name body from transcript t join meeting m on m.id = t.meeting_id join body b on b.id = m.body_id where t.workspace_id = ? and instr(t.plain, ?) > 0 order by m.held_on desc limit 100").all(workspaceId, want) as { plain: string; heard: string; id: string; title: string; held_on: string; body: string }[];
  for (const r of rows) { const words = read<Transcript>(r.heard).words; let from = 0, n = 0, i = 0; for (let k = r.plain.indexOf(want); k >= 0; k = r.plain.indexOf(want, k + want.length)) { if (hits.length >= max) return { hits, more: true }; while (from < k) if (r.plain[from++] === " ") n++; i = n; const to = i + want.split(" ").length, w = (a: number, b: number) => words.slice(Math.max(0, a), b).map((x: Word) => x[1]).join(" "); hits.push({ meeting: r.id, title: r.title, held_on: r.held_on, body: r.body, at: words[i][0], before: w(i - 12, i), hit: w(i, to), after: w(to, to + 16) }); } }
  return { hits, more: false };
}
