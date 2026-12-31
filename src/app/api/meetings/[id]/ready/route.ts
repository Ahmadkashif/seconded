import { markReady, ReadyIn } from "@/product/meetings";
import { api } from "@/server/api";
export const POST = api(async ({ ws, params, body }) => markReady(ws, params.id, await body(ReadyIn)));
