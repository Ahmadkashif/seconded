import { type Body, BodyIn, look, type Meeting, removeBody } from "@/product/meetings";
import { api } from "@/server/api";

/** New members, words or sums change what we look for, so meetings are read again. What people checked stays. */
export const PATCH = api(async ({ ws, params, body }) => {
  const g = await body(BodyIn.partial()), was = ws.data.get<Body>("body", params.id, "That council or board"), given = Object.fromEntries(Object.entries(g).filter(([, v]) => v !== undefined)), b = ws.data.update<Body>("body", params.id, given);
  const looks = (["members", "watch", "money_over"] as const).filter((k) => was[k] !== b[k]); if (looks.length) for (const m of ws.data.list<Meeting>("meeting", { where: { body_id: b.id, state: "ready" } })) look(ws.data, m.id);
  const say = (x: Body) => `${x.name}, ${x.place || "no place"}, members: ${(JSON.parse(x.members) as { name: string }[]).map((m) => m.name).join(", ") || "none"}, words: ${(JSON.parse(x.watch) as string[]).join(", ") || "none"}, sums from $${x.money_over}`; if (say(was) !== say(b)) ws.record("body.changed", b.name, say(was), say(b)); return { body: b };
});
export const DELETE = api(({ ws, params }) => removeBody(ws, params.id));
