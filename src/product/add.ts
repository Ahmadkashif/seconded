import type { z } from "zod";
import { readAgenda } from "../engine/agenda.ts";
import { CantReadText, readText, type Transcript } from "../engine/transcript.ts";
import { Oops } from "../server/errors.ts";
import { deleteFile, getFile, saveFile } from "../server/files.ts";
import { assertRoom } from "../server/plans.ts";
import type { Workspace } from "../server/workspace.ts";
import { canListen, kick, lengthOf } from "./listen.ts";
import { type Body, type Meeting, type MeetingIn, take } from "./meetings.ts";

const SOUND = ["audio/ogg", "audio/ogg; codecs=opus", "audio/opus", "audio/mpeg", "audio/wav", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/flac", "audio/webm", "video/webm", "video/mp4", "video/quicktime", "video/ogg", "application/ogg", "video/matroska", "video/x-matroska"];
const LONGEST = 10 * 3600;
const nameFor = (b: Body, given: string) => given || `${b.name} meeting`;

function readWords(s: string): Transcript {
  try { return readText(s); } catch (e) { if (e instanceof CantReadText) throw new Oops(415, e.message); throw e; }
}
/** Adds a meeting from a recording, a captions file or pasted text. */
export async function addMeeting(ws: Workspace, g: z.infer<typeof MeetingIn>, file: File | null, pasted: string): Promise<Meeting> {
  const b = ws.data.get<Body>("body", g.body_id, "That council or board"), row = { body_id: b.id, held_on: g.held_on, title: nameFor(b, g.title), link: g.link, agenda: readAgenda(g.agenda), added_by: ws.userName };
  if (g.held_on > new Date(Date.now() + 36 * 3600_000).toISOString().slice(0, 10)) throw new Oops(400, "That day has not come yet. Choose the day the meeting was held.");
  if (!file?.size && !pasted.trim()) throw new Oops(400, "Add a recording, a captions file, or paste the transcript.");
  const isText = !file?.size || /\.(vtt|srt|txt|sbv|csv)$/i.test(file.name) || /^text\//.test(file.type);
  if (isText) {
    if (file && file.size > 8e6) throw new Oops(413, "That transcript is over 8 MB. A meeting's captions are far smaller."); const t = readWords(file?.size ? new TextDecoder().decode(await file.arrayBuffer()) : pasted), m = ws.data.insert<Meeting>("meeting", { ...row, source: "text", state: "waiting" });
    take(ws.data, m.id, t); ws.record("meeting.added", m.title, null, `${b.name}, ${g.held_on}`); return ws.data.get<Meeting>("meeting", m.id);
  }
  if (!canListen()) throw new Oops(503, "This server can't read recordings yet: the speech model is not there. Captions and transcripts work.", "no_model");
  assertRoom(ws.id, "hours", { adding: 0.02 }); const f = await saveFile(ws.id, ws.userId, file!, SOUND);
  try {
    const seconds = await lengthOf(getFile(ws.id, f.id).path); if (seconds > LONGEST) throw new Oops(413, "That recording is over 10 hours. Cut it into parts first."); if (seconds < 5) throw new Oops(415, "That recording is shorter than 5 seconds."); assertRoom(ws.id, "hours", { adding: seconds / 3600 });
    const m = ws.data.insert<Meeting>("meeting", { ...row, source: "audio", audio_id: f.id, audio_type: f.type, seconds, state: "waiting" }); ws.data.insert("heard", { seconds }); ws.record("meeting.added", m.title, null, `${b.name}, ${g.held_on}`); kick(); return m;
  } catch (e) { deleteFile(ws.id, f.id); throw e; }
}
export function retry(ws: Workspace, id: string) {
  const m = ws.data.get<Meeting>("meeting", id, "That meeting"); if (m.state !== "failed" || m.source !== "audio") throw new Oops(409, "This meeting does not need another try."); ws.data.update("meeting", id, { state: "waiting", tries: 0, progress: 0, problem: "" }); kick();
}
