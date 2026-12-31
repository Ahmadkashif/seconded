// Fetches the speech model once, checks every file, and puts it in ./model. Needs tar with bzip2.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { model, modelDir } from "../src/speech/model.ts";
const dir = modelDir(), sum = (p: string) => { try { return createHash("sha256").update(readFileSync(p)).digest("hex"); } catch { return ""; } }, good = (d: string) => Object.entries(model.files).every(([f, s]) => sum(join(d, f)) === s);
if (good(dir)) { console.log("The speech model is already here."); process.exit(0); }
mkdirSync(dir, { recursive: true }); const tmp = mkdtempSync(join(dir, "get-"));
try {
  const from = process.argv[2]; console.log(from ? `Reading ${from}` : "Fetching the speech model, 108 MB.");
  const pack = from ?? join(tmp, "model.tar.bz2"); if (!from) { const r = await fetch(model.url); if (!r.ok) throw new Error(`The download answered ${r.status}.`); writeFileSync(pack, new Uint8Array(await r.arrayBuffer())); }
  const t = spawnSync("tar", ["-xjf", pack, "-C", tmp]); if (t.status) throw new Error(`tar could not open it: ${t.stderr}`);
  if (!good(join(tmp, model.name))) throw new Error("The files are not the ones we tested. Nothing was installed.");
  for (const f of Object.keys(model.files)) renameSync(join(tmp, model.name, f), join(dir, f)); console.log(`The speech model is ready in ${dir}.`);
} finally { rmSync(tmp, { recursive: true, force: true }); }
