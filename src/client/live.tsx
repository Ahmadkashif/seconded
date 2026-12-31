"use client";
import { useState } from "react";
import type { Example } from "@/product/example";
import { Strokes } from "@/ui/strokes";
import { clock, results } from "@/ui/words";
import { usePlayer } from "./player";

/** The first screen: a real recording of a made-up meeting, with the votes our finder heard in it. */
export function Live({ x }: { x: Example }) {
  const split = x.votes.findIndex((v) => (v.no ?? 0) > 0), rest = x.votes[split] ?? x.votes[0], [started, setStarted] = useState(false), player = usePlayer("/sample/council.webm", x.seconds, x.votes.map((v) => ({ at: v.at, label: v.title }))), at = started || player.at > 0 ? player.at : rest.until;
  const now = Math.max(0, x.lines.findLastIndex((l) => l.at <= at + 0.05)), vote = x.votes.findLast((v) => v.at <= at + 1.2) ?? x.votes[0], heard = at >= vote.until - 0.4, given = vote.cast.length ? vote.votes.filter((_v, i) => at >= vote.cast[i] - 0.1) : heard ? vote.votes : [], n = (k: string) => given.filter((v) => v.vote === k).length;
  const go = (s: number) => { setStarted(true); player.seek(Math.max(0, s - 0.6)); };
  return (
    <div className="live" onClickCapture={(e) => { if (!started && (e.target as Element).closest(".play")) { e.stopPropagation(); go(rest.at); } }}>
      <div className="live-slip" data-outcome={heard ? vote.outcome : undefined}>
        <p className="live-top"><span className="at">{clock(vote.at)}</span> <span className="result">{heard ? `${results[vote.outcome]}${vote.yes !== null ? ` ${vote.yes}-${vote.no}` : ""}` : "Listening"}</span></p>
        <h2>{vote.title}</h2><p>{vote.mover ? `Moved by ${vote.mover}` : "Mover not said aloud"}{vote.outcome === "died" ? ". Nobody seconded." : vote.seconder ? `, seconded by ${vote.seconder}` : ", seconder not said aloud"}</p>
        <div className="live-strokes">{given.length > 0 && <Strokes big yes={n("yes")} no={n("no")} votes={given} />}{!given.length && heard && vote.method === "voice" && <p>A voice vote. No count was read out.</p>}</div>
      </div>
      <ol className="live-said" aria-label="What is being said">{x.lines.slice(Math.max(0, now - 2), Math.max(0, now - 2) + 4).map((l) => <li key={l.at} data-now={l === x.lines[now] || undefined}><span className="at">{clock(l.at)}</span> {l.text}</li>)}</ol>
      {player.bar}
      <p className="live-jump"><span>Votes heard:</span>{x.votes.map((v) => <button key={v.id} type="button" className="at" aria-label={`Play ${clock(v.at)}, ${v.title}`} aria-current={v === vote || undefined} onClick={() => go(v.at)}>{clock(v.at)}</button>)}</p>
    </div>
  );
}
