import { AlignmentType, Document, ExternalHyperlink, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { newsDate, type Part, tallyOf } from "../engine/story.ts";
import { atMoment, clock, toVtt } from "../engine/transcript.ts";
import type { Vote } from "../engine/find.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { csv } from "../server/export.ts";
import type { Scoped } from "../server/scoped.ts";
import { type Body, type Correction, correctionsOf, type Item, itemsOf, type Meeting, quoteText, read, type Story, storyOf, wordsOf, type Issued } from "./meetings.ts";

export const outcomes: Record<Item["outcome"], string> = { passed: "Passed", failed: "Failed", tabled: "Put off", withdrawn: "Withdrawn", died: "No second", unclear: "Not clear" };
export const fileName = (m: Meeting, what: string, ext: string) => `${m.held_on} ${m.title.replace(/[^\p{L}\p{N} -]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60)} ${what}.${ext}`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

type Say = { text: string; at: number | null; quote: boolean; bullet: boolean };
/** The story's paragraphs in order, with quotes filled in from the recording. */
export function paragraphs(d: Scoped, m: Meeting, s: Pick<Story, "headline" | "parts" | "state"> | undefined = storyOf(d, m.id)): { headline: string; ready: boolean; say: Say[] } {
  if (!s) throw new Oops(409, "Write the draft first."); const at = new Map(itemsOf(d, m.id).map((i) => [i.id, i.at]));
  return { headline: s.headline, ready: s.state === "ready", say: read<Part[]>(s.parts).map((p) => (p.quote ? { text: `“${quoteText(d, m.id, p.quote).replace(/[.,;]?$/, ",")}” ${p.quote.who || "[who?]"} said.`, at: p.quote.at, quote: true, bullet: false } : { text: p.text.replace(/^•\s*/, ""), at: p.items.length === 1 ? (at.get(p.items[0]) ?? null) : null, quote: false, bullet: /^•/.test(p.text) })) };
}
const fixes = (c: Correction[]) => c.map((x) => ({ on: x.printed_on, text: x.notice }));
const banner = "DRAFT, NOT CHECKED TO THE END";

export function storyText(d: Scoped, m: Meeting, s = storyOf(d, m.id)): string {
  const p = paragraphs(d, m, s), c = fixes(correctionsOf(d, m.id)); return [...(p.ready ? [] : [banner]), p.headline, "", ...p.say.flatMap((x, i) => [`${x.bullet ? "- " : ""}${x.text}`, ...(x.bullet && p.say[i + 1]?.bullet ? [] : [""])]), ...(c.length ? ["Corrections", ...c.map((x) => `${newsDate(x.on, true)}: ${x.text}`)] : [])].join("\n").trimEnd() + "\n";
}
/** A version that was marked ready, word for word. One from before we kept the words is put together from its paragraphs. */
export const issuedText = (d: Scoped, m: Meeting, v: Issued) => v.words || `${v.headline}\n\n${paragraphs(d, m, { ...v, state: "ready" }).say.map((x) => `${x.bullet ? "- " : ""}${x.text}`).join("\n\n")}\n`;
/** Plain tags only, so it pastes cleanly into any newsroom site. */
export function storyHtml(d: Scoped, m: Meeting): string {
  const p = paragraphs(d, m), c = fixes(correctionsOf(d, m.id)), link = (x: Say) => { const u = m.link && x.at !== null ? atMoment(m.link, x.at) : ""; return u ? ` <a href="${esc(u)}">Hear it at ${clock(x.at!)}</a>` : ""; }, out: string[] = []; let list = false;
  for (const x of p.say) { if (x.bullet !== list) out.push(x.bullet ? "<ul>" : "</ul>"); list = x.bullet; out.push(x.bullet ? `<li>${esc(x.text)}${link(x)}</li>` : `<p>${esc(x.text)}${link(x)}</p>`); } if (list) out.push("</ul>");
  return [...(p.ready ? [] : [`<!-- ${banner} -->`]), `<h1>${esc(p.headline)}</h1>`, ...out, ...(c.length ? ["<h2>Corrections</h2>", ...c.map((x) => `<p>${esc(newsDate(x.on, true))}: ${esc(x.text)}</p>`)] : [])].join("\n") + "\n";
}
export async function storyDocx(d: Scoped, m: Meeting): Promise<Uint8Array> {
  const p = paragraphs(d, m), c = fixes(correctionsOf(d, m.id)), run = (text: string) => new TextRun({ text }), link = (x: Say) => { const u = m.link && x.at !== null ? atMoment(m.link, x.at) : ""; return u ? [run(" "), new ExternalHyperlink({ link: u, children: [new TextRun({ text: `Hear it at ${clock(x.at!)}`, style: "Hyperlink" })] })] : []; };
  const doc = new Document({ creator: "", lastModifiedBy: "", title: p.headline, styles: { default: { document: { run: { font: "Georgia", size: 24 }, paragraph: { spacing: { after: 200, line: 300 } } } } }, sections: [{ children: [
    ...(p.ready ? [] : [new Paragraph({ alignment: AlignmentType.LEFT, children: [new TextRun({ text: banner, bold: true })] })]), new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run(p.headline)] }),
    ...p.say.map((x) => new Paragraph({ children: [run(x.text), ...link(x)], ...(x.bullet ? { bullet: { level: 0 } } : {}) })),
    ...(c.length ? [new Paragraph({ heading: HeadingLevel.HEADING_2, children: [run("Corrections")] }), ...c.map((x) => new Paragraph({ children: [run(`${newsDate(x.on, true)}: ${x.text}`)] }))] : []),
  ] }] }); return new Uint8Array(await Packer.toBuffer(doc));
}

