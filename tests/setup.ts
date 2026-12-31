import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";

// Each test file gets its own empty database and file folder.
const dir = mkdtempSync(join(tmpdir(), "product-test-"));
process.env.DATA_DIR = dir;
process.env.APP_URL = "http://127.0.0.1:5300";
process.env.SPEECH_WORKER = join(import.meta.dirname, "fake-speech.ts");
for (const k of ["SPEECH_THREADS", "SMTP_URL", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "AUTH_SECRET"]) delete process.env[k];
afterAll(async () => {
  await (await import("../src/product/listen.ts")).settled();
  (await import("../src/server/db.ts")).closeDb();
  rmSync(dir, { recursive: true, force: true });
});
