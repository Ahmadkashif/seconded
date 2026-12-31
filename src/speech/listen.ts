// Writes down the speech in one recording. Runs as its own process, because the model keeps a processor busy for minutes.
//   node src/speech/listen.ts <recording> <where to write the words>
// Prints one line of JSON for each step: {"done": seconds heard, "of": seconds in all}
import { spawn } from "node:child_process";
import { renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { modelDir } from "./model.ts";
import { asPrinted, type Transcript, type Word } from "../engine/transcript.ts";

const RATE = 16_000, TICK = RATE / 10, [file, out] = process.argv.slice(2);
const say = (x: object) => process.stdout.write(`${JSON.stringify(x)}\n`);
// Only local files, and only the first sound track. A playlist inside an upload can't make ffmpeg open anything else.
const safe = ["-nostdin", "-v", "error", "-protocol_whitelist", "file,pipe,crypto,data"];

async function length(): Promise<number> {
  const p = spawn("ffprobe", ["-v", "error", "-protocol_whitelist", "file,pipe,crypto,data", "-show_entries", "format=duration", "-of", "csv=p=0", file]); let s = ""; p.stdout.on("data", (d) => (s += d)); p.stderr.resume();
  await new Promise((go, no) => { p.on("close", go); p.on("error", no); }); return Number.parseFloat(s) || 0;
}

const { default: sherpa } = await import("sherpa-onnx-node") as { default: any }, m = modelDir();
const model = new sherpa.OfflineRecognizer({
  featConfig: { sampleRate: RATE, featureDim: 80 },
  modelConfig: { transducer: { encoder: join(m, "encoder.int8.onnx"), decoder: join(m, "decoder.int8.onnx"), joiner: join(m, "joiner.int8.onnx") }, tokens: join(m, "tokens.txt"), numThreads: Number(process.env.SPEECH_THREADS) || 2, provider: "cpu", modelType: "nemo_transducer" },
});

const words: Word[] = [];
function hear(samples: Float32Array, from: number) {
  const s = model.createStream(); s.acceptWaveform({ sampleRate: RATE, samples }); model.decode(s); const r = model.getResult(s); let first = true;
  (r.tokens as string[]).forEach((t, i) => { const at = +(from + r.timestamps[i]).toFixed(2); if (/^[ ▁]/.test(t) || first) words.push([at, t.replace(/^[ ▁]/, "")]); else words[words.length - 1][1] += t; first = false; });
}

const of = await length(); say({ done: 0, of });
const ff = spawn("ffmpeg", [...safe, "-i", file, "-map", "0:a:0", "-f", "s16le", "-ac", "1", "-ar", String(RATE), "-"]); let trouble = ""; ff.stderr.on("data", (d) => (trouble = (trouble + d).slice(-2000)));
const ended = new Promise<number>((go, no) => { ff.on("close", (c) => go(c ?? 1)); ff.on("error", no); });

// The model hears about 24 seconds at a time. We cut where it is quietest, so no word is split.
let held = new Float32Array(0), at = 0, odd: Buffer | null = null;
const energy = (a: Float32Array, i: number) => { let x = 0; for (let j = i; j < i + TICK; j += 4) x += a[j] * a[j]; return x; };
function cut(last: boolean) {
  while (held.length >= 240 * TICK || (last && held.length > TICK)) {
    let n = held.length; if (n >= 240 * TICK) { let low = Infinity; n = 240 * TICK; for (let k = 121; k < 240; k++) { const v = energy(held, k * TICK) + energy(held, (k - 1) * TICK); if (v < low) { low = v; n = k * TICK; } } }
    hear(held.slice(0, n), at / RATE); at += n; held = held.slice(n); say({ done: Math.round(at / RATE), of });
  }
}
for await (const d of ff.stdout as AsyncIterable<Buffer>) {
  const b: Buffer = odd ? Buffer.concat([odd, d]) : d, n = b.length >> 1; odd = b.length % 2 ? b.subarray(n * 2) : null;
  const next = new Float32Array(held.length + n); next.set(held); for (let i = 0; i < n; i++) next[held.length + i] = b.readInt16LE(i * 2) / 32768; held = next; if (held.length >= 600 * TICK) cut(false);
}
const code = await ended; if (code && !at && !held.length) { say({ problem: /matches no streams|does not contain any stream/i.test(trouble) ? "There is no sound in that file." : "We can't read the sound in that file." }); process.exit(1); }
cut(true);
if (words.length < 20) { say({ problem: "We heard almost no speech in that recording." }); process.exit(1); }
const t: Transcript = { words: asPrinted(words), seconds: Math.ceil(at / RATE) }; writeFileSync(`${out}.part`, JSON.stringify(t), { mode: 0o600 }); renameSync(`${out}.part`, out); say({ finished: true, seconds: t.seconds, words: words.length });
