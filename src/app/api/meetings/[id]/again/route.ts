import { retry } from "@/product/add";
import { lookAgain, type Meeting } from "@/product/meetings";
import { api } from "@/server/api";
/** Hears a recording again after it failed, or looks for motions again in words we have. */
export const POST = api(({ ws, params }) => (ws.data.get<Meeting>("meeting", params.id, "That meeting").state === "failed" ? retry(ws, params.id) : lookAgain(ws, params.id)));
