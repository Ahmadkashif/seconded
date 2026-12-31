import { strFromU8, unzipSync } from "fflate";
import { expect, test } from "vitest";
import { settled } from "@/product/listen";
import { db } from "@/server/db";
import { addBody, addMeeting, captions, items, meetingForm, sound } from "../meeting";
import { type Person, signUp } from "./helpers";

const text = async (p: Person, id: string, as: string) => { const r = await p.get(`/api/meetings/${id}/out?as=${as}`); expect(r.status, as).toBe(200); return as === "docx" ? strFromU8(unzipSync(new Uint8Array(await r.arrayBuffer()))["word/document.xml"]).replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "") : r.text(); };
const check = async (p: Person, id: string) => { for (const i of await items(id)) await p.ok("PATCH", `/api/items/${i.id}`, { state: "checked" }); };

test("from captions to a story that is ready, in every kind of file", async () => {
  const p = await signUp("Courier"), id = await addMeeting(p, "December meeting"), found = await items(id);
  expect(found.filter((i) => i.kind === "vote").map((i) => [i.title, i.outcome])).toEqual([["Approve the minutes of our last meeting", "passed"], ["Buy the fire engine for $612,000, to be paid over eight years", "passed"], ["Raise the parking fine downtown from $15 to $40", "failed"], ["Adjourn", "passed"]]);
  expect((await p.post(`/api/meetings/${id}/story`, {})).status, "nothing is checked yet").toBe(409); await check(p, id);
  const { story, troubles } = await p.ok("POST", `/api/meetings/${id}/story`, {}); expect(troubles).toEqual([]); expect(story.headline).toMatch(/parking fine/);
  expect(await text(p, id, "txt")).toMatch(/^DRAFT, NOT CHECKED/); await p.ok("POST", `/api/meetings/${id}/ready`, { seen: [] });
  for (const as of ["txt", "html", "docx"]) { const t = await text(p, id, as); expect(t, as).not.toContain("DRAFT"); expect(t, as).toContain("A motion to raise the parking fine downtown from $15 to $40 failed 2-3"); expect(t, as).toContain("Dale Huffner"); }
  expect(await text(p, id, "html")).toMatch(/href="https:\/\/www\.youtube\.com\/watch\?v=abc123xyz00&amp;t=\d+s?"/);
  const csv = await text(p, id, "votes"); expect(csv.trim().split("\n")).toHaveLength(5); expect(csv).toMatch(/Raise the parking fine.*Failed,2,3/);
  expect(await text(p, id, "vtt")).toMatch(/^WEBVTT\n/); expect(await text(p, id, "words")).toContain("fire engine"); expect((await p.get(`/api/meetings/${id}/out?as=exe`)).status).toBe(400);
});

test("another lead, a changed paragraph, a stray name and a quote", async () => {
  const p = await signUp("Courier"), id = await addMeeting(p); await check(p, id); const fire = (await items(id)).find((i) => /fire engine/.test(i.title) && i.kind === "vote")!;
  const { story } = await p.ok("POST", `/api/meetings/${id}/story`, { lead: fire.id }); expect(story.headline).toMatch(/fire engine/); const parts = JSON.parse(story.parts);
  const put = (more: object[]) => p.ok("PUT", `/api/meetings/${id}/story`, { headline: story.headline, parts: [...parts, ...more] });
  const stray = await put([{ id: "x1", text: "Walter Pembroke spoke for 45 minutes.", items: [] }]); expect(stray.troubles.map((t: { kind: string }) => t.kind)).toContain("stray"); expect(JSON.stringify(stray.troubles)).toMatch(/Pembroke/);
  expect((await p.post(`/api/meetings/${id}/ready`, { seen: [] })).status, "someone has to look first").toBe(409);
  const quote = await put([{ id: "q1", text: "x", items: [], quote: { from: 0, to: 4, at: 1, who: "Ruth Castellan" } }]); expect(quote.troubles.filter((t: { kind: string }) => t.kind === "quote")).toEqual([]); const said = JSON.parse((db().prepare("select heard from transcript where meeting_id = ?").get(id) as { heard: string }).heard).words.slice(0, 4).map((w: string[]) => w[1]).join(" "); expect(await text(p, id, "txt")).toContain(`“${said.replace(/[.,;]?$/, ",")}” Ruth Castellan said.`);
  expect((await p.call("PUT", `/api/meetings/${id}/story`, { headline: "Quote from nowhere", parts: [{ id: "q", text: "x", items: [], quote: { from: 5, to: 99999, at: 1, who: "" } }] })).status).toBe(400);
});

