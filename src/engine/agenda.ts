import { figures } from "./numbers.ts";
export type AgendaItem = { label: string; title: string };

const LABEL = /^\s*((?:item\s+)?(?:\d{1,3}(?:\.\d{1,2}){0,2}|[A-Z]|[IVX]{1,5}|[a-z])[.):]?(?:\s*(?:\d{1,2}[.)]|[a-zA-Z](?:[.)]|(?=\s))))?)\s+(\S.*)$/;
/** Reads a pasted agenda: one item to a line, with its number or letter. Lines without one carry on the item above. */
export function readAgenda(text: string): AgendaItem[] {
  const out: AgendaItem[] = [];
  for (const row of text.split(/\r?\n/)) {
    const r = row.replace(/\s+/g, " ").trim(); if (!r || /^page \d+/i.test(r) || r.length > 600) continue; const m = LABEL.exec(row.replace(/[•▪◦]/g, " ")); const plain = !m && /^[•▪◦*-]\s*(\S.*)$/.exec(r);
    if (m && !/^(?:a|i)$/.test(m[1]) && !/^[AI]$/.test(m[1])) out.push({ label: m[1].replace(/^item\s+/i, "").replace(/[.):]+$/, "").replace(/[.)]?\s+/, ""), title: m[2].trim() }); else if (plain) out.push({ label: "", title: plain[1] }); else if (out.length && r.length < 200 && /^[a-z(]/.test(r)) out.at(-1)!.title += ` ${r}`; else if (r.length > 5 && !/^(agenda|regular meeting|special meeting|call to order)$/i.test(r) && !/\b(20\d\d)\b.*\b(a|p)\.?m\b/i.test(r)) out.push({ label: "", title: r });
  }
  return out.slice(0, 200).map((x) => ({ ...x, title: x.title.slice(0, 300) }));
}
const DULL = new Set("the a an of and or to for in on at by with from is be as that this it we approval approve approved consider consideration discussion discuss possible action motion resolution ordinance council town city board item regarding request public hearing new old business report minutes meeting regular".split(" "));
const words = (s: string) => figures(s).toLowerCase().replace(/[^\p{L}\p{N}.-]+/gu, " ").split(" ").map((w) => w.replace(/^[.-]+|[.-]+$/g, "").replace(/(?:ing|ed|es|s)$/, "")).filter((w) => w.length > 2 && !DULL.has(w));
/** The agenda item that shares the most telling words with what was said. Null when nothing stands out. */
export function itemFor(said: string, agenda: AgendaItem[]): AgendaItem | null {
  const df = new Map<string, number>(), bags = agenda.map((a) => new Set(words(a.title))); for (const b of bags) for (const w of b) df.set(w, (df.get(w) ?? 0) + 1); const have = new Set(words(said));
  const rank = bags.map((b, i) => { let s = 0, m = 0, n = 0; for (const w of b) { const v = 1 / df.get(w)!; m += v; if (have.has(w)) { s += v; n++; } } return { i, v: n > 1 || (n === 1 && b.size === 1) ? s / Math.max(1.5, m ** 0.7) : 0 }; }).sort((a, b) => b.v - a.v);
  return rank[0] && rank[0].v > 0.45 && rank[0].v > 1.15 * (rank[1]?.v ?? 0) ? agenda[rank[0].i] : null;
}
