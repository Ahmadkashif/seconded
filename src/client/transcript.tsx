"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { clock } from "@/ui/words";
import { send } from "./send";

export type TLine = { at: number; until: number; from: number; to: number; text: string; who?: string; fixed?: string };
/** The written speech. It follows the recording, can be searched, and any line can be put right. */
export function Transcript({ meeting, lines: first, at, on, play, onLine, action }: { meeting: string; lines: TLine[]; at: number; on: boolean; play: ((s: number) => void) | null; onLine?: (l: TLine) => void; action?: string }) {
  const [lines, setLines] = useState(first), [q, setQ] = useState(""), [fix, setFix] = useState<number | null>(null), [text, setText] = useState(""), [kept, setKept] = useState<number | null>(null), [say, setSay] = useState(""), box = useRef<HTMLOListElement>(null), [follow, setFollow] = useState(true);
  const now = useMemo(() => { let a = 0, b = lines.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (lines[m].at <= at + 0.05) a = m; else b = m - 1; } return a; }, [lines, at]), want = q.trim().toLowerCase(), shown = want.length > 1 ? lines.filter((l) => l.from === kept || `${l.who ?? ""} ${l.text}`.toLowerCase().includes(want)) : lines;
  useEffect(() => { if (want.length > 1 || !follow) return; const b = box.current, l = b?.querySelector<HTMLElement>(`[data-n="${now}"]`); if (b && l) b.scrollTop = l.offsetTop - b.clientHeight / 3; }, [now, want, follow]);
  async function save(l: TLine) { try { await send(`/api/meetings/${meeting}/lines`, { from: l.from, text }, "PATCH"); setLines(lines.map((x) => (x.from === l.from ? { ...x, text: text.trim() || x.text, fixed: "you" } : x))); setKept(l.from); setFix(null); setSay("Saved."); } catch (e) { setSay((e as Error).message); } }
  return (
    <section className="said" aria-labelledby="said-title">
      <div className="said-top"><h2 id="said-title">What was said</h2><p data-part="field"><label htmlFor="find">Find words</label><input id="find" type="search" value={q} onChange={(e) => { setQ(e.target.value); setKept(null); }} /></p>{on && <label className="follow"><input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} /> Follow along</label>}</div>
      <p role="status">{want.length > 1 ? `${shown.length} line${shown.length === 1 ? "" : "s"}` : say}</p>
      <ol ref={box} tabIndex={0} aria-label="Lines of the transcript">
        {shown.map((l) => { const n = lines.indexOf(l); return (
          <li key={l.from} data-n={n} data-now={(n === now && (on || at > 0)) || undefined}>
            {play ? <button type="button" className="at" aria-label={`Play from ${clock(l.at)}`} onClick={() => play(l.at)}>{clock(l.at)}</button> : <span className="at">{clock(l.at)}</span>}
            {fix === l.from ? <form onSubmit={(e) => { e.preventDefault(); void save(l); }}><label className="hide" htmlFor={`fix-${l.from}`}>Words at {clock(l.at)}</label><textarea id={`fix-${l.from}`} rows={3} value={text} onChange={(e) => setText(e.target.value)} /><span className="row"><button type="submit">Save words</button><button type="button" className="quiet" onClick={() => setFix(null)}>Leave it</button></span></form>
              : <p>{l.who && <b>{l.who}: </b>}{l.text}{l.fixed && <small> Put right by {l.fixed}</small>}</p>}
            {fix !== l.from && <span className="line-do">{action && onLine && <button type="button" className="quiet" aria-label={`${action} ${clock(l.at)}`} onClick={() => onLine(l)}>{action}</button>}<button type="button" className="quiet" aria-label={`Fix words at ${clock(l.at)}`} onClick={() => { setFix(l.from); setText(l.text); setSay(""); }}>Fix</button></span>}
          </li>); })}
      </ol>
      {!shown.length && <p>Nobody said that, or it was heard as another word. Try a shorter one.</p>}
    </section>
  );
}
