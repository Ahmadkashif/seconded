"use client";
import { useId } from "react";
import { Field, Form } from "./form";
import { send } from "./send";

type Given = { id?: string; name: string; place: string; members: { name: string; title?: string }[]; watch: string[]; money_over: number };
const TITLE = /^(mayor pro tem|vice mayor|mayor|vice chair|chair|president|council ?member|commissioner|selectman|selectwoman|trustee|alderman|alderwoman|supervisor|clerk)\s+/i;
/** One name to a line, "Mayor Ruth Castellan" or "Ruth Castellan, mayor". */
export const readMembers = (s: string) => s.split(/\n/).map((r) => r.trim().replace(/^[-•*\d.)\s]+/, "")).filter(Boolean).map((r) => { const [a, b] = r.split(/\s*[,(]\s*/), t = TITLE.exec(a); return t && a.slice(t[0].length).trim() ? { name: a.slice(t[0].length).trim(), title: t[1] } : { name: a, ...(b ? { title: b.replace(/\)$/, "") } : {}) }; });

export function BodyForm({ body, then }: { body?: Given; then?: string }) {
  const id = useId();
  return (
    <Form className="body-form" button={body?.id ? "Save changes" : "Add council or board"} done={() => window.location.assign(then ?? "/app/councils")} action={async (v) => {
      const money = Number(v.money.replace(/[$,\s]/g, "")); if (!Number.isFinite(money) || money < 0) throw new Error("Write the sum as a number, such as 10000.");
      await send(body?.id ? `/api/bodies/${body.id}` : "/api/bodies", { name: v.name, place: v.place, members: readMembers(v.members), watch: v.watch.split(/[\n,]/).map((x) => x.trim()).filter(Boolean), money_over: Math.round(money) }, body?.id ? "PATCH" : "POST");
    }}>
      <Field label="Council or board" name="name" defaultValue={body?.name} maxLength={120} hint="As your readers know it, such as Wexley Falls Town Council." />
      <Field label="Town, county or district" name="place" defaultValue={body?.place} maxLength={120} required={false} />
      <p data-part="field"><label htmlFor={`${id}-members`}>Who votes</label><textarea id={`${id}-members`} name="members" rows={6} aria-describedby={`${id}-members-hint`} defaultValue={body?.members.map((m) => (m.title ? `${m.name}, ${m.title}` : m.name)).join("\n")} /><small id={`${id}-members-hint`}>One name to a line. A title may follow a comma: Ruth Castellan, mayor. Seconded uses this list to spell names right and to read roll calls.</small></p>
      <p data-part="field"><label htmlFor={`${id}-watch`}>Words to listen for</label><textarea id={`${id}-watch`} name="watch" rows={3} aria-describedby={`${id}-watch-hint`} defaultValue={body?.watch.join(", ")} /><small id={`${id}-watch-hint`}>With commas between them: library, water rates, Route Nine. You get the moment each one is said.</small></p>
      <Field label="Point out sums of money from" name="money" inputMode="decimal" defaultValue={String(body?.money_over ?? 10000)} required={false} hint="In dollars. Write 0 to switch this off." />
    </Form>
  );
}
