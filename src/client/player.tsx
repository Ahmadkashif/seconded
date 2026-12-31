"use client";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { clock } from "@/ui/words";
import "./player.css";

export type Player = { has: boolean; at: number; on: boolean; seek: (s: number, until?: number) => void; stop: () => void; bar: ReactNode };
/** One recording for the whole page. `seek` plays from a moment and, when asked, stops where the item ends. */
export function usePlayer(src: string | null, seconds: number, marks: { at: number; label: string }[] = []): Player {
  const ref = useRef<HTMLAudioElement>(null), end = useRef(Infinity), [at, setAt] = useState(0), [on, setOn] = useState(false), [bad, setBad] = useState(""), [rate, setRate] = useState(1);
  const seek = useCallback((s: number, until = Infinity) => { const a = ref.current; if (!a) return; const go = () => { a.currentTime = Math.max(0, s); end.current = until; setAt(s); a.play().catch(() => setBad("Your browser could not play this recording.")); }; if (a.readyState >= 1) go(); else { a.addEventListener("loadedmetadata", go, { once: true }); a.load(); } }, []);
  const stop = useCallback(() => ref.current?.pause(), []);
  useEffect(() => { const a = ref.current; if (!a) return; const tick = () => { setAt(a.currentTime); if (a.currentTime >= end.current) { a.pause(); end.current = Infinity; } }, play = () => setOn(true), pause = () => setOn(false), err = () => setBad("We could not load the recording. Reload the page and try again."); a.addEventListener("timeupdate", tick); a.addEventListener("play", play); a.addEventListener("pause", pause); a.addEventListener("error", err); return () => { a.removeEventListener("timeupdate", tick); a.removeEventListener("play", play); a.removeEventListener("pause", pause); a.removeEventListener("error", err); }; }, []);
  const jump = (by: number) => { const a = ref.current; if (a) { end.current = Infinity; a.currentTime = Math.max(0, a.currentTime + by); setAt(a.currentTime); } };
  const bar = src && (
    <div className="player" role="group" aria-label="Recording">
      <audio ref={ref} src={src} preload="metadata" />
      <button type="button" className="play" aria-label={on ? "Pause" : "Play"} onClick={() => (on ? stop() : seek(at))}><span aria-hidden="true" data-on={on || undefined} /></button>
      <button type="button" className="quiet" aria-label="Back 5 seconds" onClick={() => jump(-5)}>−5</button><button type="button" className="quiet" aria-label="Forward 15 seconds" onClick={() => jump(15)}>+15</button>
      <div className="track"><input type="range" min={0} max={Math.max(1, Math.floor(seconds))} step={1} value={Math.min(Math.floor(at), Math.floor(seconds))} aria-label="Place in the recording" aria-valuetext={clock(at)} onChange={(e) => { const s = Number(e.target.value); if (ref.current) { end.current = Infinity; ref.current.currentTime = s; } setAt(s); }} />{marks.map((m, i) => <i key={i} title={m.label} style={{ left: `${(100 * m.at) / Math.max(1, seconds)}%` }} />)}</div>
      <span className="time">{clock(at)} / {clock(seconds)}</span>
      <button type="button" className="quiet" aria-label={`Speed, now ${rate} times`} onClick={() => { const r = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1; setRate(r); if (ref.current) ref.current.playbackRate = r; }}>{rate}×</button>
      {bad && <p role="alert">{bad}</p>}
    </div>
  );
  return { has: !!src, at, on, seek, stop, bar };
}
