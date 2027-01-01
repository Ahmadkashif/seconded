"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { clock } from "@/ui/words";
import { send } from "./send";

export type TLine = { at: number; until: number; from: number; to: number; text: string; who?: string; fixed?: string };
/** What the server says after a line was put right: the story's quotes as they read now, and whether a ready story went back to draft. */
export type Fixed = { corrected: boolean; quotes: { id: string; from: number; to: number; words: string }[]; troubles: { part: string; kind: "unchecked" | "stray" | "quote" | "bare"; say: string; what: string }[] };
/** The written speech. It follows the recording, can be searched, and any line can be put right. */
export function Transcript({ meeting, lines: first, at, on, play, onLine, action, onFixed }: { meeting: string; lines: TLine[]; at: number; on: boolean; play: ((s: number) => void) | null; onLine?: (l: TLine) => void; action?: string; onFixed?: (f: Fixed) => void }) {
  const [lines, setLines] = useState(first), [q, setQ] = useState(""), [fix, setFix] = useState<number | null>(null), [text, setText] = useState(""), [kept, setKept] = useState<number | null>(null), [say, setSay] = useState(""), box = useRef<HTMLOListElement>(null), [follow, setFollow] = useState(true), [ask, setAsk] = useState(false), [why, setWhy] = useState(""), [busy, setBusy] = useState(false), router = useRouter();
  const now = useMemo(() => { let a = 0, b = lines.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (lines[m].at <= at + 0.05) a = m; else b = m - 1; } return a; }, [lines, at]), want = q.trim().toLowerCase(), shown = want.length > 1 ? lines.filter((l) => l.from === kept || `${l.who ?? ""} ${l.text}`.toLowerCase().includes(want)) : lines;
  useEffect(() => { if (want.length > 1 || !follow) return; const b = box.current, l = b?.querySelector<HTMLElement>(`[data-n="${now}"]`); if (b && l) b.scrollTop = l.offsetTop - b.clientHeight / 3; }, [now, want, follow]);
  async function save(l: TLine) { setBusy(true); try { const f = await send<Fixed>(`/api/meetings/${meeting}/lines`, { from: l.from, text, ...(ask ? { notice: why } : {}) }, "PATCH"); setLines(lines.map((x) => (x.from === l.from ? { ...x, text: text.trim() || x.text, fixed: "you" } : x))); setKept(l.from); setFix(null); setAsk(false); setWhy(""); setSay(f.corrected ? "Saved with your correction. The story is a draft again." : "Saved."); onFixed?.(f); if (f.corrected || onFixed) router.refresh(); } catch (e) { const m = (e as Error).message; if (!ask && /correction for readers/.test(m)) { setAsk(true); setSay(""); } else setSay(m); } finally { setBusy(false); } }
  return (
    <section className="said" aria-labelledby="said-title">
      <div className="said-top"><h2 id="said-title">What was said</h2><p data-part="field"><label htmlFor="find">Find words</label><input id="find" type="search" value={q} onChange={(e) => { setQ(e.target.value); setKept(null); setSay(""); }} /></p>{on && <label className="follow"><input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} /> Follow along</label>}</div>
      <p role="status">{want.length > 1 ? `${shown.length} line${shown.length === 1 ? "" : "s"}${say && `. ${say}`}` : say}</p>
      <ol ref={box} tabIndex={0} aria-label="Lines of the transcript">
        {shown.map((l) => { const n = lines.indexOf(l); return (
          <li key={l.from} data-n={n} data-now={(n === now && (on || at > 0)) || undefined}>
            {play ? <button type="button" className="at" aria-label={`Play from ${clock(l.at)}`} onClick={() => play(l.at)}>{clock(l.at)}</button> : <span className="at">{clock(l.at)}</span>}
            {fix === l.from ? <form onSubmit={(e) => { e.preventDefault(); void save(l); }}><label className="hide" htmlFor={`fix-${l.from}`}>Words at {clock(l.at)}</label><textarea id={`fix-${l.from}`} rows={3} value={text} onChange={(e) => setText(e.target.value)} />{ask && <div className="notice"><label htmlFor={`why-${l.from}`}><b>A story that is marked ready quotes this line.</b> Write the correction your readers will see. The story then goes back to draft.</label><textarea id={`why-${l.from}`} rows={3} required minLength={10} maxLength={600} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="An earlier version of this story misquoted the mayor." /></div>}<span className="row"><button type="submit" disabled={busy}>{ask ? "Save with this correction" : "Save words"}</button><button type="button" className="quiet" onClick={() => { setFix(null); setAsk(false); setWhy(""); }}>Leave it</button></span></form>
              : <p>{l.who && <b>{l.who}: </b>}{l.text}{l.fixed && <small> Put right by {l.fixed}</small>}</p>}
            {fix !== l.from && <span className="line-do">{action && onLine && <button type="button" className="quiet" aria-label={`${action} ${clock(l.at)}`} onClick={() => onLine(l)}>{action}</button>}<button type="button" className="quiet" aria-label={`Fix words at ${clock(l.at)}`} onClick={() => { setFix(l.from); setText(l.text); setSay(""); setAsk(false); setWhy(""); }}>Fix</button></span>}
          </li>); })}
      </ol>
      {!shown.length && <p>Nobody said that, or it was heard as another word. Try a shorter one.</p>}
    </section>
  );
}
