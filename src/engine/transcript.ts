import { isNumber } from "./numbers.ts";
/** What was said and when. Words keep their own time, so every fact can point at a moment in the recording. */
export type Word = [at: number, text: string];
export type Transcript = { words: Word[]; seconds: number; /** Who speaks from this word on, when the file says so. */ who?: [from: number, name: string][] };
/** One sentence or short run of words. `from` and `to` are word numbers, `to` not included. */
export type Line = { at: number; until: number; from: number; to: number; text: string; who?: string };

export class CantReadText extends Error {}

export const clock = (s: number) => { const n = Math.max(0, Math.floor(s)), h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60); return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(n % 60).padStart(2, "0")}`; };
/** "1:02:03", "62:03", "01:02:03,500" or "1h2m3s" in seconds. */
export function seconds(t: string): number | null {
  const a = /^\s*(?:(\d+):)?(\d{1,3}):(\d{2})(?:[.,](\d{1,3}))?\s*$/.exec(t); if (a) return +(a[1] ?? 0) * 3600 + +a[2] * 60 + +a[3] + +`0.${a[4] ?? 0}`;
  const b = /^\s*(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?\s*$/i.exec(t); return b && (b[1] || b[2] || b[3]) ? +(b[1] ?? 0) * 3600 + +(b[2] ?? 0) * 60 + +(b[3] ?? 0) : null;
}

/** The speech model writes "mister Abbott" and "MS. Raman". A newsroom prints Mr. and Ms. The words themselves stay as heard. */
export const asPrinted = (words: Word[]): Word[] => words.map(([at, w], i) => { const n = words[i + 1]?.[1] ?? "", name = /^[A-Z]/.test(n); return [at, name && /^mister\.?$/i.test(w) ? "Mr." : name && /^missus\.?$/i.test(w) ? "Mrs." : name && /^(MS|MR|MRS|DR)\.?$/.test(w) ? `${w[0]}${w.slice(1).replace(".", "").toLowerCase()}.` : w]; });

/** Speech to text puts a full stop at every pause. A small letter right after it means the sentence went on. */
const carriesOn = (w: Word[], i: number) => !!w[i + 1] && w[i + 1][0] - w[i][0] < 2 && /^[a-z]/.test(w[i + 1][1]) && !/^(mister|misses|okay|yes|yeah|no|aye)\b/.test(w[i + 1][1]) && /[.?]$/.test(w[i][1]);
/** "No." is short for "number" only right before a figure: "No. 12", "Ordinance No. 2027-4". After a question or before a count, "Maple? No. 3-2", it is an answer. */
const forNumber = (w: Word[], i: number) => { const before = w[i - 1]?.[1] ?? "", next = w[i + 1]?.[1] ?? ""; return w[i][1] === "No." && !/\?["')\]]*$/.test(before) && (/^[#(]?(?:[A-Z]{1,3}-?)?\d/.test(next) ? !(/[.!,]$/.test(before) && /^\d{1,2}[-–]\d{1,2}\b/.test(next)) : isNumber(next) && /^[a-z]/i.test(before) && !/[.!,]$/.test(before)); };
/** Sentences, cut at full stops, at a change of speaker and at long silences. */
export function linesOf(t: Transcript): Line[] {
  const out: Line[] = [], who = t.who ?? []; let from = 0, w = -1;
  const close = (to: number, name?: string) => { if (to > from) out.push({ at: t.words[from][0], until: 0, from, to, text: t.words.slice(from, to).map((x) => x[1]).join(" "), ...(name ? { who: name } : {}) }); from = to; };
  for (let i = 0; i < t.words.length; i++) {
    const [at, text] = t.words[i];
    if (who[w + 1]?.[0] === i) { close(i, who[w]?.[1]); w++; }
    if (i > from && at - t.words[i - 1][0] > 2.5) close(i, who[w]?.[1]);
    if ((!carriesOn(t.words, i) && /[.?!]["')\]]*$/.test(text) && !/^(Mr|Mrs|Ms|Dr|St|Jr|Sr|Rev|Hon|Lt|Sgt|Ave|Rd|vs|[A-Z])\.$/.test(text) && !forNumber(t.words, i)) || i - from >= 60) close(i + 1, who[w]?.[1]);
  }
  close(t.words.length, who[w]?.[1]);
  out.forEach((l, i) => { const last = t.words[l.to - 1][0] + 0.8, next = out[i + 1]?.at ?? (t.seconds || last); l.until = Math.max(l.at + 0.5, Math.min(last, Math.max(next, l.at + 0.5))); });
  return out;
}

type Cue = { at: number; until: number; text: string; who?: string };
const plain = (s: string) => s.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\{\\[^}]*\}/g, "").replace(/\s+/g, " ").trim();
/** A name before a colon, as Zoom and transcript services write it. */
const NAMED = /^(?:>>\s*)?([A-Z][\w.'’-]*(?: (?:[A-Z][\w.'’-]*|\([^)]*\)|of|the|de|van|von|la)){0,5}):\s+(?=\S)/;

function cuesOf(raw: string): Cue[] {
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"), out: Cue[] = [];
  if (/-->/.test(text)) {
    for (const block of text.split(/\n\s*\n/)) {
      const rows = block.split("\n"), i = rows.findIndex((r) => r.includes("-->")); if (i < 0) continue;
      const [a, b] = rows[i].split("-->"), at = seconds(a), until = seconds(b.trim().split(/\s+/)[0]); if (at === null || until === null) continue;
      const body = rows.slice(i + 1).join(" "), voice = /<v(?:\.[^ >]*)? ([^>]+)>/.exec(body)?.[1]?.trim(); let said = plain(body), who = voice; const n = NAMED.exec(said); if (n) { who ??= n[1]; said = said.slice(n[0].length); } if (said) out.push({ at, until: Math.max(until, at + 0.1), text: said, who });
    }
    return out;
  }
  // A transcript with times: "[1:02:03] Name: words", "00:12 words", or a time on a line of its own.
  let open: Cue | undefined;
  for (const row of text.split("\n")) {
    const m = /^\s*[[(]?((?:\d+:)?\d{1,3}:\d{2}(?:[.,]\d{1,3})?)[\])]?\s*(?:[-–,]\s*[[(]?(?:\d+:)?\d{1,3}:\d{2}(?:[.,]\d{1,3})?[\])]?)?\s*(.*)$/.exec(row) ?? (() => { const e = /^\s*([A-Z][^\d:]{1,50}?)\s+[[(]?((?:\d+:)?\d{1,3}:\d{2})[\])]?\s*$/.exec(row); return e ? [row, e[2], `${e[1]}: `] : null; })();
    if (m) { open = { at: seconds(m[1])!, until: 0, text: m[2].trim() }; out.push(open); } else if (open && row.trim()) open.text += ` ${row.trim()}`;
  }
  for (const c of out) { const n = NAMED.exec(`${c.text} `) ?? /^([^:]{2,50}):\s*$/.exec(c.text); if (n) { c.who = n[1]; c.text = c.text.slice(n[0].length); } c.text = plain(c.text); }
  const kept = out.filter((c) => c.text); kept.forEach((c, i) => { const n = c.text.split(" ").length; c.until = Math.min(kept[i + 1]?.at ?? Infinity, c.at + Math.max(1, n * 0.4)); if (c.until <= c.at) c.until = c.at + 0.5; }); return kept;
}

/** Reads captions (.vtt, .srt) or a transcript with times. Captions that roll, as YouTube's do, repeat words; those are dropped. */
export function readText(raw: string): Transcript {
  const cues = cuesOf(raw).sort((a, b) => a.at - b.at); if (!cues.length) throw new CantReadText("We found no times in that text. Each line needs one, like 0:12:30, so that every vote can point at its moment in the recording.");
  const words: Word[] = [], who: [number, string][] = []; let end = 0;
  for (const c of cues) {
    let w = c.text.split(" "); const tail = words.slice(-40).map((x) => x[1]);
    let k = Math.min(w.length, tail.length); while (k > 0 && w.slice(0, k).join(" ") !== tail.slice(-k).join(" ")) k--; if (k > 1 || (k === 1 && w.length === 1 && c.at < end + 0.3)) w = w.slice(k);
    if (c.who && who.at(-1)?.[1] !== c.who && w.length) who.push([words.length, c.who]);
    const step = (c.until - c.at) / Math.max(1, w.length); w.forEach((x, i) => words.push([+(c.at + i * step).toFixed(2), x])); end = Math.max(end, c.until);
  }
  if (words.length < 20) throw new CantReadText("That file has almost no words in it.");
  for (let i = 1; i < words.length; i++) if (words[i][0] < words[i - 1][0]) words[i][0] = words[i - 1][0];
  return { words, seconds: Math.ceil(end), ...(who.length ? { who } : {}) };
}

/** Captions for the recording, for people who can't hear it. */
export function toVtt(t: Transcript, lines: (Line & { fixed?: string })[] = linesOf(t)): string {
  const stamp = (s: number) => new Date(Math.round(s * 1000)).toISOString().slice(11, 23), out: string[] = ["WEBVTT", ""];
  const clean = (s: string) => s.replace(/-->/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
  for (const l of lines) if (l.fixed) { const w = l.text.split(/\s+/), n = Math.ceil(w.length / 14), step = (l.until - l.at) / n; for (let k = 0; k < n; k++) out.push(`${stamp(l.at + k * step)} --> ${stamp(l.at + (k + 1) * step)}`, clean(`${l.who && !k ? `${l.who}: ` : ""}${w.slice(k * 14, k * 14 + 14).join(" ")}`), ""); } else for (let i = l.from; i < l.to; i += 14) { const to = Math.min(l.to, i + 14), end = to < l.to ? t.words[to][0] : l.until; out.push(`${stamp(t.words[i][0])} --> ${stamp(Math.max(end, t.words[i][0] + 0.3))}`, clean(`${l.who && i === l.from ? `${l.who}: ` : ""}${t.words.slice(i, to).map((w) => w[1]).join(" ")}`), ""); }
  return out.join("\n");
}
/** The address of the recording at a moment, for the hosts that can do that. */
export function atMoment(url: string, s: number): string {
  try {
    const u = new URL(url), n = Math.max(0, Math.floor(s)); if (!/^https?:$/.test(u.protocol)) return "";
    if (/(^|\.)youtube\.com$|^youtu\.be$/.test(u.hostname)) u.searchParams.set("t", `${n}s`);
    else if (/(^|\.)vimeo\.com$/.test(u.hostname)) u.hash = `t=${n}s`;
    else if (/(^|\.)archive\.org$/.test(u.hostname)) u.searchParams.set("start", `${n}`);
    else if (/\.(mp4|mp3|m4a|webm|ogg|wav)$/i.test(u.pathname)) u.hash = `t=${n}`;
    return u.href;
  } catch { return ""; }
}
