import type { Metadata } from "next";
import { Do } from "@/client/account-forms";
import { BodyForm } from "@/client/bodies";
import { type Body, bodyMembers, read } from "@/product/meetings";
import { db } from "@/server/db";
import { pageWorkspace } from "@/server/page";
import { listing } from "@/ui/words";
export const metadata: Metadata = { title: "Councils and boards" };

export default async function Page() {
  const ws = await pageWorkspace(), bodies = ws.data.list<Body>("body", { order: "name" }), n = new Map((db().prepare("select body_id id, count(*) n from meeting where workspace_id = ? group by body_id").all(ws.id) as { id: string; n: number }[]).map((r) => [r.id, r.n]));
  return (
    <><h1>Councils and boards</h1>
      <ul className="bodies">{bodies.map((b) => { const m = bodyMembers(b), w = read<string[]>(b.watch), k = n.get(b.id) ?? 0; return (
        <li key={b.id}><h2>{b.name}</h2><p>{m.length ? `${m.length} members: ${listing(m.map((x) => x.name))}.` : "No members yet. Add them, so names are spelled right and roll calls can be read."}</p><p>{w.length ? `Listening for ${listing(w)}.` : "No words to listen for."} {b.money_over ? `Points out sums from $${b.money_over.toLocaleString("en-US")}.` : "Sums of money are switched off."}</p>
          <details><summary>Change it</summary><BodyForm body={{ id: b.id, name: b.name, place: b.place, members: m, watch: w, money_over: b.money_over }} /><p><small>When you change members, words or the sum, its meetings are read again. What you checked stays as it is.</small></p></details>
          <Do path={`/api/bodies/${b.id}`} method="DELETE" confirm={k ? `Delete ${b.name} and its ${k} meeting${k > 1 ? "s" : ""}, with their recordings and stories?` : `Delete ${b.name}?`}>Delete</Do></li>); })}</ul>
      <section className="new-body"><h2>{bodies.length ? "Add another" : "Add your first council or board"}</h2><BodyForm key="new" then={bodies.length ? undefined : "/app/add"} /></section></>
  );
}
