"use client";
import { useState } from "react";
import { Field, Form } from "./form";

const TEXT = /\.(vtt|srt|txt|sbv)$/i;
/** Sends the form and says how far the upload is, which fetch can't do. */
const post = (f: FormData, onStep: (part: number) => void) => new Promise<{ meeting: { id: string } }>((go, no) => {
  const x = new XMLHttpRequest(); x.open("POST", "/api/meetings"); x.upload.onprogress = (e) => { if (e.lengthComputable) onStep(e.loaded / e.total); }; x.onerror = () => no(new Error("We could not reach the server. Check your connection and try again."));
  x.onload = () => { let out: { error?: string; meeting?: { id: string } } = {}; try { out = JSON.parse(x.responseText); } catch { /* Not JSON: say the plain thing below. */ } if (x.status < 300 && out.meeting) go(out as { meeting: { id: string } }); else no(new Error(out.error ?? "That did not work. Please try again.")); }; x.send(f);
});

export function AddMeeting({ bodies, today, maxMb, listens }: { bodies: { id: string; name: string }[]; today: string; maxMb: number; listens: boolean }) {
  const [how, setHow] = useState<"file" | "words">(listens ? "file" : "words"), [step, setStep] = useState("");
  return (
    <Form className="add-form" button="Add meeting" action={async (_v, form) => {
      const f = new FormData(form); let file = f.get("file") as File | null;
      try {
        if (how === "file") {
          if (!file?.size) throw new Error("Choose the recording or captions file first.");
          if (!TEXT.test(file.name)) {
            const { soundOf } = await import("./sound"); try { setStep("Taking the sound out on your computer..."); file = await soundOf(file, (p) => setStep(`Taking the sound out on your computer: ${Math.round(p * 100)}%`)); }
            catch (e) { if (/no sound/.test((e as Error).message)) throw e; console.warn("sent as it is:", (e as Error).message); if (file.size > maxMb * 1e6) throw new Error(`Your browser can't take the sound out of this file, and it is over ${maxMb} MB. Save it as MP3 or M4A first.`); }
          }
          f.set("file", file); f.delete("words");
        } else f.delete("file");
        const { meeting } = await post(f, (p) => setStep(p < 1 ? `Sending: ${Math.round(p * 100)}%` : "Saving...")); window.location.assign(`/app/meetings/${meeting.id}`); setStep("Opening the meeting...");
      } catch (e) { setStep(""); throw e; }
    }}>
      <div className="pair"><p data-part="field"><label htmlFor="body_id">Council or board</label><select id="body_id" name="body_id" required>{bodies.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></p>
        <Field label="Held on" name="held_on" type="date" max={today} defaultValue={today} /></div>
      <fieldset className="switch"><legend>What do you have?</legend>
        <label><input type="radio" name="how" checked={how === "file"} onChange={() => setHow("file")} /> A recording or captions file</label><label><input type="radio" name="how" checked={how === "words"} onChange={() => setHow("words")} /> A transcript to paste</label></fieldset>
      {how === "file" ? <Field label="File" name="file" type="file" accept="audio/*,video/*,.vtt,.srt,.sbv,.txt,.mkv" hint="Video, sound, .vtt, .srt, or text with times. For a video only the sound is sent. The picture stays on your computer." />
        : <p data-part="field"><label htmlFor="words">Transcript with times</label><textarea id="words" name="words" rows={9} required aria-describedby="words-hint" placeholder={"0:12 Mayor: Is there a motion to approve the agenda?\n0:16 So moved."} /><small id="words-hint">Each line needs its time, as YouTube and Zoom give it.</small></p>}
      {!listens && how === "file" && <p className="notice">This server can read captions and transcripts, but not recordings yet. The person who runs it has to add the speech model.</p>}
      <Field label="Link to the recording" name="link" type="url" required={false} maxLength={500} placeholder="https://www.youtube.com/watch?v=..." hint="Not needed. With it, your readers can jump to the moment of a vote. We never download from it." />
      <details><summary>Add a title or the agenda</summary>
        <Field label="Title" name="title" required={false} maxLength={160} hint="Left empty, it is the council's name and “meeting”." />
        <p data-part="field"><label htmlFor="agenda">Agenda</label><textarea id="agenda" name="agenda" rows={6} aria-describedby="agenda-hint" /><small id="agenda-hint">Paste it with its numbers, one item to a line. Seconded then says which item each vote belongs to.</small></p></details>
      <p role="status" className="step">{step}</p>
    </Form>
  );
}
