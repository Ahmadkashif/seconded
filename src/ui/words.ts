import { newsDate } from "../engine/story.ts";
export { clock } from "../engine/transcript.ts";

export const sayDay = (iso: string) => newsDate(iso.slice(0, 10), true);
export const results = { passed: "Passed", failed: "Failed", tabled: "Put off", withdrawn: "Withdrawn", died: "No second", unclear: "Not clear" } as const;
export const ways = { "": "Not known", voice: "Voice vote", "roll call": "Roll call", "no objection": "No objection", hands: "Show of hands" } as const;
export const doubts = { title: "what the motion was", mover: "who moved it", seconder: "who seconded it", outcome: "how it ended", count: "the count" } as const;
export const listing = (a: string[]) => (a.length < 2 ? (a[0] ?? "") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
/** "about 12 minutes" */
export const howLong = (s: number) => { const m = Math.round(s / 60); return m < 1 ? "under a minute" : m < 60 ? `${m} minute${m > 1 ? "s" : ""}` : `${Math.floor(m / 60)} hour${m >= 120 ? "s" : ""}${m % 60 ? ` ${m % 60} min` : ""}`; };
