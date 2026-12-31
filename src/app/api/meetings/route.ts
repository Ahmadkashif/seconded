import { addMeeting } from "@/product/add";
import { type Meeting, MeetingIn } from "@/product/meetings";
import { api, form } from "@/server/api";

const show = ({ workspace_id: _, audio_id, ...m }: Meeting) => ({ ...m, audio: !!audio_id });
export const GET = api(({ ws }) => ({ meetings: ws.data.list<Meeting>("meeting", { order: "held_on", desc: true }).map(show) }));
export const POST = api(async ({ ws, req }) => {
  const f = await form(req), g = MeetingIn.parse(Object.fromEntries(["body_id", "held_on", "title", "link", "agenda"].map((k) => [k, f.get(k) ?? undefined]))), file = f.get("file"), words = f.get("words"); return { meeting: show(await addMeeting(ws, g, file instanceof File ? file : null, typeof words === "string" ? words : "")) };
});
