import { ItemIn, setItem } from "@/product/meetings";
import { api } from "@/server/api";
export const PATCH = api(async ({ ws, params, body }) => setItem(ws, params.id, await body(ItemIn)));
