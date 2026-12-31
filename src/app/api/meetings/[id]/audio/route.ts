import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import type { Meeting } from "@/product/meetings";
import { api } from "@/server/api";
import { notFound } from "@/server/errors";
import { getFile } from "@/server/files";

/** Sends the part of the recording the player asks for, so a jump to the last hour does not load the first two. */
export const GET = api(({ ws, req, params }) => {
  const m = ws.data.get<Meeting>("meeting", params.id, "That meeting"); if (!m.audio_id) throw notFound("That recording"); const f = getFile(ws.id, m.audio_id), size = f.bytes, r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  let from = 0, to = size - 1; const part = !!r && !!(r[1] || r[2]); if (part) { if (r[1]) { from = Number(r[1]); if (r[2]) to = Math.min(to, Number(r[2])); } else from = Math.max(0, size - Number(r[2])); }
  const head = { "content-type": f.type.split(";")[0], "accept-ranges": "bytes", "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-security-policy": "sandbox; default-src 'none'; media-src 'self'" }; if (from > to || from >= size) return new Response(null, { status: 416, headers: { ...head, "content-range": `bytes */${size}` } });
  return new Response(Readable.toWeb(createReadStream(f.path, { start: from, end: to })) as ReadableStream, { status: part ? 206 : 200, headers: { ...head, "content-length": String(to - from + 1), ...(part ? { "content-range": `bytes ${from}-${to}/${size}` } : {}) } });
});
