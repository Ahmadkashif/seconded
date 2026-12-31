import { expect, test } from "vitest";
import { product } from "@config";
import { db } from "@/server/db";
import { Browser, password, pdf, signUp } from "./helpers";
import { settled } from "@/product/listen";
import { addBody, addMeeting, captions, meetingForm, sound } from "../meeting";

test("a change from another site is refused", async () => {
  const p = await signUp();
  for (const origin of ["https://evil.example.com", null, "null"]) {
    p.origin = origin;
    expect((await p.post("/api/bodies", { name: "xyz" })).status).toBe(403);
  }
  p.origin = "https://evil.example.com";
  expect((await p.post("/api/auth/organization/delete", { organizationId: p.ws })).status).toBe(403);
});

test("password guessing stops, even from many addresses", async () => {
  const p = await signUp();
  const codes: number[] = [];
  for (let i = 0; i < 22; i++) codes.push((await new Browser().post("/api/auth/sign-in/email", { email: p.email, password: `guess number ${i}` })).status);
  expect(codes[0]).toBe(401);
  expect(codes.at(-1)).toBe(429);
  const one = new Browser();
  const same: number[] = [];
  for (let i = 0; i < 12; i++) same.push((await one.post("/api/auth/sign-in/email", { email: `n${i}@example.com`, password })).status);
  expect(same.at(-1)).toBe(429);
});

test("files are judged by their bytes, not their names", async () => {
  const p = await signUp(), body = await addBody(p), status = async (name: string, data: BlobPart) => (await p.post("/api/meetings", meetingForm(body, { file: new File([data], name) }))).status;
  expect(await status("a recording with no ending", sound)).toBe(200);
  expect(await status("council.vtt", captions)).toBe(200);
  expect(await status("council.txt", captions)).toBe(200);
  expect(await status("council.mp4", "<!doctype html><script>alert(1)</script>")).toBe(415);
  expect(await status("council.mp3", new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 2, 1, 1, 0]))).toBe(415);
  expect(await status("council.m4a", pdf)).toBe(415);
  expect(await status("council.webm", sound.slice(0, 200))).toBe(415);
  expect(await status("notes.txt", "Bring milk.")).toBe(415);
  expect(await status("empty.mp3", "")).toBe(400);
  expect(await status("big.webm", (() => { const b = new Uint8Array(product.uploads.maxMb * 1e6 + 9); b.set(sound); return b; })())).toBe(413);
  await settled();
});

test("a recording can't run in our site, and an odd name does no harm", async () => {
  const p = await signUp(), id = await addMeeting(p, "../../\u00e9'\"x<script>", { file: new File([sound], "../../\u00e9'\"x.webm") }); await settled();
  const res = await p.get(`/api/meetings/${id}/audio`); expect(new Uint8Array(await res.arrayBuffer())).toEqual(sound); expect(res.headers.get("content-security-policy")).toContain("sandbox"); expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  const out = await p.get(`/api/meetings/${id}/out?as=words`); expect(out.headers.get("content-disposition")).toMatch(/^attachment; filename\*=UTF-8''[\w.%-]+$/);
});

test("bad input gets a clear answer", async () => {
  const p = await signUp();
  const res = await p.post("/api/bodies", { name: "" });
  expect([res.status, (await res.json()).error]).toEqual([400, expect.stringContaining("Give the council or board a name")]);
  expect((await p.post("/api/bodies", { name: "x'); drop table body; --" })).status).toBe(200);
  expect(db().prepare("select count(*) n from body where workspace_id = ?").get(p.ws)).toEqual({ n: 1 });
});
