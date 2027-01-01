import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import Database from "better-sqlite3";
import { expect, test } from "vitest";
import { askOwner } from "@/product/finished";
import { db } from "@/server/db";
import { addBody, addMeeting, items } from "../meeting";
import { join, type Person, signUp } from "./helpers";

type Kept = { headline: string; words: string; ready_by: string };
const kept = (id: string) => db().prepare("select * from issued where meeting_id = ? order by rowid").all(id) as Kept[];
const marked = (id: string) => (db().prepare("select finished_at from meeting where id = ?").get(id) as { finished_at: string | null }).finished_at;
const text = async (p: Person, id: string) => (await p.get(`/api/meetings/${id}/out?as=txt`)).text();
const ready = (p: Person, id: string) => p.ok("POST", `/api/meetings/${id}/ready`, { sure: [] });
async function drafted(p: Person, title?: string) { const id = await addMeeting(p, title); for (const i of await items(id)) await p.ok("PATCH", `/api/items/${i.id}`, { state: "checked" }); await p.ok("POST", `/api/meetings/${id}/story`, {}); return id; }
const story = (id: string) => { const s = db().prepare("select headline, parts from story where meeting_id = ?").get(id) as { headline: string; parts: string }; return { headline: s.headline, parts: JSON.parse(s.parts) as { id: string; text: string; items: string[] }[] }; };
const edit = (p: Person, id: string, more: object[] = []) => p.ok("PUT", `/api/meetings/${id}/story`, { ...story(id), parts: [...story(id).parts, ...more] });
const refused = async (p: Person, url: string) => { const r = await p.call("DELETE", url); expect([url, r.status]).toEqual([url, 403]); expect((await r.json()).error).toMatch(/Only an owner can delete it\. Ask person\d+\.$/); };

test("a member can delete a meeting and a council whose stories were never ready", async () => {
  const o = await signUp(), m = await join(o), a = await drafted(m); expect(marked(a)).toBeNull(); await m.ok("DELETE", `/api/meetings/${a}`);
  await drafted(m); await m.ok("DELETE", `/api/bodies/${await addBody(m)}`); expect(db().prepare("select count(*) n from meeting where workspace_id = ?").get(o.ws)).toEqual({ n: 0 });
});

test("once a story was ready only an owner deletes its meeting or council, also when it is a draft again", async () => {
  const o = await signUp(), m = await join(o), other = await drafted(m, "Another meeting"), id = await drafted(m), body = `/api/bodies/${await addBody(m)}`, urls = [`/api/meetings/${id}`, body];
  await ready(m, id); for (const u of urls) await refused(m, u);
  await edit(m, id); expect(story(id)).toBeTruthy(); for (const u of urls) await refused(m, u);
  expect(db().prepare("select count(*) n from meeting where workspace_id = ?").get(o.ws), "a refused council keeps all its meetings").toEqual({ n: 2 }); await m.ok("DELETE", `/api/meetings/${other}`);
  for (const u of urls) await o.ok("DELETE", u); expect(kept(id)).toEqual([]);
});

test("each ready version is kept word for word through an edit, a new draft, a correction and a change to the transcript", async () => {
  const p = await signUp(), id = await drafted(p), name = p.email.split("@")[0], printed: string[] = [], go = async () => { await ready(p, id); printed.push(await text(p, id)); };
  const heard = (JSON.parse((db().prepare("select heard from transcript where meeting_id = ?").get(id) as { heard: string }).heard) as { words: string[][] }).words, line = (await import("@/product/meetings")).wordsOf((await import("@/server/scoped")).scoped(p.ws), id)!.lines[0];
  await edit(p, id, [{ id: "q1", text: "x", items: [], quote: { from: line.from, to: line.to, at: 1, who: "Ruth Castellan" } }]); await go(); expect(printed[0]).toContain(heard[line.from][1]);
  await p.ok("PATCH", `/api/meetings/${id}/lines`, { from: line.from, text: "Other words now.", notice: "We misquoted the mayor here." }); expect(await text(p, id)).toContain("Other words now"); expect(kept(id)[0].words).toBe(printed[0]);
  await p.ok("PUT", `/api/meetings/${id}/story`, { ...story(id), headline: "Council votes on the parking fine" }); await go(); // an edit
  await p.ok("POST", `/api/meetings/${id}/story`, {}); await go(); // a new draft
  const fine = (await items(id)).find((i) => /parking fine/.test(i.title))!; await p.ok("PATCH", `/api/items/${fine.id}`, { yes: 1, no: 4, notice: "We printed the wrong count on the parking fine." }); await p.ok("POST", `/api/meetings/${id}/story`, {}); await go(); // a correction
  expect(new Set(printed).size).toBe(4); expect(printed.join()).not.toContain("DRAFT"); expect(kept(id).map((v) => v.words)).toEqual(printed); expect(kept(id).map((v) => v.ready_by)).toEqual([name, name, name, name]); expect(kept(id)[3].words).toContain("We printed the wrong count");
});

