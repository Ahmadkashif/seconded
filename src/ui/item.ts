import type { Method, Outcome, Unsure, Vote } from "../engine/find.ts";

export type DeskItem = { id: string; kind: "vote" | "money" | "watch"; at: number; until: number; title: string; mover: string; seconder: string; outcome: Outcome; yes: number | null; no: number | null; abstain: number | null; method: Method; votes: Vote[]; amount: string; agenda_item: string; words: [number, number][]; unsure: Unsure[]; state: "found" | "checked" | "dropped"; by_machine: number; first: Partial<DeskItem> | null; checked_by: string };
export type Raw = Record<string, unknown>;
/** Rows keep lists as text in the database. */
export const readItem = (r: Raw): DeskItem => ({ ...r, votes: JSON.parse(r.votes as string), words: JSON.parse(r.words as string), unsure: JSON.parse(r.unsure as string), first: r.first ? JSON.parse(r.first as string) : null }) as DeskItem;
