import { z } from "zod";
import { makeDraft, saveStory, StoryIn } from "@/product/meetings";
import { api } from "@/server/api";
export const POST = api(async ({ ws, params, body }) => makeDraft(ws, params.id, (await body(z.object({ lead: z.string().max(60).optional() }))).lead));
export const PUT = api(async ({ ws, params, body }) => saveStory(ws, params.id, await body(StoryIn)));
