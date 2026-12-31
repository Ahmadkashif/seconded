export type Member = { name: string; title?: string; votes?: boolean };

/** Letters that sound alike become the same, so "Shashek" meets "Schaschek". */
const sound = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "").replace(/tsch|sch|tch|sh|ch/g, "x").replace(/ph/g, "f").replace(/gh/g, "g").replace(/wr/g, "r").replace(/kn/g, "n").replace(/ck|c(?![eiy])|q|k/g, "k").replace(/c/g, "s").replace(/z/g, "s").replace(/w/g, "v").replace(/[aeiouy]+/g, (_m, at) => (at === 0 ? "a" : "e")).replace(/h/g, "").replace(/(.)\1+/g, "$1");
function far(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
const like = (a: string, b: string) => { const x = sound(a), y = sound(b); if (!x || !y) return 0; if (a.toLowerCase() === b.toLowerCase()) return 1.05; return 1 - (0.6 * far(x, y)) / Math.max(x.length, y.length) - (0.4 * far(a.toLowerCase(), b.toLowerCase())) / Math.max(a.length, b.length); };
const HONOR = /^(mr|mrs|ms|miss|mister|misses|dr|doctor|mayor|vice|deputy|council|councilman|councilwoman|councilmember|councillor|councilor|commissioner|supervisor|alderman|alderwoman|alderperson|trustee|member|selectman|selectwoman|selectperson|director|president|chair|chairman|chairwoman|chairperson|pro|tem)$/i;
const strip = (s: string) => s.replace(/[^\p{L}\s.'’-]/gu, " ").replace(/\./g, " ").trim().split(/\s+/).filter(Boolean);

/** The ways a member may be called: full name, last name, first name. */
export function formsOf(m: Member): { text: string; full: boolean }[] {
  const w = strip(m.name).filter((x, i, a) => !(HONOR.test(x) && a.length > 1 && i === 0) && !/^(jr|sr|ii|iii)$/i.test(x)); if (!w.length) return []; const first = w.filter((x) => x.length > 1)[0];
  const small = w.findIndex((x, i) => i > 0 && /^(van|von|de|del|la|le|di|st|mac|o)$/i.test(x)), last = small > 0 ? w.slice(small).join("") : w.at(-1)!;
  const out = [{ text: w.join(""), full: true }, { text: last, full: false }]; if (w.length > 1 && first !== w.at(-1)) out.push({ text: first, full: false }, { text: first + last, full: true }); if (w.length > 2) out.push({ text: w.slice(0, -1).join(""), full: false }); return out;
}
/** Finds which member a few spoken words name. Null when nobody fits well, or two fit equally. */
export function whoIs(words: string, members: Member[]): { name: string; sure: boolean } | null {
  // A name is written with a capital, and speech to text keeps that. Typed names may not have one.
  const w = strip(words).filter((x) => /^\p{Lu}/u.test(x) || !/\p{Lu}/u.test(words)).filter((x) => !HONOR.test(x) && !/^(and|by|was|the|a|to|i|it|that|okay|so|moved|made|motion|second|seconded|councilor|for|we|have|got|is|there|all|right|yes|no|thank|you|next|do|does|can|any|well|then|this|you)$/i.test(x)).slice(0, 5); let best = 0, next = 0, who: Member | undefined;
  for (const m of members) { let top = 0; for (const f of formsOf(m)) for (let n = 1; n <= Math.min(3, w.length); n++) for (let i = 0; i + n <= w.length; i++) { const said = w.slice(i, i + n).join(""); if (said.length < 2) continue; const v = like(said, f.text) + (f.full && n > 1 ? 0.05 : 0) - i * 0.02; if (v > top) top = v; } if (top > best) { next = best; best = top; who = m; } else if (top > next) next = top; }
  if (!who || best < 0.62 || best - next < 0.04) return null; return { name: who.name, sure: best > 0.75 && best - next > 0.12 };
}
/** "Mayor Harris, will you..." : a title alone can name the one person who holds it. */
export const byTitle = (words: string, members: Member[]) => { const t = /\b(mayor|vice mayor|deputy mayor|president|chair)\b/i.exec(words)?.[1].toLowerCase(); const hit = t ? members.filter((m) => m.title?.toLowerCase() === t) : []; return hit.length === 1 ? hit[0].name : null; };
