import { execFile, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import type { Transcript } from "../engine/transcript.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { getFile } from "../server/files.ts";
import { scoped } from "../server/scoped.ts";
import { hasModel } from "../speech/model.ts";
import { type Meeting, take } from "./meetings.ts";

const worker = () => process.env.SPEECH_WORKER || join(/* turbopackIgnore: true */ process.cwd(), "src/speech/listen.ts");
const real = () => !process.env.SPEECH_WORKER;
export const canListen = () => !real() || hasModel();

/** How long a recording is, in seconds. Refuses a file without sound before anyone waits for it. */
export function lengthOf(path: string): Promise<number> {
  return new Promise((go, no) => execFile("ffprobe", ["-v", "error", "-protocol_whitelist", "file,pipe,crypto,data", "-select_streams", "a:0", "-show_entries", "stream=codec_type:format=duration", "-of", "json", path], { timeout: 30_000 }, (e, out) => {
    if ((e as NodeJS.ErrnoException | null)?.code === "ENOENT") return no(new Oops(503, "This server can't read recordings yet: ffmpeg is not installed. Captions and transcripts work.", "no_ffmpeg"));
    try { const x = JSON.parse(out) as { streams?: unknown[]; format?: { duration?: string } }; if (!x.streams?.length) return no(new Oops(415, "There is no sound in that file.")); go(Number.parseFloat(x.format?.duration ?? "") || 0); } catch { no(new Oops(415, "We can't read the sound in that file. Try MP4, M4A, MP3, WAV, OGG or WebM.")); }
  }));
}

const kept = globalThis as typeof globalThis & { __listening?: { id: string; stop: () => void; done: Promise<void> } | null };
/** Starts the next recording if none is being heard. One at a time, oldest first, because each keeps a processor busy. */
export function kick() {
  if (kept.__listening) return;
  const m = db().prepare("select * from meeting where state in ('waiting', 'listening') and source = 'audio' and tries < 3 order by tries, created_at limit 1").get() as Meeting | undefined;
  if (!m) { db().prepare("update meeting set state = 'failed', problem = 'We tried three times and could not finish this recording. Try a shorter file, or add captions instead.' where state in ('waiting', 'listening') and source = 'audio'").run(); return; }
  let stop = () => {}; const done = hear(m, (s) => (stop = s)).catch((e) => console.error("listening", m.id, e)).finally(() => { kept.__listening = null; kick(); }); kept.__listening = { id: m.id, stop: () => stop(), done };
}
export const settled = async () => { while (kept.__listening) await kept.__listening.done; };
export const stopListening = (id: string) => { if (kept.__listening?.id === id) kept.__listening.stop(); };

async function hear(m: Meeting, onStart: (stop: () => void) => void) {
  const d = scoped(m.workspace_id), set = (x: object) => { if (d.find("meeting", m.id)) d.update("meeting", m.id, x as Record<string, unknown>); }; set({ state: "listening", tries: m.tries + 1, progress: 0, problem: "" });
  const dir = mkdtempSync(join(tmpdir(), "hear-")), out = join(dir, "words.json"); let problem = "", shown = 0;
  try {
    const file = getFile(m.workspace_id, m.audio_id!), p = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", worker(), file.path, out], { stdio: ["ignore", "pipe", "pipe"], env: { PATH: process.env.PATH, MODEL_DIR: process.env.MODEL_DIR, SPEECH_THREADS: process.env.SPEECH_THREADS, NODE_ENV: process.env.NODE_ENV } });
    onStart(() => p.kill("SIGKILL")); let err = ""; p.stderr.on("data", (x) => (err = (err + x).slice(-3000)));
    createInterface({ input: p.stdout }).on("line", (l) => { try { const x = JSON.parse(l) as { done?: number; of?: number; problem?: string }; if (x.problem) problem = x.problem; if (x.of && x.done !== undefined && x.done / x.of > shown + 0.01) { shown = x.done / x.of; set({ progress: Math.min(0.99, shown) }); } } catch { /* Not one of ours. */ } });
    const code = await new Promise<number>((go) => { p.on("close", (c) => go(c ?? 1)); p.on("error", () => go(1)); });
    if (!d.find("meeting", m.id)) return; // Deleted while we listened.
    if (code) { if (problem) return set({ state: "failed", problem }); console.error("speech worker", code, err); if (m.tries + 1 >= 3) set({ state: "failed", problem: "We could not finish this recording. Try again, or add captions instead." }); return; }
    take(d, m.id, JSON.parse(readFileSync(out, "utf8")) as Transcript);
  } catch (e) { console.error("listening", m.id, e); set({ state: "failed", problem: e instanceof Oops ? e.message : "We could not read this recording. Try adding it again." }); } finally { rmSync(dir, { recursive: true, force: true }); }
}
