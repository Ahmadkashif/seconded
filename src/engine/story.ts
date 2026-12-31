import type { Method, Outcome, Vote } from "./find.ts";
import { numberAt } from "./numbers.ts";

/** What the story may say about one item. Only checked items come in here. */
export type Fact = { id: string; kind: "vote" | "money" | "watch"; at: number; title: string; mover: string; seconder: string; outcome: Outcome; yes: number | null; no: number | null; abstain: number | null; method: Method; votes: Vote[]; amount: string };
/** One paragraph. `items` are the facts it rests on. A quote keeps the words of the recording and their place in it. */
export type Part = { id: string; text: string; items: string[]; quote?: { from: number; to: number; at: number; who: string }; edited?: boolean };
export type Meeting = { body: string; place: string; heldOn: string; title: string; seconds: number };

const MONTH = ["Jan.", "Feb.", "March", "April", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."], DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** "Thursday, Feb. 6", the way most local papers write it. */
export const newsDate = (iso: string, year = false) => { const d = new Date(`${iso}T12:00:00Z`); return `${DAY[d.getUTCDay()]}, ${MONTH[d.getUTCMonth()]} ${d.getUTCDate()}${year ? `, ${d.getUTCFullYear()}` : ""}`; };
const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s), upper = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const listed = (a: string[]) => (a.length < 2 ? (a[0] ?? "") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
const the = (body: string) => (/^the /i.test(body) ? body : `The ${body}`);
export const tallyOf = (f: Pick<Fact, "yes" | "no">) => (f.yes === null || f.no === null ? "" : `${f.yes}-${f.no}`);

const HOUSE = /^(?:approve|accept|adopt|amend)(?: the| all| both| last| our)?(?: \w+){0,3} (?:agenda|minutes)\b|\bminutes (?:from|of)\b|^adjourn|^(?:enter|go|recess|convene|come out|return|reconvene)\b.*(?:closed|executive|open) session|^recess|^excuse|consent agenda$/i;
/** Business of the meeting itself, which few readers need. */
export const isHouse = (title: string) => HOUSE.test(title);
const worth = (a: string) => { const m = /\$([\d,.]+)(?: (million|billion))?/.exec(a); return m ? Number(m[1].replace(/,/g, "")) * (m[2] === "million" ? 1e6 : m[2] === "billion" ? 1e9 : 1) : 0; };
/** How much a reader is likely to care. Split and failed votes first, then money. The editor can put any item first. */
export const weight = (f: Fact) => (isHouse(f.title) ? -50 : 0) + (f.kind === "vote" ? 20 : 0) + (f.outcome === "failed" ? 14 : 0) + ((f.no ?? 0) > 0 ? 18 + (f.yes !== null && Math.abs(f.yes - f.no!) < 2 ? 6 : 0) : 0) + Math.min(24, worth(f.amount || f.title) > 0 ? 4 * Math.log10(worth(f.amount || f.title)) : 0) + (/tax|rate|clos|budget|school|zon|permit|contract|ordinance|bond|fire|water|police|housing/i.test(f.title) ? 8 : 0);

/** The motion in the newspaper's voice: "our next meeting" becomes "its next meeting", and the mover's reasons go. */
const plain = (s: string) => s.replace(/[.]+$/, "").replace(/, (?:so|because|since) (?:that )?(?:we|I|they|you)\b.*$/i, "").replace(/\bour\b/g, "its");
const did = (f: Fact) => lower(plain(f.title)), startsWithVerb = (f: Fact) => /^(?!vote on|the |a |an )[A-Z][a-z]+ /.test(f.title) || /^adjourn$/i.test(f.title);
const motion = (f: Fact) => (startsWithVerb(f) ? `motion to ${did(f)}` : `motion on ${did(f).replace(/^vote on /, "")}`);
function how(f: Fact): string { const t = tallyOf(f), a = f.abstain ? `, with ${f.abstain} abstaining` : ""; return t ? ` ${t}${a}` : ""; }
/** One plain sentence about what happened to one motion. Nothing in it that was not checked. */
export function sentence(f: Fact, body = "the council"): string {
  const b = lower(body);
  if (f.kind !== "vote") { const m = /^(?:\$[\d.,]+(?: (?:million|billion))?|[^:]{2,60}): (.+)$/.exec(f.title); return m ? `A speaker said: ${upper(m[1].replace(/[.]+$/, ""))}.` : `${upper(f.title.replace(/[.]+$/, ""))}.`; }
  switch (f.outcome) {
    case "passed": return startsWithVerb(f) ? `${upper(b)} ${tallyOf(f) ? `voted${how(f)}` : f.method === "no objection" ? "agreed without objection" : "voted"} to ${did(f)}.` : `The ${motion(f)} passed${how(f)}.`;
    case "failed": return `A ${motion(f)} failed${how(f)}.`;
    case "tabled": return /^(?:table|postpone|defer|put off|continue|delay)\b/i.test(f.title) ? `${upper(b)} ${tallyOf(f) ? `voted${how(f)}` : "agreed"} to ${did(f).replace(/^(?:table|postpone|defer|delay)\b/, "put off")}.` : `${upper(b)} put off a decision on a ${motion(f)}.`;
    case "withdrawn": return `A ${motion(f)} was withdrawn before a vote.`;
    case "died": return `A ${motion(f)} died because nobody seconded it.`;
    default: return `The recording does not make clear what happened to a ${motion(f)}.`;
  }
}
function detail(f: Fact): string {
  const s: string[] = []; if (f.mover) s.push(f.outcome === "died" || !f.seconder ? `${f.mover} made the motion.` : `${f.mover} made the motion and ${f.seconder} seconded it.`);
  const no = f.votes.filter((v) => v.vote === "no").map((v) => v.name), ab = f.votes.filter((v) => v.vote === "abstain").map((v) => v.name); if (no.length) s.push(no.length === f.no ? `${listed(no)} voted no.` : `${listed(no)} ${no.length > 1 ? "were" : "was"} among those who voted no.`); if (ab.length) s.push(`${listed(ab)} abstained.`);
  if (f.outcome === "passed" && f.yes === null && f.method === "voice") s.push("It was a voice vote and no count was read aloud."); return s.join(" ");
}

export function headline(m: Meeting, facts: Fact[]): string {
  const f = [...facts].sort((a, b) => weight(b) - weight(a))[0]; if (!f) return `${m.body} meets`; const who = m.body.replace(/^the /i, ""), t = plain(f.title), short = t.length > 80 ? t.slice(0, 80).replace(/\s\S*$/, "").replace(/(?:[\s,]+(?:for|to|of|and|or|the|a|an|in|on|with|from|by|at|that|its|be))+$/i, "") : t;
  if (f.kind !== "vote") return `${who}: ${short}`; const c = tallyOf(f) && (f.no ?? 0) > 0 ? `, ${tallyOf(f)}` : "";
  return f.outcome === "passed" && startsWithVerb(f) ? `${who} votes to ${lower(short)}${c}` : f.outcome === "failed" ? `${who} turns down motion to ${lower(short)}${c}` : `${who}: ${short}`;
}

/** Writes the draft by rule. Every paragraph names the items it rests on. */
export function draft(m: Meeting, facts: Fact[], lead?: string): { headline: string; parts: Part[] } {
  const inOrder = [...facts].sort((a, b) => a.at - b.at), ranked = [...facts].sort((a, b) => (b.id === lead ? 1e6 : weight(b)) - (a.id === lead ? 1e6 : weight(a)) || a.at - b.at), top = ranked[0], parts: Part[] = []; if (!top) return { headline: headline(m, []), parts };
  let n = 0; const add = (text: string, items: string[]) => parts.push({ id: `p${++n}`, text, items }), when = newsDate(m.heldOn), body = the(m.body), short = /council/i.test(m.body) ? "the council" : /school/i.test(m.body) ? "the board" : /board/i.test(m.body) ? "the board" : /commission/i.test(m.body) ? "the commission" : /committee/i.test(m.body) ? "the committee" : "members";
  const first = sentence(top, body); add(top.kind === "vote" && first.startsWith(body) ? first.replace(/^(.*?) (voted|agreed|put off)(?= |$)/, (_x, b, v) => `${b} ${v}`).replace(/\.$/, ` at its ${when}, meeting.`) : `${first.replace(/\.$/, "")} at the ${when}, meeting of ${lower(body)}.`, [top.id]); const d = detail(top); if (d) add(d, [top.id]);
  const rest = inOrder.filter((f) => f.id !== top.id), main = rest.filter((f) => f.kind === "vote" && !isHouse(f.title)), told = main.filter((f) => f.outcome !== "passed" || (f.no ?? 0) > 0 || worth(f.amount || f.title) >= 1000), brief = main.filter((f) => !told.includes(f));
  told.forEach((f) => { const x = detail(f); add(`${sentence(f, short)}${x ? ` ${x}` : ""}`, [f.id]); });
  if (brief.length > 1) add(`In other votes, ${short}:`, brief.map((f) => f.id)); for (const f of brief) add(brief.length > 1 ? `• ${startsWithVerb(f) ? `Voted to ${did(f)}` : upper(did(f))}${how(f) ? `,${how(f)}` : ""}.` : sentence(f, short), [f.id]);
  for (const f of rest.filter((f) => f.kind !== "vote")) add(sentence(f, short), [f.id]);
  const h = Math.floor(m.seconds / 3600), min = Math.round((m.seconds % 3600) / 60); if (m.seconds > 600) add(`The recording of the meeting runs ${[h ? `${h} hour${h > 1 ? "s" : ""}` : "", min ? `${min} minute${min > 1 ? "s" : ""}` : ""].filter(Boolean).join(" and ")}.`, []);
  return { headline: headline(m, lead ? [top] : facts), parts };
}

const COMMON = new Set("The A An In On At It He She They We I This That These Those But And Or If When While After Before Council Board Commission Committee Town City County Village School District Mayor Voting Voted Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December Jan Feb Aug Sept Oct Nov Dec No Yes Also Members Residents Mr Mrs Ms Dr For To Of By With From As His Her Their Its There Then However According Meanwhile".split(" "));
/** Names and figures in a paragraph that none of its facts hold. The editor must look at each before the story is ready. */
export function strays(text: string, known: string): string[] {
  const have = known.toLowerCase().replace(/[^\p{L}\p{N}$%.#-]+/gu, " "), has = (s: string) => ` ${have} `.includes(` ${s.toLowerCase()} `) || have.replace(/[^\p{L}\p{N}]/gu, " ").split(/\s+/).includes(s.toLowerCase()), out = new Set<string>();
  for (const m of text.matchAll(/\$?\d[\d,]*(?:\.\d+)?%?(?:-\d+)*/g)) { const s = m[0].replace(/,$/, ""), plain = s.replace(/,/g, ""); if (!known.replace(/,/g, "").match(new RegExp(`(?<![\\d.])${plain.replace(/[$.]/g, "\\$&")}(?!\\d)`))) out.add(s); }
  const w = text.split(/\s+/); w.forEach((x, i) => { const n = numberAt(w, i); if (n && !/\d/.test(x) && n.value > 1 && !numberSaid(known, n.value)) out.add(w.slice(i, n.to).join(" ").replace(/[.,;:]+$/, "")); });
  for (const m of text.matchAll(/(^|[.?!:•"“]\s*|\s)(\p{Lu}[\p{L}'’-]+(?:\s\p{Lu}[\p{L}'’-]+)*)/gu)) for (const [i, x] of m[2].split(/\s/).entries()) { const s = x.replace(/['’]s$/, ""); if (COMMON.has(s) || has(s)) continue; if (i === 0 && m[1].trim() !== "" + "" && /[.?!:•"“]/.test(m[1])) continue; if (i === 0 && m.index === 0) continue; out.add(s); }
  return [...out];
}
const numberSaid = (known: string, v: number) => new RegExp(`(?<![\\d.,])${v}(?!\\d)`).test(known.replace(/,/g, "")) || known.split(/\s+/).some((_x, i, a) => numberAt(a, i)?.value === v);
