import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { settled } from "@/product/listen";
import { db } from "@/server/db";
import { hasModel } from "@/speech/model";
import { addBody, meetingForm } from "../meeting";
import { signUp } from "./helpers";

const ffmpeg = !spawnSync("ffmpeg", ["-version"]).error, picture = ["-f", "lavfi", "-i", "color=gray:s=64x48:r=5", "-shortest"];
const kinds: [string, string[], string[]?][] = [["mp3", []], ["wav", ["-ar", "16000"]], ["m4a", []], ["ogg", ["-c:a", "libopus"]], ["opus", []], ["flac", []], ["aac", []], ["mp4", ["-c:v", "mpeg4"], picture], ["mov", ["-c:v", "mpeg4"], picture], ["webm", ["-c:v", "libvpx", "-c:a", "libopus"], picture], ["mkv", ["-c:v", "mpeg4", "-c:a", "aac"], picture]];
test.skipIf(!ffmpeg)("every kind of recording we say we take", { timeout: 120_000 }, async () => {
  const p = await signUp(), body = await addBody(p), dir = mkdtempSync(join(tmpdir(), "kinds-"));
  for (const [ext, how, more = []] of kinds) {
    const f = join(dir, `a.${ext}`); execFileSync("ffmpeg", ["-v", "error", "-t", "20", "-i", "public/sample/council.webm", ...more, ...how, f]);
    const r = await p.post("/api/meetings", meetingForm(body, { file: new File([readFileSync(f)], `council.${ext}`), title: ext })); expect([ext, r.status]).toEqual([ext, 200]);
  }
  await settled(); const rows = db().prepare("select title, seconds, state from meeting where workspace_id = ?").all(p.ws) as { title: string; state: string }[]; expect(rows.map((r) => [r.title, r.state]).sort()).toEqual(kinds.map(([k]) => [k, "ready"]).sort());
  const silent = join(dir, "silent.mp4"); execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=gray:s=64x48:r=5:d=2", "-c:v", "mpeg4", silent]); const no = await p.post("/api/meetings", meetingForm(body, { file: new File([readFileSync(silent)], "silent.mp4") })); expect([no.status, (await no.json()).error]).toEqual([415, "There is no sound in that file."]);
});

test.skipIf(!ffmpeg || !hasModel())("the real speech model writes down the sample meeting", { timeout: 180_000 }, () => {
  const out = join(mkdtempSync(join(tmpdir(), "heard-")), "words.json"); execFileSync(process.execPath, ["--disable-warning=ExperimentalWarning", "src/speech/listen.ts", "public/sample/council.webm", out]);
  const text = (JSON.parse(readFileSync(out, "utf8")).words as [number, string][]).map((w) => w[1]).join(" "); for (const t of ["motion", "three to two", "Mill Street", "adjourn"]) expect(text.toLowerCase()).toContain(t.toLowerCase());
});
