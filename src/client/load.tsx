"use client";
import { useId, useState } from "react";
import type { Plan } from "../../product.config";
/** Hours a month, and the smallest plan that holds them. */
export function Load({ plans }: { plans: Plan[] }) {
  const id = useId(), [councils, setCouncils] = useState(6), [each, setEach] = useState(2), [long, setLong] = useState(2), hours = councils * each * long, p = plans.find((x) => councils <= x.limits.bodies && hours <= x.limits.hours), rows: [string, number, (n: number) => void, number][] = [["Councils and boards", councils, setCouncils, 60], ["Meetings a month for each", each, setEach, 8], ["Hours a meeting", long, setLong, 8]];
  return (
    <section className="load"><div><h2>Which plan holds your meetings?</h2><p>The members’ names, captions and transcripts you add don’t use up hours. Only recordings do.</p></div>
      <div><div className="load-fields">{rows.map(([n, v, set, max], i) => <p key={n} data-part="field"><label htmlFor={id + i}>{n}</label><input id={id + i} type="number" inputMode="numeric" min={1} max={max} value={v || ""} onChange={(e) => set(Math.max(0, Math.min(max, Math.round(Number(e.target.value) || 0))))} /></p>)}</div>
        <output aria-live="polite">{!hours ? "Fill in all three." : p ? `${hours} hours a month. ${p.name}, $${p.monthly}, or $${(p.monthly / (councils * each)).toFixed(2)} a meeting.` : `${hours} hours a month is more than both plans hold. Write to us for a price.`}</output></div></section>
  );
}