export type VoteRow = Item & { body: string; body_id: string; held_on: string; meeting: string; link: string };
/** Checked votes from every meeting, newest first. */
export function voteRows(workspaceId: string, { body = "", who = "", q = "", meeting = "", limit = 1000 }: { body?: string; who?: string; q?: string; meeting?: string; limit?: number } = {}): VoteRow[] {
  const rows = db().prepare(`select i.*, b.name body, b.id body_id, m.held_on, m.title meeting, m.link from item i join meeting m on m.id = i.meeting_id join body b on b.id = m.body_id
    where i.workspace_id = ? and i.kind = 'vote' and i.state = 'checked' and (? = '' or b.id = ?) and (? = '' or m.id = ?) order by m.held_on desc, m.id, i.at limit 20000`).all(workspaceId, body, body, meeting, meeting) as VoteRow[], w = who.toLowerCase(), s = q.toLowerCase();
  return rows.filter((r) => (!w || [r.mover, r.seconder, ...read<Vote[]>(r.votes).map((v) => v.name)].some((n) => n.toLowerCase() === w)) && (!s || `${r.title} ${r.agenda_item}`.toLowerCase().includes(s))).slice(0, limit);
}
export const votesCsv = (rows: VoteRow[]) => csv(["date", "body", "meeting", "time", "motion", "moved_by", "seconded_by", "result", "yes", "no", "abstain", "way_of_voting", "voted_yes", "voted_no", "abstained", "sum", "agenda_item", "link", "checked_by", "checked_at"], rows.map((r) => {
  const v = read<Vote[]>(r.votes), by = (k: Vote["vote"]) => v.filter((x) => x.vote === k).map((x) => x.name).join("; ");
  return { date: r.held_on, body: r.body, meeting: r.meeting, time: clock(r.at), motion: r.title, moved_by: r.mover, seconded_by: r.seconder, result: outcomes[r.outcome], yes: r.yes, no: r.no, abstain: r.abstain, way_of_voting: r.method, voted_yes: by("yes"), voted_no: by("no"), abstained: by("abstain"), sum: r.amount, agenda_item: r.agenda_item, link: r.link ? atMoment(r.link, r.at) : "", checked_by: r.checked_by, checked_at: r.checked_at };
}));
export function captions(d: Scoped, m: Meeting): string { const w = wordsOf(d, m.id); if (!w) throw new Oops(409, "This meeting has no words yet."); return toVtt(w.t, w.lines); }
export function transcriptText(d: Scoped, m: Meeting): string { const w = wordsOf(d, m.id); if (!w) throw new Oops(409, "This meeting has no words yet."); return `${m.title}, ${newsDate(m.held_on, true)}\nWritten down by a machine. Listen before you quote.\n\n${w.lines.map((l) => `${clock(l.at)} ${l.who ? `${l.who}: ` : ""}${l.text}`).join("\n")}\n`; }

/** What a reader with the link sees: checked votes and corrections, never the notes, the draft or anything unchecked. */
export function publicRecord(d: Scoped, m: Meeting) {
  const b = d.get<Body>("body", m.body_id); return { body: b.name, place: b.place, held_on: m.held_on, title: m.title, link: m.link, votes: itemsOf(d, m.id).filter((i) => i.kind === "vote" && i.state === "checked").map((i) => ({ id: i.id, at: i.at, time: clock(i.at), title: i.title, mover: i.mover, seconder: i.seconder, outcome: i.outcome, tally: tallyOf(i), yes: i.yes, no: i.no, abstain: i.abstain, method: i.method, votes: read<Vote[]>(i.votes) })), corrections: correctionsOf(d, m.id).map((c) => ({ on: c.printed_on, was: c.was, is_now: c.is_now, notice: c.notice })) };
}
export type PublicRecord = ReturnType<typeof publicRecord>;