test("a line that a ready story quotes is put right only with a correction, and the story goes back to draft", async () => {
  const p = await signUp(), id = await drafted(p), name = p.email.split("@")[0], lines = (await import("@/product/meetings")).wordsOf((await import("@/server/scoped")).scoped(p.ws), id)!.lines, [quoted, cut, free] = [lines[0], lines[1], lines[2]], state = () => db().prepare("select state, ready_by from story where meeting_id = ?").get(id), notes = () => db().prepare("select item_id, was, is_now, notice, by_name from correction where meeting_id = ?").all(id), fix = (from: number, g: object) => p.call("PATCH", `/api/meetings/${id}/lines`, { from, ...g });
  // One line is quoted whole, and one is cut to its first two words.
  await edit(p, id, [{ id: "q1", text: "x", items: [], quote: { from: quoted.from, to: quoted.to, at: 1, who: "Ruth Castellan" } }, { id: "q2", text: "x", items: [], quote: { from: cut.from, to: cut.from + 2, at: 2, who: "Dale Huffner" } }]); await ready(p, id); const printed = await text(p, id);
  // Lines that change nothing in the story are free, and so is saving the same words again.
  for (const [from, to] of [[free.from, "Nobody quoted this."], [cut.from, `${cut.text} And more.`], [quoted.from, quoted.text]] as const) { const r = await fix(from, { text: to }); expect(r.status).toBe(200); expect((await r.json()).corrected).toBe(false); }
  expect(await text(p, id)).toBe(printed); expect(state()).toEqual({ state: "ready", ready_by: name }); expect(notes()).toEqual([]);
  // The quoted line: refused without a line for readers, and then nothing at all has changed.
  const history = () => db().prepare("select count(*) n from audit where workspace_id = ?").get(p.ws), had = history();
  for (const notice of [undefined, "Oops"]) { const r = await fix(quoted.from, { text: "What was really said.", notice }); expect(r.status).toBe(409); expect((await r.json()).error).toMatch(/quotes this line\. Write a correction for readers/); }
  expect(await text(p, id)).toBe(printed); expect(await (await p.get(`/api/meetings/${id}/out?as=words`)).text()).not.toContain("What was really said"); expect(history()).toEqual(had); expect(state()).toEqual({ state: "ready", ready_by: name });
  const r = await p.ok("PATCH", `/api/meetings/${id}/lines`, { from: quoted.from, text: "What was really said.", notice: "We misquoted the mayor at the start." }); expect(r.corrected).toBe(true); expect(r.quotes.find((q: { id: string }) => q.id === "q1").words).toBe("What was really said.");
  expect(state()).toEqual({ state: "draft", ready_by: "" }); expect(notes()).toEqual([{ item_id: null, was: `quote: ${quoted.text.replace(/[.,;]$/, "")}`, is_now: "quote: What was really said", notice: "We misquoted the mayor at the start.", by_name: name }]);
  const now = await text(p, id); expect(now).toContain("DRAFT"); expect(now).toContain("What was really said"); expect(now).toContain("We misquoted the mayor at the start."); expect(kept(id).map((v) => v.words)).toEqual([printed]);
  // It is a draft now, so the same line can be changed again without another correction.
  expect((await fix(quoted.from, { text: "Said otherwise." })).status).toBe(200); expect(notes()).toHaveLength(1);
});

test("a story that is ready can't be marked again under another name", async () => {
  const o = await signUp(), m = await join(o), id = await drafted(o); await ready(o, id); const r = await m.post(`/api/meetings/${id}/ready`, { sure: [] }); expect(r.status).toBe(409); expect((await r.json()).error).toMatch(/^person\d+ has already marked/); expect(kept(id)).toHaveLength(1);
});

test("the refusal names every owner", async () => {
  const o = await signUp(), two = await join(o, "owner"); await join(o); expect(askOwner({ id: o.ws })).toBe(`Only an owner can delete it. Ask ${o.email.split("@")[0]} or ${two.email.split("@")[0]}.`);
});

test("an older database gets the marks, and a copy of each story that is ready now", async () => {
  const o = await signUp(), [now, edited, fixed, never] = [await drafted(o, "Ready now"), await drafted(o, "Edited since"), await drafted(o, "Put right since"), await drafted(o, "Never ready")];
  await ready(o, edited); await o.ok("PUT", `/api/meetings/${edited}/story`, { ...story(edited), headline: "Council changes its mind" });
  // Its history line would also fit "Never ready", which has the same headline, so the correction alone has to do.
  await ready(o, fixed); const fine = (await items(fixed)).find((i) => /parking fine/.test(i.title))!; await o.ok("PATCH", `/api/items/${fine.id}`, { yes: 1, no: 4, notice: "We printed the wrong count." });
  await o.ok("PUT", `/api/meetings/${never}/story`, { ...story(never), headline: "Council talks about the parking fine" }); await ready(o, now);
  const dir = mkdtempSync(path(tmpdir(), "older-")), to = path(dir, "app.db");
  try {
    await db().backup(to); const old = new Database(to); old.exec("drop trigger story_ready; drop trigger story_added_ready; drop table issued; alter table meeting drop column finished_at;");
    const rows = () => ["meeting", "story", "item", "correction", "transcript"].map((t) => (old.prepare(`select * from ${t} order by id`).all() as Record<string, unknown>[]).map(({ finished_at: _, ...r }) => r)), before = rows();
    old.exec(readFileSync("migrations/0102_finished.sql", "utf8")); expect(rows()).toEqual(before);
    expect([now, edited, fixed, never].map((id) => (old.prepare("select finished_at is not null f from meeting where id = ?").get(id) as { f: number }).f)).toEqual([1, 1, 1, 0]);
    const copies = old.prepare("select meeting_id, headline, words from issued where workspace_id = ?").all(o.ws); expect(copies).toEqual([{ meeting_id: now, headline: story(now).headline, words: "" }]); old.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