test("a vote put right after the story is ready needs a line for readers", async () => {
  const p = await signUp("Courier"), id = await addMeeting(p); await check(p, id); await p.ok("POST", `/api/meetings/${id}/story`, {}); await p.ok("POST", `/api/meetings/${id}/ready`, { seen: [] }); const fine = (await items(id)).find((i) => /parking fine/.test(i.title))!;
  const no = await p.call("PATCH", `/api/items/${fine.id}`, { yes: 1, no: 4 }); expect([no.status, (await no.json()).code]).toEqual([409, "needs_notice"]);
  await p.ok("PATCH", `/api/items/${fine.id}`, { yes: 1, no: 4, notice: "We printed the wrong count on the parking fine. It was 1-4." }); expect(await text(p, id, "txt")).toMatch(/DRAFT[\s\S]*Corrections[\s\S]*It was 1-4\./);
});

test("each thing a person can do to an item", async () => {
  const p = await signUp("Courier"), id = await addMeeting(p), [first] = await items(id), set = (g: object) => p.call("PATCH", `/api/items/${first.id}`, g), now = () => db().prepare("select * from item where id = ?").get(first.id) as Record<string, unknown>;
  for (const outcome of ["passed", "failed", "tabled", "withdrawn", "died", "unclear"]) { expect((await set({ outcome })).status).toBe(200); expect(now().outcome).toBe(outcome); }
  for (const method of ["voice", "roll call", "no objection", "hands", ""]) expect((await set({ method })).status).toBe(200);
  await p.ok("PATCH", `/api/items/${first.id}`, { state: "dropped" }); expect(now().state).toBe("dropped"); await p.ok("PATCH", `/api/items/${first.id}`, { state: "found" }); expect(now().state).toBe("found");
  expect((await set({ yes: 3 })).status, "a count needs both sides").toBe(400); expect((await set({ mover: "Dale Huffner", seconder: "Dale Huffner" })).status).toBe(400); expect((await set({ mover: "Dale Huffner", votes: [{ name: "Dale Huffner", vote: "yes" }] })).status).toBe(200);
  const { item } = await p.ok("POST", `/api/meetings/${id}/items`, { kind: "vote", at: 30, title: "Thank the clerk" }); expect(item).toMatchObject({ state: "checked", by_machine: 0 });
  await p.ok("POST", `/api/meetings/${id}/again`); const after = await items(id); expect(after.filter((i) => i.id === item.id || i.id === first.id)).toHaveLength(2); expect(new Set(after.map((i) => `${i.kind}${i.at}`)).size, "nothing twice").toBe(after.length);
});

test("a line put right shows everywhere, and going back removes it", async () => {
  const p = await signUp("Courier"), id = await addMeeting(p), fix = (t: string) => p.ok("PATCH", `/api/meetings/${id}/lines`, { from: 0, text: t }); await fix("Good evening from Wexley Falls."); for (const as of ["words", "vtt"]) expect(await text(p, id, as)).toContain("Good evening from Wexley Falls."); await fix(""); expect(await text(p, id, "words")).not.toContain("from Wexley Falls.");
});

test("new members or words to listen for change the list, and keep what was checked", async () => {
  const p = await signUp("Courier"), id = await addMeeting(p), body = (db().prepare("select id from body where workspace_id = ?").get(p.ws) as { id: string }).id, one = (await items(id))[0]; await p.ok("PATCH", `/api/items/${one.id}`, { state: "checked" });
  await p.ok("PATCH", `/api/bodies/${body}`, { watch: ["fire engine"], money_over: 0 }); const now = await items(id); expect(now.some((i) => i.kind === "money")).toBe(false); expect(now.find((i) => i.id === one.id)?.state).toBe("checked"); expect(now.some((i) => i.kind === "watch")).toBe(true);
});

