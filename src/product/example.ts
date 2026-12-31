import { readFileSync } from "node:fs";
import { join } from "node:path";
import { findVotes, type Found } from "../engine/find.ts";
import { type Line, linesOf, type Transcript } from "../engine/transcript.ts";

export type Example = { seconds: number; lines: Pick<Line, "at" | "until" | "text">[]; votes: (Found & { id: string; cast: number[] })[] };
let made: Example | undefined;
/** The invented council meeting on the home page, read by the same code that reads a newsroom's own. `cast` says when each vote was given. */
export function example(): Example {
  if (made) return made; const t = JSON.parse(readFileSync(join(/* turbopackIgnore: true */ process.cwd(), "src/product/sample/council.json"), "utf8")) as Transcript, lines = linesOf(t), members = [{ name: "Ruth Castellan", title: "Mayor" }, ...["Dale Huffner", "Priya Raman", "Owen Tackett", "Lorna Beasley"].map((name) => ({ name }))];
  const votes = findVotes(t, { members }).map((v, i) => { const [a, b] = v.words.at(-1)!, answers = t.words.slice(v.words[0][0], b).filter((w) => /^(yes|no)\W*$/i.test(w[1])).map((w) => w[0]); void a; return { ...v, id: `v${i}`, cast: answers.length >= v.votes.length ? answers.slice(0, v.votes.length) : [] }; });
  return (made = { seconds: t.seconds, lines: lines.map(({ at, until, text }) => ({ at, until, text })), votes });
}
