import { search } from "@/product/meetings";
import { api } from "@/server/api";
export const GET = api(({ ws, req }) => search(ws.data, ws.id, (new URL(req.url).searchParams.get("q") ?? "").slice(0, 200)));