test("an agenda gives each vote its item", async () => {
  const p = await signUp("Courier"), id = await addMeeting(p, "With agenda", { agenda: "1. Minutes of the last meeting\n2. Fire engine purchase\n3. Downtown parking fine" }); const rows = db().prepare("select title, agenda_item from item where meeting_id = ? and kind = 'vote' order by at").all(id) as { title: string; agenda_item: string }[]; expect(rows.find((r) => /parking/.test(r.title))?.agenda_item).toBe("3. Downtown parking fine"); expect(rows.find((r) => /fire/.test(r.title))?.agenda_item).toBe("2. Fire engine purchase");
});

test("a recording is written down, played in parts, and goes when it is deleted", async () => {
  const p = await signUp("Courier"), id = await addMeeting(p, "Recorded", { file: new File([sound], "council.webm") }); await settled(); const { meeting } = await p.ok("GET", `/api/meetings/${id}`); expect(meeting).toMatchObject({ state: "ready", audio: true, source: "audio" }); expect((await items(id))[0].title).toBe("Approve the agenda");
  const { Browser } = await import("./helpers"); expect((await new Browser().get(`/api/meetings/${id}/audio`)).status).toBe(401); const whole = await p.get(`/api/meetings/${id}/audio`); expect([whole.status, (await whole.arrayBuffer()).byteLength]).toEqual([200, sound.length]);
  await p.ok("DELETE", `/api/meetings/${id}`); expect(db().prepare("select count(*) n from file where workspace_id = ?").get(p.ws)).toEqual({ n: 0 }); expect((await p.get(`/api/meetings/${id}`)).status).toBe(404);
});

test("a recording we can't use says why, and can be tried again", async () => {
  const p = await signUp("Courier"); process.env.SPEECH_THREADS = "bad"; const id = await addMeeting(p, "Quiet", { file: new File([sound], "council.webm") }); await settled(); delete process.env.SPEECH_THREADS; const { meeting } = await p.ok("GET", `/api/meetings/${id}`); expect(meeting).toMatchObject({ state: "failed", problem: "There is hardly any speech in this recording." });
  await p.ok("POST", `/api/meetings/${id}/again`); await settled(); expect((await p.ok("GET", `/api/meetings/${id}`)).meeting.state).toBe("ready"); expect((await p.post(`/api/meetings/${id}/again`, {})).status).toBe(200);
});

test("pasted words, other captions, and what is refused", async () => {
  const p = await signUp("Courier"), body = await addBody(p), add = (g: Parameters<typeof meetingForm>[1]) => p.post("/api/meetings", meetingForm(body, g)), srt = "1\n00:00:01,000 --> 00:00:04,000\nI move to approve the paving contract on Elm Street for this year.\n\n2\n00:00:05,000 --> 00:00:09,000\nSecond. All in favor? Aye. Opposed? The motion carries, and we go on.";
  expect((await add({ words: captions })).status).toBe(200); expect((await add({ file: new File([srt], "a.srt") })).status).toBe(200); expect((await add({ words: "0:01 Mayor: Is there a motion to approve the agenda tonight?\n0:05 So moved.\n0:07 Second. All in favor? Aye.\n0:12 Opposed? The motion carries. Now we go on to the budget for next year." })).status).toBe(200);
  expect((await add({})).status, "nothing given").toBe(400); expect((await add({ words: captions, held_on: "2031-01-01" })).status, "a day to come").toBe(400); expect((await add({ words: captions, link: "javascript:alert(1)" })).status).toBe(400); expect((await add({ words: "No times here at all." })).status).toBe(415);
});

test("votes and words are found across meetings", async () => {
  const p = await signUp("Courier"), id = await addMeeting(p); await check(p, id); const csv = async (q: string) => (await (await p.get(`/api/votes?${q}`)).text()).trim().split("\n").length - 1; expect([await csv(""), await csv("q=parking"), await csv("who=Nobody%20Here")]).toEqual([4, 1, 0]); expect(await csv("who=Dale%20Huffner")).toBeGreaterThan(0);
  expect(JSON.stringify(await p.ok("GET", "/api/search?q=fire%20engine"))).toMatch(/fire engine/i); expect(JSON.stringify(await p.ok("GET", "/api/search?q=submarine"))).not.toMatch(/fire/);
  await p.ok("DELETE", `/api/bodies/${(db().prepare("select id from body where workspace_id = ?").get(p.ws) as { id: string }).id}`); expect((await p.ok("GET", "/api/meetings")).meetings).toEqual([]);
});
