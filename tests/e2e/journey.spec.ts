import { execFileSync, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, signIn, signUp } from "./helpers";

// Each test has its own address, so the sign-up limit does not stop the tests.
let address = 0;
test.beforeEach(async ({ context }, info) => { await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.${info.project.name === "phone" ? 2 : 1}.${info.workerIndex}.${++address}` }); });
const watch = (page: Page) => { const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); }); return errors; };
const file = async (page: Page, name: string | RegExp) => { const w = page.waitForEvent("download"); await page.getByRole("link", { name }).click(); const d = await w, parts: Buffer[] = []; for await (const c of await d.createReadStream()) parts.push(c as Buffer); return { name: d.suggestedFilename(), data: Buffer.concat(parts) }; };
const inWord = (b: Buffer) => strFromU8(unzipSync(b)["word/document.xml"]).replace(/<[^>]+>/g, "");
const members = "Mayor Ruth Castellan\nDale Huffner\nPriya Raman\nOwen Tackett\nLorna Beasley";
async function addCouncil(page: Page) {
  await page.goto("/app/councils"); await page.getByLabel("Council or board").last().fill("Wexley Falls Town Council"); await page.getByLabel("Town, county or district").last().fill("Wexley Falls");
  await page.getByLabel("Who votes").last().fill(members); await page.getByLabel("Words to listen for").last().fill("short term rentals, library"); await page.getByRole("button", { name: "Add council or board" }).click(); await page.waitForURL("**/app/add");
}
async function addCaptions(page: Page, name = "src/product/sample/council-earlier.vtt") { await page.goto("/app/add"); await page.getByLabel("File", { exact: true }).setInputFiles(name); await page.getByRole("button", { name: "Add meeting" }).click(); await page.waitForURL(/meetings\/[\w-]+$/); }
const slip = (page: Page, t: string) => page.locator(".slip", { hasText: t });
const checkAll = async (page: Page) => { const b = page.getByRole("button", { name: "That’s right" }); for (let n = await b.count(); n > 0; n--) { await b.first().click(); await expect(b).toHaveCount(n - 1); } };

test("a newsroom hears a recording, checks the votes, prints a story, and corrects it", async ({ page, browser }) => {
  test.setTimeout(300_000);
  const errors = watch(page), email = await signUp(page, "Joan");
  await expect(page.getByRole("heading", { name: "Start with one council" })).toBeVisible(); await checkPage(page); await addCouncil(page); await checkPage(page);

  await page.getByLabel("File", { exact: true }).setInputFiles("public/sample/council.webm"); await page.getByLabel("Link to the recording").fill("https://www.youtube.com/watch?v=abc123xyz00");
  await page.getByText("Add a title or the agenda").click(); await page.getByLabel("Agenda").fill("1. Call to order\n2. Approval of the agenda\n3. Mill Street water main\n4. Ordinance on short term rentals\n5. Library hours"); await page.getByRole("button", { name: "Add meeting" }).click();
  await page.waitForURL(/meetings\/[\w-]+$/); await expect(page.locator(".slip").first()).toBeVisible({ timeout: 200_000 }); await checkPage(page); const desk = page.url();

  // The vote that was close, heard from its own moment.
  const rent = slip(page, "short term rentals to 90 nights").first(); await expect(rent).toContainText("Passed 3-2"); await expect(rent).toContainText("Moved by Lorna Beasley, seconded by Priya Raman"); await expect(rent).toContainText("No: Dale Huffner and Owen Tackett"); await expect(rent).toContainText("Agenda: 4. Ordinance on short term rentals");
  await rent.getByRole("button", { name: /^Play 1:/ }).first().click(); await expect(page.getByRole("button", { name: "Pause" })).toBeVisible(); await expect.poll(() => page.locator("audio").evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(80); await page.getByRole("button", { name: "Pause" }).click();
  await rent.getByText("Words behind it").click(); await expect(rent.getByRole("link", { name: /Open the recording at/ })).toHaveAttribute("href", /t=\d+/); await rent.getByRole("button", { name: "That’s right" }).click(); await expect(rent).toHaveCount(0);
  await slip(page, "Close the library on Sundays").getByRole("button", { name: "Put it right" }).click(); await page.getByLabel("What the motion was for").fill("Close the library on Sundays to save $11,000 a year"); await checkPage(page); await page.getByRole("button", { name: "Save and mark checked" }).click();
  await page.getByRole("button", { name: /^All/ }).click(); await expect(slip(page, "$11,000 a year")).toContainText("Checked by Joan"); await expect(slip(page, "$11,000 a year")).toContainText("We heard:");
  await slip(page, "Adjourn").getByRole("button", { name: "Drop it" }).click(); await page.getByRole("button", { name: /^Dropped/ }).click(); await slip(page, "Adjourn").getByRole("button", { name: "Bring it back" }).click(); await page.getByRole("button", { name: /^To check/ }).click(); await checkAll(page);
  await page.getByRole("button", { name: "Add something we missed" }).click(); await page.getByLabel("Kind").selectOption("watch"); await page.getByRole("textbox", { name: "What was said" }).fill("The mayor thanked the road crew"); await page.getByLabel("Time", { exact: true }).fill("2:20"); await page.getByRole("button", { name: "Add item" }).click(); await expect(slip(page, "thanked the road crew")).toBeVisible();
  await page.getByLabel("Find words").fill("Orchard Lane"); await expect(page.getByText("1 line", { exact: true })).toBeVisible(); await page.getByRole("button", { name: /^Fix words/ }).click(); const t = page.locator(".said textarea"); await t.fill((await t.inputValue()).replace("Orchard Lane", "Orchard Street")); await page.getByRole("button", { name: "Save words" }).click(); await expect(page.getByText("Put right by you")).toBeVisible();

  // The story, a stray name, and a quote cut to length.
  await page.getByRole("link", { name: "Go to the story" }).click(); await page.getByRole("button", { name: "Write the draft" }).click(); await expect(page.getByLabel("Headline")).toHaveValue(/3-2/); await checkPage(page);
  await page.getByRole("button", { name: "Add a paragraph" }).click(); await page.locator(".parts textarea").last().fill("Walter Pembroke spoke for 45 minutes."); await page.getByRole("button", { name: "Save story" }).click(); const own = page.getByLabel(/Pembroke/); await expect(own).toBeVisible(); await expect(page.getByRole("button", { name: "I checked it. Mark it ready" })).toBeDisabled(); await checkPage(page);
  await page.getByRole("button", { name: /^Take out paragraph/ }).last().click(); await page.getByLabel("Find words").fill("ninety nights a year is plenty"); if (!(await page.getByRole("button", { name: /^Quote / }).count())) await page.getByLabel("Find words").fill("is plenty");
  await page.getByRole("button", { name: /^Quote / }).first().click(); await page.getByLabel("Who said it").fill("Lorna Beasley"); await page.getByRole("button", { name: "Save story" }).click(); await expect(page.getByText("Saved.", { exact: true })).toBeVisible(); await checkPage(page);
  expect(inWord((await file(page, "Word document")).data)).toContain("DRAFT"); await page.getByRole("button", { name: "I checked it. Mark it ready" }).click(); await expect(page.getByText("Marked ready by Joan")).toBeVisible();
  const word = await file(page, "Word document"), text = inWord(word.data); expect(word.name).toMatch(/\.docx$/); expect(text).not.toContain("DRAFT"); expect(text).toContain("3-2"); expect(text).toMatch(/plenty.*Lorna Beasley said|Lorna Beasley said/); expect((await file(page, "Plain text")).data.toString()).toContain("$11,000"); expect((await file(page, "Web page")).data.toString()).toContain("youtube.com/watch?v=abc123xyz00&amp;t=");

  // Readers see the votes, and one of them is not happy.
  await page.goto(desk); await page.getByRole("button", { name: "Make a link" }).click(); const url = await page.locator("[data-part=share] a").first().innerText(), other = await browser.newContext({ viewport: page.viewportSize() }), reader = await other.newPage(), res = await reader.goto(url);
  expect(res!.headers()["x-robots-tag"]).toContain("noindex"); await expect(reader.getByText("No: Dale Huffner and Owen Tackett.")).toBeVisible(); await expect(reader.getByText("Pembroke")).toHaveCount(0); await checkPage(reader);
  await reader.getByLabel("What is wrong").fill("Ms. Raman moved it, not Ms. Beasley."); await reader.getByRole("button", { name: "Tell the newsroom" }).click(); await expect(reader.getByText("Thank you. The newsroom can see your note.")).toBeVisible();
  await page.goto("/app"); await expect(page.getByText("1 note from readers")).toBeVisible(); await page.goto(desk); await expect(page.getByText("Ms. Raman moved it")).toBeVisible();

  // Changing a printed vote asks for a correction, which readers then see.
  const done = slip(page, "short term rentals to 90 nights").first(); await done.getByRole("button", { name: "Put it right" }).click(); await page.getByLabel("Moved by").fill("Priya Raman"); await page.getByLabel("Seconded by").fill("Lorna Beasley"); await page.getByRole("button", { name: "Save and mark checked" }).click();
  await page.getByLabel(/Write the correction your readers will see/).fill("We had the two names the wrong way round. Priya Raman moved it."); await checkPage(page); await page.getByRole("button", { name: "Save with this correction" }).click(); await expect(done).toContainText("Moved by Priya Raman"); await reader.reload(); await expect(reader.getByRole("heading", { name: "Corrections" })).toBeVisible(); await expect(reader.getByText("the wrong way round")).toBeVisible();
  // The version that was printed is still there, although the story is a draft again.
  await page.goto(`${desk}/story`); await expect(page.getByRole("button", { name: "I checked it. Mark it ready" })).toBeVisible(); await page.getByText(/by Joan, the latest$/).click(); await expect(page.getByLabel("The story as Joan marked it ready, version 1")).toHaveValue(/Moved by Lorna Beasley|Lorna Beasley/); await checkPage(page);
  // Ready again. A line nobody quoted is put right freely, and a line in the quote asks for a correction first.
  await page.getByRole("button", { name: "I checked it. Mark it ready" }).click(); await expect(page.getByText("Marked ready by Joan")).toBeVisible();
  await page.getByLabel("Find words").fill("Orchard Street"); await page.getByRole("button", { name: /^Fix words/ }).first().click(); const words = page.locator(".said textarea").first(); await words.fill((await words.inputValue()).replace("Orchard Street", "Orchard Road")); await page.getByRole("button", { name: "Save words" }).click(); await expect(page.getByText("1 line. Saved.")).toBeVisible(); await expect(page.getByText("Marked ready by Joan")).toBeVisible();
  await page.getByLabel("Find words").fill("is plenty"); await page.getByRole("button", { name: /^Fix words/ }).first().click(); await words.fill((await words.inputValue()).replace("is plenty", "is quite enough")); await page.getByRole("button", { name: "Save words" }).click();
  await page.getByLabel(/quotes this line.*Write the correction your readers will see/).fill("We misquoted Lorna Beasley on the number of nights."); await expect(page.getByText("Marked ready by Joan")).toBeVisible(); await checkPage(page); await page.getByRole("button", { name: "Save with this correction" }).click();
  await expect(page.getByText(/The story is a draft again\./)).toBeVisible(); await expect(page.getByText("Marked ready by Joan")).toHaveCount(0); await expect(page.locator("blockquote")).toContainText("is quite enough"); await checkPage(page); await page.getByText(/by Joan, the latest$/).click(); await expect(page.getByLabel("The story as Joan marked it ready, version 2")).toHaveValue(/is plenty/); await reader.reload(); await expect(reader.getByText("We misquoted Lorna Beasley")).toBeVisible(); await checkPage(reader); await page.goto(desk);
  await page.getByRole("button", { name: "Switch off" }).click(); await expect(page.getByRole("button", { name: "Make a link" })).toBeVisible(); expect((await reader.goto(url))!.status()).toBe(404); await other.close();

  await page.goto("/app/votes"); await page.getByLabel("Member").selectOption("Dale Huffner"); await page.getByRole("button", { name: "Show" }).click(); await expect(page.getByText("Dale Huffner: voted no")).toBeVisible(); await checkPage(page); const csv = (await file(page, /as a spreadsheet/)).data.toString(); expect(csv).toContain("90 nights"); expect(csv).not.toContain("Adjourn");
  await page.goto("/app/search"); await page.getByLabel("Words said in any meeting").fill("Route"); await page.getByRole("button", { name: "Search", exact: true }).click(); await expect(page.locator(".hits mark").first()).toBeVisible(); await checkPage(page);
  await page.goto("/app/history"); await expect(page.getByText(/correct/i).first()).toBeVisible(); await checkPage(page);

  // Forget the password, and find the work still there.
  await openMenu(page); await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL("**/");
  await page.goto("/forgot"); await page.getByLabel("Email").fill(email); await page.getByRole("button", { name: "Send me a link" }).click(); await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email))); await page.getByLabel("New password").fill("a brand new password"); await page.getByRole("button", { name: "Save new password" }).click(); await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password"); await expect(page.locator(".meetings li")).toHaveCount(1);
  // The zone came from the browser when the workspace was made.
  await page.goto("/app/settings"); const zone = page.getByRole("combobox", { name: "Time zone" }); await expect(zone).toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.")).toBeVisible(); await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles");
  await page.goto("/app/settings"); await checkPage(page); expect(Object.keys(unzipSync((await file(page, "Download everything in this workspace")).data)).some((f) => /council.*\.webm$/.test(f))).toBe(true);
  await page.getByRole("button", { name: "Delete workspace" }).click(); await page.getByRole("button", { name: "Yes, delete workspace" }).click(); await page.waitForURL("**/welcome");
  expect(errors.filter((e) => !/40[49] \(/.test(e))).toEqual([]);
});

test("captions, a pasted transcript, and files that can't be used", async ({ page }) => {
  await signUp(page); await addCouncil(page); await addCaptions(page); await expect(slip(page, "fire engine").first()).toContainText("Passed"); await expect(page.getByText("This meeting came as text")).toBeVisible(); await checkPage(page);
  await page.goto("/app/add"); await page.getByText("A transcript to paste").click(); await page.getByLabel("Transcript with times").fill("0:01 Mayor: Is there a motion to approve the agenda tonight?\n0:05 So moved.\n0:07 Second. All in favor? Aye.\n0:12 Opposed? The motion carries. Now we go on to the budget for next year."); await page.getByRole("button", { name: "Add meeting" }).click(); await page.waitForURL(/meetings\/[\w-]+$/); await expect(slip(page, "Approve the agenda")).toBeVisible();
  const give = async (name: string, text: string) => { await page.goto("/app/add"); await page.getByLabel("File", { exact: true }).setInputFiles({ name, mimeType: name.endsWith("mp4") ? "video/mp4" : "text/plain", buffer: Buffer.from(text) }); await page.getByRole("button", { name: "Add meeting" }).click(); await expect(page.getByRole("alert").filter({ hasText: /\w/ }).first()).toBeVisible({ timeout: 20_000 }); return page.getByRole("alert").filter({ hasText: /\w/ }).first().innerText(); };
  expect(await give("notes.txt", "Bring milk.")).toMatch(/time/i); expect(await give("broken.mp4", "not a video")).toMatch(/can't|MP4|kind/i); await checkPage(page);
});

test("invite a colleague, who can work but not delete the workspace", async ({ page, browser }) => {
  await signUp(page); await addCouncil(page); await addCaptions(page); const guest = newEmail("guest"); await page.goto("/app/settings"); await page.getByLabel("Email of the person to invite").fill(guest); await page.getByRole("button", { name: "Invite", exact: true }).click(); await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext({ viewport: page.viewportSize() }), theirs = await other.newPage(); await theirs.goto(linkIn(lastMail(guest))); await expect(theirs.getByRole("heading", { name: "Join Wexley Courier" })).toBeVisible(); await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Eli"); await theirs.getByLabel("Password").fill(password); await theirs.getByRole("button", { name: "Create account and join" }).click(); await expect(theirs.locator(".meetings li")).toHaveCount(1); await theirs.locator(".meetings a").first().click(); await theirs.getByRole("button", { name: "That’s right" }).first().click(); await theirs.getByRole("button", { name: /^All/ }).click(); await expect(theirs.getByText("Checked by Eli")).toBeVisible();
  // Until a story is ready a colleague can delete its meeting. After that only an owner can, and the page says who.
  const meeting = theirs.url(); await expect(theirs.getByRole("button", { name: "Delete meeting" })).toBeVisible(); await theirs.getByRole("link", { name: "Go to the story" }).click(); await theirs.getByRole("button", { name: "Write the draft" }).click(); await theirs.getByRole("button", { name: "I checked it. Mark it ready" }).click(); await expect(theirs.getByText("Marked ready by Eli")).toBeVisible(); await expect(theirs.getByText(/by Eli, the latest$/)).toBeVisible();
  await theirs.goto(meeting); await expect(theirs.getByText(/^The story about this meeting was marked ready once, so the meeting stays\. Only an owner can delete it\. Ask /)).toBeVisible(); await expect(theirs.getByRole("button", { name: "Delete meeting" })).toHaveCount(0); await checkPage(theirs); await theirs.goto("/app/councils"); await expect(theirs.getByText(/Only an owner can delete it/)).toBeVisible(); await expect(theirs.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0); await checkPage(theirs);
  await page.goto("/app/councils"); await page.getByRole("button", { name: "Delete", exact: true }).click(); await expect(page.getByText("One story was marked ready and may be in print.")).toBeVisible(); await page.goto(meeting); await page.getByRole("button", { name: "Delete meeting" }).click(); await expect(page.getByText(/and the version marked ready\? The story may be in print\./)).toBeVisible(); await checkPage(page);
  await theirs.goto("/app/settings"); await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0); await expect(theirs.getByText("An owner can change it.")).toBeVisible(); await other.close();
});

test("a council can be changed and deleted, with its meetings", async ({ page }) => {
  await signUp(page); await addCouncil(page); await addCaptions(page); await page.goto("/app/councils"); await page.getByText("Change it").click(); await checkPage(page); await page.getByLabel("Words to listen for").first().fill("fire engine"); await page.getByRole("button", { name: "Save changes" }).click(); await expect(page.getByText("Listening for fire engine.")).toBeVisible();
  await page.goto("/app"); await page.locator(".meetings a").first().click(); await expect(page.getByRole("button", { name: /^Your words/ })).toBeVisible(); await page.getByText("Change the date, title, link or agenda").click(); await page.getByLabel("Title").fill("Special meeting"); await checkPage(page); await page.locator(".about form").getByRole("button", { name: /Save/ }).click(); await expect(page.getByRole("heading", { name: "Special meeting" })).toBeVisible();
  await page.goto("/app/councils"); await page.getByRole("button", { name: "Delete", exact: true }).click(); await page.getByRole("button", { name: /^Yes/ }).click(); await expect(page.getByText("Listening for")).toHaveCount(0); await page.goto("/app"); await expect(page.getByRole("heading", { name: "Start with one council" })).toBeVisible();
});

test("the sample fills every screen", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page); await page.goto("/"); await page.getByRole("button", { name: "Try it with sample data" }).first().click(); await page.waitForURL("**/app"); await expect(page.getByText("This is sample data")).toBeVisible(); await expect(page.locator(".meetings li")).toHaveCount(3); await checkPage(page);
  const all = await page.locator(".meetings a").evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).href)); for (const u of all) for (const p of ["", "/story"]) { await page.goto(u + p); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); await checkPage(page); }
  for (const p of ["votes", "councils", "history", "settings", "search", "add"]) { await page.goto(`/app/${p}`); await expect(page.getByText(/None yet|No checked votes yet|^None\.$/)).toHaveCount(0); await checkPage(page); }
  expect(errors).toEqual([]);
});

test("the live pieces on the home page answer", async ({ page }) => {
  const errors = watch(page); await page.goto("/"); const slipAt = page.locator(".live-slip"); await page.locator(".live .play").click(); await expect.poll(() => page.locator(".live audio").evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(1); await page.locator(".live .play").click();
  for (const b of await page.locator(".live-jump button").all()) { await b.click(); await expect(slipAt.locator("h2")).not.toBeEmpty(); } await page.locator(".live .play").click();
  const story = page.getByRole("article", { name: "The story" }), before = await story.innerText(), boxes = page.locator(".checked input"); await boxes.nth(1).click(); await expect.poll(() => story.innerText()).not.toBe(before); await boxes.first().click(); await expect(story).toContainText("Left out as routine: Approve the agenda."); for (const b of await boxes.all()) await b.uncheck(); await expect(story).toContainText("Nothing is checked, so there is no story."); await checkPage(page); expect(errors).toEqual([]);
});

test("on a phone the links are behind one Menu button", async ({ page }, info) => {
  await page.goto("/"); const button = page.getByRole("button", { name: "Menu", exact: true }), link = page.locator("header.top").getByRole("link", { name: "Help" }); if (info.project.name !== "phone") { await expect(button).toBeHidden(); await expect(link).toBeVisible(); return; }
  await expect(link).toBeHidden(); expect((await page.locator("header.top").boundingBox())!.height).toBeLessThan(80); await button.click(); await checkPage(page); await page.keyboard.press("Escape"); await expect(link).toBeHidden(); await expect(button).toBeFocused(); await button.click(); await link.click(); await page.waitForURL("**/help");
});

test("the contact form saves a message", async ({ page }) => {
  await page.goto("/contact"); await page.getByLabel("Your name").fill("Sam"); await page.getByLabel("Email").fill("sam@example.com"); await page.getByLabel("Message").fill("Hello there"); await page.getByRole("button", { name: "Send message" }).click(); await expect(page.getByText("Your message is saved")).toBeVisible();
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in"); await page.getByLabel("Email").fill("nobody@example.com"); await page.getByLabel("Password").fill("not the password"); await page.getByRole("button", { name: "Sign in" }).click(); await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every page is accessible and fits the screen", async ({ page }) => {
  test.setTimeout(120_000);
  for (const path of ["/", "/how-it-works", "/method", "/pricing", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) { await page.goto(path); await checkPage(page); }
  await signUp(page); for (const path of ["/app", "/app/councils", "/app/add", "/app/votes", "/app/search", "/app/history", "/app/settings", "/app/account"]) { await page.goto(path); await checkPage(page); }
});

test("a video gives up its sound in the browser, and the picture stays behind", async ({ page }, info) => {
  test.skip(!!spawnSync("ffmpeg", ["-version"]).error, "needs ffmpeg"); await signUp(page); await addCouncil(page);
  for (const [name, how, type] of [["zoom.mp4", ["-c:v", "libx264", "-c:a", "aac", "-b:a", "96k"], "mp4"], ["meet.webm", ["-c:v", "libvpx", "-c:a", "copy"], "webm"]] as const) {
    const f = info.outputPath(name); execFileSync("ffmpeg", ["-v", "error", "-t", "40", "-i", "public/sample/council.webm", "-f", "lavfi", "-i", "color=gray:s=320x240:r=10", "-shortest", ...how, f]);
    await page.goto("/app/add"); await page.getByLabel("File", { exact: true }).setInputFiles(f); await page.getByRole("button", { name: "Add meeting" }).click(); await page.waitForURL(/meetings\/[\w-]+$/); await expect(slip(page, "Approve the agenda").first()).toBeVisible({ timeout: 120_000 });
    const r = await page.request.get(`/api${new URL(page.url()).pathname.replace("/app", "")}/audio`); expect(r.headers()["content-type"]).toContain(type); const got = info.outputPath(`got-${name}`); writeFileSync(got, await r.body());
    expect(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", got]).toString().trim()).toBe("audio");
  }
});
