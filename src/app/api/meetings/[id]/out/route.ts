import type { Meeting } from "@/product/meetings";
import { captions, fileName, storyDocx, storyHtml, storyText, transcriptText, voteRows, votesCsv } from "@/product/out";
import { api, download } from "@/server/api";
import { Oops } from "@/server/errors";

/** ?as=docx, html, txt, votes, words or vtt */
export const GET = api(async ({ ws, req, params }) => {
  const m = ws.data.get<Meeting>("meeting", params.id, "That meeting"), as = new URL(req.url).searchParams.get("as");
  switch (as) {
    case "docx": return download(new Uint8Array(await storyDocx(ws.data, m)), fileName(m, "story", "docx"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    case "html": return download(storyHtml(ws.data, m), fileName(m, "story", "html"), "text/html; charset=utf-8");
    case "txt": return download(storyText(ws.data, m), fileName(m, "story", "txt"), "text/plain; charset=utf-8");
    case "votes": return download(votesCsv(voteRows(ws.id, { meeting: m.id })), fileName(m, "votes", "csv"), "text/csv; charset=utf-8");
    case "words": return download(transcriptText(ws.data, m), fileName(m, "transcript", "txt"), "text/plain; charset=utf-8");
    case "vtt": return download(captions(ws.data, m), fileName(m, "captions", "vtt"), "text/vtt; charset=utf-8");
  }
  throw new Oops(400, "Choose docx, html, txt, votes, words or vtt.");
});
