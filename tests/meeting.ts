import { readFileSync } from "node:fs";
import type { Person } from "./api/helpers";
export const captions = readFileSync("src/product/sample/council-earlier.vtt", "utf8"), sound = new Uint8Array(readFileSync("public/sample/council.webm"));
export const members = ["Ruth Castellan", "Dale Huffner", "Priya Raman", "Owen Tackett", "Lorna Beasley"].map((name) => ({ name }));
export const addBody = async (p: Person, name = "SECRET-A Council") => (await p.ok("GET", "/api/bodies")).bodies.find((b: { name: string }) => b.name === name)?.id ?? (await p.ok("POST", "/api/bodies", { name, members, watch: ["rentals"], money_over: 10_000 })).body.id as string;
export const meetingForm = (body: string, g: { file?: File; words?: string; held_on?: string; title?: string; link?: string; agenda?: string }) => { const f = new FormData(); f.set("body_id", body); for (const [k, v] of Object.entries({ held_on: "2026-12-01", ...g })) f.set(k, v as string | File); return f; };
/** Adds a meeting from captions, with a council to hold it. */
export async function addMeeting(p: Person, title = "SECRET-A meeting", g: Parameters<typeof meetingForm>[1] = {}): Promise<string> { return (await p.ok("POST", "/api/meetings", meetingForm(await addBody(p), { file: new File([captions], "council.vtt"), title, link: "https://www.youtube.com/watch?v=abc123xyz00", ...g }))).meeting.id; }
export async function items(id: string) { const { db } = await import("@/server/db"); return db().prepare("select * from item where meeting_id = ? order by at").all(id) as { id: string; kind: string; title: string; state: string; at: number; outcome: string }[]; }
