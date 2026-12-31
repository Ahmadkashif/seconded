"use client";
import { Form } from "./form";
import { send } from "./send";
export function Told({ token, votes }: { token: string; votes: { id: string; title: string }[] }) {
  return <Form className="told-form" button="Tell the newsroom" action={async (v, f) => { await send(`/api/shared/${token}`, { text: v.text, item: v.item, website: v.website }); f.reset(); return "Thank you. The newsroom can see your note."; }}>
    <p data-part="field"><label htmlFor="item">Which vote</label><select id="item" name="item"><option value="">The whole record</option>{votes.map((x) => <option key={x.id} value={x.id}>{x.title.slice(0, 90)}</option>)}</select></p><p data-part="field"><label htmlFor="text">What is wrong</label><textarea id="text" name="text" rows={4} required minLength={10} maxLength={1000} /></p><p className="trap" aria-hidden="true"><label htmlFor="website">Leave this empty</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></p></Form>;
}
