import { afterEach, expect, test, vi } from "vitest";
import { publicRecord } from "@/product/out";
import type { Meeting } from "@/product/meetings";
import { scoped } from "@/server/scoped";
import { db } from "@/server/db";
import { usage } from "@/server/plans";
import { addBody, addMeeting, captions, items, meetingForm } from "../meeting";
import { type Person, signUp } from "./helpers";

afterEach(() => { vi.useRealTimers(); });
const clock = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const zone = (p: Person, name: string) => p.ok("PUT", "/api/workspace/zone", { zone: name });
const next = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) + 86400_000).toISOString().slice(0, 10);

// In the first two the day in UTC is one ahead, and in the last one it is one behind.
test.each([["America/New_York", "2027-01-15T01:00:00Z", "2027-01-14"], ["America/Los_Angeles", "2027-01-15T01:00:00Z", "2027-01-14"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-15"]])("%s: a meeting is held today or before, and a correction carries today", async (name, now, day) => {
  clock(now); const p = await signUp("Courier"); await zone(p, name); const body = await addBody(p);
  const add = (held_on: string) => p.post("/api/meetings", meetingForm(body, { file: new File([captions], "a.vtt"), held_on }));
  expect((await add(next(day))).status).toBe(400); expect((await add(day)).status).toBe(200);

  const id = await addMeeting(p), move = (held_on: string) => p.call("PATCH", `/api/meetings/${id}`, { held_on });
  expect((await move(next(day))).status).toBe(400); expect((await move(day)).status).toBe(200);

  for (const i of await items(id)) await p.ok("PATCH", `/api/items/${i.id}`, { state: "checked" });
  await p.ok("POST", `/api/meetings/${id}/story`, {}); await p.ok("POST", `/api/meetings/${id}/ready`, { seen: [] }); const fine = (await items(id)).find((i) => /parking fine/.test(i.title))!;
  await p.ok("PATCH", `/api/items/${fine.id}`, { yes: 1, no: 4, notice: "We printed the wrong count on the parking fine." });
  const shown = () => publicRecord(scoped(p.ws), db().prepare("select * from meeting where id = ?").get(id) as Meeting).corrections.map((c) => c.on), story = async () => (await p.get(`/api/meetings/${id}/out?as=txt`)).text();
  expect(shown()).toEqual([day]); expect(await story()).toContain(`Jan. ${+day.slice(8)}, 2027: We printed`);

  // Readers have seen that day, so a new zone leaves it alone.
  await zone(p, name === "Asia/Tokyo" ? "America/New_York" : "Asia/Tokyo"); expect(shown()).toEqual([day]); expect(await story()).toContain(`Jan. ${+day.slice(8)}, 2027: We printed`);
});

test("the hours of a month start again at midnight there, not in UTC", async () => {
  clock("2027-02-01T02:00:00Z"); const p = await signUp("Courier"), hours = () => usage(p.ws).find((u) => u.name === "hours")!.used;
  db().prepare("insert into heard (id, workspace_id, seconds, created_at) values ('jan', ?, 7200, '2027-01-20T12:00:00.000Z'), ('dec', ?, 3600, '2027-01-01T03:00:00.000Z')").run(p.ws, p.ws);
  expect(hours(), "the evening of January 31 in New York").toBe(2);
  await zone(p, "Asia/Tokyo"); expect(hours(), "February 1 in Tokyo").toBe(0);
});

test("a link says its last day in the workspace's zone", async () => {
  clock("2027-01-15T01:00:00Z"); const p = await signUp("Courier"), id = await addMeeting(p), link = async () => (await p.ok("POST", "/api/shares", { kind: "meeting", id, do: "make", days: 10 })).link;
  expect((await link()).until).toBe("2027-01-24"); await zone(p, "Asia/Tokyo"); expect((await link()).until).toBe("2027-01-25");
});
