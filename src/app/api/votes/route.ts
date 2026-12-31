import { voteRows, votesCsv } from "@/product/out";
import { api, download } from "@/server/api";
/** Every checked vote as a spreadsheet, with the filters of the page. */
export const GET = api(({ ws, req }) => { const p = new URL(req.url).searchParams, g = (k: string) => (p.get(k) ?? "").slice(0, 120); return download(votesCsv(voteRows(ws.id, { body: g("body"), who: g("who"), q: g("q"), limit: 20_000 })), "votes.csv", "text/csv; charset=utf-8"); });
