import type { Metadata } from "next";
import { Do } from "@/client/account-forms";
import { BodyForm } from "@/client/bodies";
import { askOwner, canDelete } from "@/product/finished";
import { type Body, bodyMembers, read } from "@/product/meetings";
import { db } from "@/server/db";
import { pageWorkspace } from "@/server/page";
import { listing } from "@/ui/words";
export const metadata: Metadata = { title: "Councils and boards" };

export default async function Page() {
  const ws = await pageWorkspace(), bodies = ws.data.list<Body>("body", { order: "name" }), n = new Map((db().prepare("select body_id id, count(*) n, count(finished_at) done from meeting where workspace_id = ? group by body_id").all(ws.id) as { id: string; n: number; done: number }[]).map((r) => [r.id, r]));
  return (
    <><h1>Councils and boards</h1>
      <ul className="bodies">{bodies.map((b) => { const m = bodyMembers(b), w = read<string[]>(b.watch), k = n.get(b.id)?.n ?? 0, done = n.get(b.id)?.done ?? 0; return (
        <li key={b.id}><h2>{b.name}</h2><p>{m.length ? `${m.length} members: ${listing(m.map((x) => x.name))}.` : "No members yet. Add them, so names are spelled right and roll calls can be read."}</p><p>{w.length ? `Listening for ${listing(w)}.` : "No words to listen for."} {b.money_over ? `Points out sums from $${b.money_over.toLocaleString("en-US")}.` : "Sums of money are switched off."}</p>
          <details><summary>Change it</summary><BodyForm body={{ id: b.id, name: b.name, place: b.place, members: m, watch: w, money_over: b.money_over }} /><p><small>When you change members, words or the sum, its meetings are read again. What you checked stays as it is.</small></p></details>
          {canDelete(ws, done ? "yes" : null) ? <Do path={`/api/bodies/${b.id}`} method="DELETE" confirm={k ? `Delete ${b.name} and its ${k} meeting${k > 1 ? "s" : ""}, with their recordings and stories?${done ? ` ${done === 1 ? "One story was" : `${done} stories were`} marked ready and may be in print.` : ""} This can't be undone.` : `Delete ${b.name}?`}>Delete</Do> : <p>It has a story that was marked ready, so it stays. {askOwner(ws)}</p>}</li>); })}</ul>
      <section className="new-body"><h2>{bodies.length ? "Add another" : "Add your first council or board"}</h2><BodyForm key="new" then={bodies.length ? undefined : "/app/add"} /></section></>
  );
}
