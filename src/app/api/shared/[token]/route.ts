import { z } from "zod";
import { type Meeting, read } from "@/product/meetings";
import { visitor } from "@/server/api";

const Told = z.object({ text: z.string().trim().min(10, "Say what is wrong in a few words").max(1000), item: z.string().max(60).default(""), website: z.string().max(200).default("") });
/** A reader of the public record says something is wrong. The newsroom sees it on the meeting's page. */
export const POST = visitor<Meeting>("meeting", async ({ visit, body }) => {
  const g = await body(Told); if (g.website) return; // A hidden field only programs fill in.
  const told = read<{ at: string; item: string; text: string }[]>(visit.row.told); visit.update({ told: JSON.stringify([{ at: new Date().toISOString(), item: g.item, text: g.text }, ...told].slice(0, 50)) }); visit.record("A reader", "reader.wrote", visit.row.title, null, g.text);
});
