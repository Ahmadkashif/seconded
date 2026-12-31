import { addItem, NewItem } from "@/product/meetings";
import { api } from "@/server/api";
export const POST = api(async ({ ws, params, body }) => addItem(ws, params.id, await body(NewItem)));
