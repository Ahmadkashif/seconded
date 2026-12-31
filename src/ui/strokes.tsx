import type { Vote } from "@/engine/find";
/** One slanted stroke for each vote, the way a clerk tallies: green raised for yes, red low for no. The words beside it say the same. */
export function Strokes({ yes, no, abstain, votes = [], big }: { yes: number | null; no: number | null; abstain?: number | null; votes?: Vote[]; big?: boolean }) {
  if (yes === null || no === null || yes + no > 60) return null; const all = [...Array(yes).fill("yes"), ...Array(no).fill("no"), ...Array(abstain ?? 0).fill("abstain")] as Vote["vote"][], names = (["yes", "no", "abstain"] as const).flatMap((k) => { const v = votes.filter((x) => x.vote === k); return v.length === { yes, no, abstain: abstain ?? 0 }[k] ? v.map((x) => x.name.split(" ").at(-1)!) : Array(({ yes, no, abstain: abstain ?? 0 })[k]).fill(""); });
  return <span className="strokes" data-big={big || undefined} aria-hidden="true">{all.map((v, i) => <span key={i} data-v={v}><i />{big && names[i] && <b>{names[i]}</b>}</span>)}</span>;
}
