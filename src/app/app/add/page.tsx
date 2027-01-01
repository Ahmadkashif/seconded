import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { AddMeeting } from "@/client/add-meeting";
import { canListen } from "@/product/listen";
import type { Body } from "@/product/meetings";
import { pageWorkspace } from "@/server/page";
import { usage } from "@/server/plans";
import { today } from "@/server/zone";
export const metadata: Metadata = { title: "Add a meeting" };

export default async function Page() {
  const ws = await pageWorkspace(), bodies = ws.data.list<Body>("body", { order: "name" }), h = usage(ws.id).find((u) => u.name === "hours");
  return <><h1>Add a meeting</h1>{bodies.length ? <><p className="lead">{h && `${Math.max(0, Math.round((h.max - h.used) * 10) / 10)} of ${h.max} hours of recordings are left this month. Captions and transcripts don’t count.`}</p><AddMeeting bodies={bodies.map((b) => ({ id: b.id, name: b.name }))} today={today(ws)} maxMb={product.uploads.maxMb} listens={canListen()} /></> : <p>Add the council first, so we know whose names to look for. <Link href="/app/councils">Add a council or board</Link></p>}</>;
}
