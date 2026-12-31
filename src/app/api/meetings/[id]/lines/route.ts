import { fixLine, LineIn } from "@/product/meetings";
import { api } from "@/server/api";
export const PATCH = api(async ({ ws, params, body }) => fixLine(ws, params.id, await body(LineIn)));
