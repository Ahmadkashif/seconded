import { itemsOf, type Meeting, MeetingChange, removeMeeting, setMeeting } from "@/product/meetings";
import { kick, stopListening } from "@/product/listen";
import { api } from "@/server/api";

export const GET = api(({ ws, params }) => {
  const { workspace_id: _, audio_id, ...m } = ws.data.get<Meeting>("meeting", params.id, "That meeting"); if (m.state === "waiting" || m.state === "listening") kick(); return { meeting: { ...m, audio: !!audio_id }, items: itemsOf(ws.data, params.id).length };
});
export const PATCH = api(async ({ ws, params, body }) => { const { meeting } = setMeeting(ws, params.id, await body(MeetingChange)); return { meeting: { id: meeting.id, title: meeting.title, held_on: meeting.held_on, link: meeting.link } }; });
export const DELETE = api(({ ws, params }) => { removeMeeting(ws, params.id); stopListening(params.id); });
