"use client";
import Link from "next/link";
import { useState } from "react";
import type { Hit } from "@/product/meetings";
import { clock, sayDay } from "@/ui/words";
import { Field, Form } from "./form";

export function Search({ start }: { start: string }) {
  const [found, setFound] = useState<{ hits: Hit[]; more: boolean; q: string } | null>(null);
  return (
    <><Form className="search-form" button="Search" action={async (v) => { const r = await fetch(`/api/search?q=${encodeURIComponent(v.q)}`), out = await r.json(); if (!r.ok) throw new Error(out.error); setFound({ ...out, q: v.q }); return out.hits.length ? `${out.more ? "More than " : ""}${out.hits.length} place${out.hits.length === 1 ? "" : "s"}.` : ""; }}><Field label="Words said in any meeting" name="q" type="search" minLength={2} maxLength={200} defaultValue={start} hint="Exact words, such as water main or Mill Street." /></Form>
      {found && !found.hits.length && <p>Nobody said “{found.q}” in the meetings you have. Names are often heard as other words, so try part of one.</p>}
      {found && <ol className="hits">{found.hits.map((h, n) => <li key={n}><Link href={`/app/meetings/${h.meeting}`}>{h.title}, {sayDay(h.held_on)}</Link><p><span className="at">{clock(h.at)}</span> {h.before} <mark>{h.hit}</mark> {h.after}</p></li>)}</ol>}</>
  );
}
