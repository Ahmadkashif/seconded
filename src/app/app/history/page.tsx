import type { Metadata } from "next";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";
import { sayDay } from "@/ui/words";
export const metadata: Metadata = { title: "History" };

const words: Record<string, string> = {
  "body.added": "added a council or board", "body.changed": "changed a council or board", "body.deleted": "deleted a council or board", "meeting.added": "added a meeting", "meeting.changed": "changed a meeting", "meeting.deleted": "deleted a meeting", "meeting.read.again": "looked for motions again in", "agenda.changed": "changed the agenda of", "line.corrected": "put words right in",
  "workspace.created": "opened the workspace", "workspace.zone": "changed the time zone to", "item.added": "added", "item.changed": "changed", "item.checked": "checked", "item.dropped": "dropped", "item.reopened": "opened again", "story.drafted": "had a draft written for", "story.edited": "edited the story of", "story.reopened": "reopened the story of", "story.ready": "marked a story ready", "correction.written": "wrote a correction about", "reader.wrote": "sent a note about", "link.made": "made a public link to a", "link.renewed": "replaced the public link to a", "link.stopped": "switched off the public link to a",
};
const cut = (v: string | null) => (v && v !== "null" ? (v.length > 240 ? `${v.slice(0, 240)}...` : v) : "nothing");
export default async function Page() {
  const ws = await pageWorkspace(), rows = history(ws.id, { count: 200 }).sort((a, b) => b.at.localeCompare(a.at)), on = new Map(rows.map((h) => [h.id, dayOf(ws, h.at)])), days = [...new Set(on.values())];
  return (
    <><h1>History</h1><p>Who changed what, newest first. This page shows the last 200 changes. The export holds all of them.</p>
      {days.map((d) => <section key={d} className="day"><h2>{sayDay(d)}</h2><ul>{rows.filter((h) => on.get(h.id) === d).map((h) => <li key={h.id}><b>{h.user_name}</b> {words[h.action] ?? h.action.replace(/[._]/g, " ")}{h.subject && `: ${h.subject}`}{[h.before, h.after].some((v) => v && v !== "null") && <small>{h.before && h.before !== "null" ? `From ${cut(h.before)} to ${cut(h.after)}` : cut(h.after)}</small>}</li>)}</ul></section>)}</>
  );
}
