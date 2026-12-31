"use client";
import { Field, Form } from "./form";
import { send } from "./send";
export function MeetingForm({ id, held_on, title, link, agenda }: { id: string; held_on: string; title: string; link: string; agenda: string }) {
  return <Form button="Save details" action={async (v) => { await send(`/api/meetings/${id}`, { held_on: v.held_on, title: v.title, link: v.link, ...(v.agenda.trim() !== agenda.trim() ? { agenda: v.agenda } : {}) }, "PATCH"); window.location.reload(); }}>
    <Field label="Title" name="title" defaultValue={title} maxLength={160} /><Field label="Held on" name="held_on" type="date" defaultValue={held_on} /><Field label="Link to the recording" name="link" type="url" required={false} defaultValue={link} maxLength={500} /><p data-part="field"><label htmlFor="agenda">Agenda, one item to a line</label><textarea id="agenda" name="agenda" rows={6} defaultValue={agenda} /></p></Form>;
}
