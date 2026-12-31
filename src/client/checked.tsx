"use client";
import { useState } from "react";
import { draft, type Fact } from "@/engine/story";
import { Strokes } from "@/ui/strokes";
import { clock, results } from "@/ui/words";

/** Tick a vote and the story gains a sentence. The same code writes a newsroom's drafts. */
export function Checked({ facts, heldOn }: { facts: Fact[]; heldOn: string }) {
  const [on, setOn] = useState<string[]>(() => facts.slice(1, 3).map((f) => f.id)), used = facts.filter((f) => on.includes(f.id)), d = used.length ? draft({ body: "Wexley Falls Town Council", place: "Wexley Falls", heldOn, title: "Wexley Falls Town Council meeting", seconds: 156 }, used) : null;
  const told = new Set(d?.parts.flatMap((p) => p.items)), left = used.filter((f) => !told.has(f.id)).map((f) => f.title);
  return (
    <div className="checked"><fieldset><legend>Votes you have listened to</legend>{facts.map((f) => <label key={f.id}><input type="checkbox" checked={on.includes(f.id)} onChange={(e) => setOn(e.target.checked ? [...on, f.id] : on.filter((x) => x !== f.id))} /><span><b>{f.title}</b><span data-outcome={f.outcome}><span className="at">{clock(f.at)}</span> <span className="result">{results[f.outcome]} {f.yes !== null && `${f.yes}-${f.no}`}</span> <Strokes yes={f.yes} no={f.no} /></span></span></label>)}</fieldset>
      <article aria-live="polite" aria-label="The story">{d ? <><h3>{d.headline}</h3>{d.parts.map((p, i) => <p key={i}>{p.text}</p>)}{left.length > 0 && <small className="left-out">Left out as routine: {left.join("; ")}.</small>}</> : <p>Nothing is checked, so there is no story.</p>}</article></div>
  );
}
