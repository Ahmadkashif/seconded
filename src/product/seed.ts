import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Transcript } from "../engine/transcript.ts";
import { readText } from "../engine/transcript.ts";
import type { Part } from "../engine/story.ts";
import { record } from "../server/audit.ts";
import { db } from "../server/db.ts";
import { saveFile } from "../server/files.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Workspace } from "../server/workspace.ts";
import { type Body, issuedOf, type Item, itemsOf, makeDraft, markReady, type Meeting, saveStory, setItem, take, troubles } from "./meetings.ts";

const at = (...p: string[]) => join(/* turbopackIgnore: true */ process.cwd(), ...p), day = (ago: number) => new Date(Date.now() - ago * 86400_000).toISOString().slice(0, 10);
/** Councils meet on weekday evenings, so a sample meeting never falls on a weekend. */
const evening = (ago: number) => { const wd = new Date(`${day(ago)}T12:00:00Z`).getUTCDay(); return day(ago + (wd === 0 ? 3 : wd === 6 ? 2 : wd === 5 ? 1 : 0)); };
const COUNCIL = [{ name: "Ruth Castellan", title: "Mayor" }, { name: "Dale Huffner" }, { name: "Priya Raman" }, { name: "Owen Tackett" }, { name: "Lorna Beasley" }], BOARD = [{ name: "Elaine Whitcomb", title: "Chair" }, { name: "Marcus Bell" }, { name: "Ingrid Sorensen" }, { name: "Theo Marchetti" }, { name: "Grace Okafor" }];

/** Fills a sample workspace. Used by "try it with sample data" and by `npm run seed`. Town, people, voices and events are made up. */
export async function seedSample({ id, data }: { id: string; data: Scoped }) {
  const as = (userName: string) => ({ id, workspaceId: id, userId: null, userName, data, record: (a: string, s?: string | null, b?: unknown, c?: unknown) => record({ workspaceId: id, userId: null, userName }, a, s, b, c) }) as unknown as Workspace, joan = as("Joan Whitlock"), eli = as("Eli Brandt");
  /** Runs a step and dates its history lines in the past. */
  const on = <T>(ago: number, hour: number, f: () => T): T => { const last = (db().prepare("select max(id) n from audit").get() as { n: number | null }).n ?? 0, out = f(); db().prepare("update audit set at = ? where id > ? and workspace_id = ?").run(`${day(ago)}T${String(hour).padStart(2, "0")}:12:00.000Z`, last, id); return out; };
  const body = (name: string, members: object[], watch: string[]) => on(12, 14, () => { const b = data.insert<Body>("body", { name, place: "Wexley Falls", members, watch, money_over: 100_000 }); joan.record("body.added", name, null, `${members.length} members`); return b; });
  const council = body("Wexley Falls Town Council", COUNCIL, ["short term rentals", "library"]), school = body("Wexley Falls School Board", BOARD, ["bus"]);
  const meeting = (b: Body, ago: number, t: Transcript, row: object, who = eli) => on(ago - 1, 13, () => { const m = data.insert<Meeting>("meeting", { body_id: b.id, held_on: evening(ago), title: `${b.name} meeting`, source: "text", added_by: who.userName, state: "waiting", ...row }); take(data, m.id, t); who.record("meeting.added", m.title, null, `${b.name}, ${evening(ago)}`); return m; });
  const words = (f: string) => readFileSync(at("src/product/sample", f), "utf8"), find = (m: Meeting, re: RegExp) => itemsOf(data, m.id).find((i) => re.test(i.title)) as Item;
  const ready = (m: Meeting, ago: number) => { const { story } = makeDraft(joan, m.id); markReady(joan, m.id, { sure: troubles(data, m, story).map(({ part, what }) => ({ part, what })) }); const at = `${day(ago)}T16:12:00.000Z`; data.update("story", story.id, { ready_at: at }); data.update("issued", issuedOf(data, m.id)[0].id, { ready_at: at }); data.update("meeting", m.id, { finished_at: issuedOf(data, m.id).at(-1)!.ready_at }); };

  // Two weeks ago: everything checked, story in draft with a quote.
  const old = meeting(council, 16 - 5, readText(words("council-earlier.vtt")), {}); on(9, 15, () => { for (const i of itemsOf(data, old.id)) setItem(eli, i.id, { state: "checked" }); });
  on(9, 16, () => { const { story } = makeDraft(eli, old.id), l = data.list<{ heard: string }>("transcript", { where: { meeting_id: old.id } })[0], w = (JSON.parse(l.heard) as Transcript).words, from = w.findIndex((x) => x[1] === "Short"), to = from + 1 + w.slice(from).findIndex((x) => /\.$/.test(x[1])); saveStory(eli, old.id, { headline: story.headline, parts: [...(JSON.parse(story.parts) as Part[]), { id: "quote1", text: "quote", items: [], quote: { from, to, at: w[from][0], who: "Priya Raman" } }] }); });

  // Last week's school board: a story that went out, then had to be put right.
  const board = meeting(school, 7, readText(words("school.vtt")), {}), lunch = find(board, /lunch/i);
  on(5, 15, () => { for (const i of itemsOf(data, board.id)) setItem(eli, i.id, i.id === lunch.id ? { mover: "Theo Marchetti", seconder: "Grace Okafor", state: "checked" } : { state: "checked" }); }); on(5, 16, () => ready(board, 5));
  on(4, 13, () => setItem(joan, lunch.id, { mover: "Grace Okafor", seconder: "Theo Marchetti", notice: "An earlier version of this record had two names the wrong way round. Grace Okafor moved to put off the lunch contract, and Theo Marchetti seconded it." })); on(4, 14, () => ready(board, 4));
  db().prepare("update correction set created_at = ?, printed_on = ? where workspace_id = ?").run(`${day(4)}T13:12:00.000Z`, day(4), id);
  on(3, 13, () => { data.update("meeting", board.id, { told: [{ at: `${day(3)}T13:12:00.000Z`, item: find(board, /Lincoln/).id, text: "Will the board say which bus routes change? Thank you for printing how each member voted." }] }); record({ workspaceId: id, userId: null, userName: "A reader" }, "reader.wrote", board.title); });

  // This week's council: a recording, half checked.
  const f = await saveFile(id, null, { name: "council.webm", bytes: new Uint8Array(readFileSync(at("public/sample/council.webm"))) }, ["audio/webm", "video/webm"]), heard = JSON.parse(words("council.json")) as Transcript;
  const now = meeting(council, 2, heard, { source: "audio", audio_id: f.id, audio_type: "audio/webm", agenda: [{ label: "2", title: "Agenda" }, { label: "4", title: "Mill Street water main contract" }, { label: "5", title: "Ordinance on short term rentals, second reading" }, { label: "6", title: "Library hours" }] }, joan); data.insert("heard", { seconds: heard.seconds });
  on(1, 14, () => { setItem(eli, find(now, /approve the agenda/i).id, { mover: "Priya Raman", seconder: "Owen Tackett", state: "checked" }); setItem(eli, find(now, /^award/i).id, { title: "Award the Mill Street water main contract to Tolland Pipe and Excavating for $184,500", state: "checked" }); });
}
