"use client";
import { useEffect, useState } from "react";
import { howLong } from "@/ui/words";

type Now = { state: string; progress: number; problem: string };
/** Shows how far the server is with a recording, and opens the desk when it is done. */
export function Waiting({ id, first, seconds }: { id: string; first: Now; seconds: number }) {
  const [m, setM] = useState(first), [since] = useState(() => ({ at: Date.now(), done: first.progress })), [lost, setLost] = useState(false);
  useEffect(() => { const t = setInterval(async () => { try { const r = await fetch(`/api/meetings/${id}`); if (!r.ok) throw new Error(); const n = (await r.json()).meeting as Now; setLost(false); setM(n); if (n.state === "ready" || n.state === "failed") window.location.reload(); } catch { setLost(true); } }, 2500); return () => clearInterval(t); }, [id]);
  const pace = (m.progress - since.done) / Math.max(1, (Date.now() - since.at) / 1000), left = pace > 0 && m.progress - since.done > 0.02 ? (1 - m.progress) / pace : null, pc = Math.round(m.progress * 100);
  return (
    <section className="hearing">
      <h2>{m.state === "listening" ? "Writing down what was said" : "Waiting for its turn"}</h2>
      <div className="meter" role="progressbar" aria-label="Written down so far" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pc}><i style={{ width: `${pc}%` }} /></div>
      <p role="status">{m.state === "listening" ? `${howLong(m.progress * seconds)} of ${howLong(seconds)} written down${left ? `. About ${howLong(left)} to go` : ""}.` : "Recordings are heard one at a time, oldest first."}</p>
      <p>You can close this page. The server goes on, and the meeting will be on your list.</p>{lost && <p role="alert">We lost the connection. Trying again.</p>}
    </section>
  );
}
