import { type Body, BodyIn } from "@/product/meetings";
import { api } from "@/server/api";
import { assertRoom } from "@/server/plans";

export const GET = api(({ ws }) => ({ bodies: ws.data.list<Body>("body", { order: "name" }).map(({ workspace_id: _, ...b }: Body & { workspace_id?: string }) => b) }));
export const POST = api(async ({ ws, body }) => {
  const g = await body(BodyIn); assertRoom(ws.id, "bodies"); const b = ws.data.insert<Body>("body", g); ws.record("body.added", b.name, null, `${g.members.length} members`); return { body: b };
});
