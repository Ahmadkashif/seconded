// Compares the votes Seconded finds in real meetings with the towns' official minutes.
//   node eval/score.ts <folder> [--each] [--simple] [name ...]
// The folder holds, for each meeting:
//   <name>.words.json     what src/speech/listen.ts wrote
//   <name>.minutes.json   [{"text", "mover", "seconder", "outcome", "tally": [yes, no, abstain] or null}], typed or read from the minutes
//   <name>.members.json   ["First Last", ...]
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findVotes } from "../src/engine/find.ts";
import { figures } from "../src/engine/numbers.ts";
import { asPrinted, clock, type Transcript } from "../src/engine/transcript.ts";

type Row = { text: string; mover?: string; seconder?: string; outcome?: string; tally?: [number, number, number] | null };
type Got = { at: number; words: [number, number][]; title: string; outcome: string; mover?: string; seconder?: string; yes?: number | null; no?: number | null };
const args = process.argv.slice(2), each = args.includes("--each"), simple = args.includes("--simple"), [dir, ...only] = args.filter((x) => !x.startsWith("--"));
if (!dir) { console.error("usage: node eval/score.ts <folder> [--each] [--simple] [name ...]"); process.exit(2); }
const load = (n: string, k: string) => JSON.parse(readFileSync(join(dir, `${n}.${k}.json`), "utf8")), names = only.length ? only : readdirSync(dir).filter((f) => f.endsWith(".minutes.json")).map((f) => f.slice(0, -13)).sort();

const STOP = new Set("the to a of and in for that on be is as by with it this at or an from was we motion made town council city approve approved".split(" "));
/** The words of a text that say what it is about, without their endings. */
const bag = (s: string) => new Set(figures(s).toLowerCase().replace(/[^a-z0-9$.# ]/g, " ").split(/\s+/).map((w) => w.replace(/^[$#.]+|[.,]+$/g, "").replace(/(ing|ed|es|s)$/, "")).filter((w) => w.length > 2 && !STOP.has(w)));
const surname = (s?: string) => (s ?? "").split(" ").at(-1)!, share = (a: number, b: number) => `${a} of ${b} (${b ? Math.round((100 * a) / b) : 0}%)`;

/** The simple way: every "motion" or "in favor", unless one came less than a minute before. */
function bySearch(t: Transcript): Got[] {
  const out: Got[] = []; let last = -99;
  t.words.forEach(([at], i) => { const s = t.words.slice(i, i + 3).map((x) => x[1].toLowerCase().replace(/[^a-z]/g, "")).join(" "); if (/^(motion|in favor)/.test(s) && at - last > 60) { last = at; out.push({ at, words: [[i, i + 40]], title: "", outcome: "" }); } });
  return out;
}
/** Pairs both lists in order, so that the pairs share as many telling words as they can. */
function pairUp(key: Row[], got: Got[], t: Transcript): Map<number, number> {
  const often = new Map<string, number>(); for (const k of key) for (const w of bag(k.text)) often.set(w, (often.get(w) ?? 0) + 1);
  const near = got.map((g) => bag(`${t.words.slice(Math.max(0, g.words[0][0] - 60), g.words.at(-1)![1] + 30).map((x) => x[1]).join(" ")} ${g.title}`));
  const like = (i: number, j: number) => { let s = 0, all = 0; for (const w of bag(key[i].text)) { const v = 1 / often.get(w)!; all += v; if (near[j].has(w)) s += v; } return (all ? s / all : 0) + (key[i].outcome && key[i].outcome === got[j].outcome ? 0.05 : 0) + 0.1; };
  const best = Array.from({ length: key.length + 1 }, () => new Float64Array(got.length + 1)), out = new Map<number, number>();
  for (let i = 1; i <= key.length; i++) for (let j = 1; j <= got.length; j++) best[i][j] = Math.max(best[i - 1][j], best[i][j - 1], best[i - 1][j - 1] + like(i - 1, j - 1));
  for (let i = key.length, j = got.length; i && j;) { if (best[i][j] === best[i - 1][j]) i--; else if (best[i][j] === best[i][j - 1]) j--; else { if (like(i - 1, j - 1) > 0.2) out.set(i - 1, j - 1); i--; j--; } }
  return out;
}

const T = { key: 0, found: 0, listed: 0, result: [0, 0, 0], notPassed: [0, 0, 0], mover: [0, 0, 0], seconder: [0, 0, 0], count: [0, 0, 0] }, rows: object[] = []; // [of, said, right]
const tick = (a: number[], said: boolean, right: boolean) => { a[0]++; if (said) a[1]++; if (said && right) a[2]++; };
for (const n of names) {
  const key = load(n, "minutes") as Row[], heard = load(n, "words"), t: Transcript = { words: asPrinted(heard.words), seconds: heard.seconds ?? 0 }, got: Got[] = simple ? bySearch(t) : findVotes(t, { members: (load(n, "members") as string[]).map((name) => ({ name })) }), pairs = pairUp(key, got, t), used = new Set(pairs.values());
  T.key += key.length; T.found += pairs.size; T.listed += got.length; rows.push({ name: n, minutes: Math.round(heard.words.at(-1)[0] / 60), key: key.length, found: pairs.size, listed: got.length }); if (each) console.log(`\n${n}: found ${pairs.size} of ${key.length}, listed ${got.length}`);
  key.forEach((k, i) => {
    const g = pairs.has(i) ? got[pairs.get(i)!] : null, outcome = g?.outcome === "tabled" ? "passed" : g?.outcome; // Minutes write a motion to table as a motion that passed.
    if (each) console.log(g ? `  ${clock(g.at)}  ` : "  MISSED ", k.outcome, k.tally?.join("-") ?? "", "|", k.text.slice(0, 90), g ? `\n       ${outcome} ${g.yes ?? "?"}-${g.no ?? "?"} | ${g.title.slice(0, 90)}` : ""); if (!g) return;
    if (k.outcome) { tick(T.result, outcome !== "unclear", outcome === k.outcome); if (k.outcome !== "passed") tick(T.notPassed, outcome !== "unclear", outcome === k.outcome); }
    if (k.mover) tick(T.mover, !!g.mover, surname(g.mover) === surname(k.mover)); if (k.seconder) tick(T.seconder, !!g.seconder, surname(g.seconder) === surname(k.seconder)); if (k.tally) tick(T.count, g.yes != null, g.yes === k.tally[0] && g.no === k.tally[1]);
  });
  if (each) got.forEach((g, j) => { if (!used.has(j)) console.log(`  not in the minutes: ${clock(g.at)} ${g.title.slice(0, 90)}`); });
}
if (args.includes("--json")) console.log(JSON.stringify({ ...T, each: rows }));
else {
  console.log(`\n${names.length} meetings, ${T.key} motions in the minutes\nfound            ${share(T.found, T.key)}\nlisted and real  ${share(T.found, T.listed)}`);
  if (!simple) for (const [k, label] of [["result", "result"], ["notPassed", "did not pass"], ["mover", "who moved it"], ["seconder", "who seconded"], ["count", "count"]] as const) console.log(`${label.padEnd(16)} said for ${share(T[k][1], T[k][0])}, right ${share(T[k][2], T[k][1])}`);
}
