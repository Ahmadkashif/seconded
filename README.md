# Seconded

![Seconded](brand/logo.svg)

Seconded helps a small newsroom cover council meetings that nobody could sit through. It listens to the recording and lists every motion: what it was for, how it ended, and the second to play. An editor checks each one, and gets a story draft built only from what was checked.

![The home page. A visitor plays a meeting and jumps from vote to vote](docs/screenshots/home.png)

It takes the newsroom's own files: video, sound, captions, or a transcript with times. It does not download from YouTube or other sites, it never says who is speaking from the sound of a voice, and it publishes nothing by itself. English only.

## Run it

With Docker:

```sh
docker compose up --build
```

Or with Node 24 or newer, and `ffmpeg` installed:

```sh
npm ci
npm run model        # once. The speech model, 108 MB. Without it only captions and transcripts work
npm run dev
```

Then open http://127.0.0.1:5222. "Try it with sample data" needs no account and no settings. `npm run seed` makes an account with the sample town in it and prints the password. Settings are in `.env.example`. All are optional on your own computer.

A two-hour recording takes ten to twenty minutes on two processor threads. One recording is heard at a time.

## What it does

| | |
|---|---|
| ![The meetings](docs/screenshots/list.png) | **Add.** A council with its members, then a recording. For a video, the browser takes the sound out first, so the picture never leaves the computer |
| ![The desk, with votes to check](docs/screenshots/desk.png) | **Check.** Each item plays its own moment, shows the words behind it, and says what it is unsure of. Say it's right, put it right, drop it, or add one that was missed |
| ![The story](docs/screenshots/story.png) | **Write.** The draft uses checked items only. A name or figure that no checked item holds is pointed out. A named person marks it ready |
| ![Seconded on a phone](docs/screenshots/phone.png) | **Stand behind it.** Copy it, or take a Word file, a web page, plain text or a spreadsheet of votes. Readers get a public vote record by link, and see each correction |

![The public vote record](docs/screenshots/output.png)

## How it works

1. **Hear.** `src/speech/listen.ts` writes down the words and the second of each one, on this server, with an open speech model.
2. **Find.** `src/engine/find.ts` follows how motions go: someone asks or moves, someone seconds, the chair calls the vote, the result is said. `names.ts` puts misheard names right from the list of members.
3. **Check.** A person listens. What the machine wrote is kept next to what the person changed.
4. **Write.** `src/engine/story.ts` writes the draft by fixed rules, and knows which item each sentence rests on.
5. **Keep.** Every version marked ready stays as it was, whatever is edited later. Once a story was ready, only an owner can delete its meeting or its council.

No recording goes to an AI company, and no key is needed.

## How well it works

We ran it on 12 council meetings that it had not been built on, and compared its list with the approved minutes.

| | Seconded | A word search |
|---|---:|---:|
| Motions in the minutes that it found | 120 of 137 (88%) | 94 of 137 (69%) |
| Items on the list that were real motions | 120 of 133 (90%) | 94 of 143 (66%) |

For the motions it found, it gave a result for 116 of 117 (99%), and was right for 116 of 116 (100%). No motion in these meetings failed, so they don't show how well it hears a failure. Names are mostly not said aloud, and it leaves those empty. The names it did give were mostly wrong at first. We fixed that and tried three more meetings: 14 of 17 names were right. The full tables and what weakens the test are in [eval/RESULTS.md](eval/RESULTS.md).

## Limits

- It misses some motions and gets some wrong. That is why every item has to be checked, and why the draft leaves out what was not.
- Who moved and who seconded is often not said aloud. Then it is left empty, with the members to pick from.
- A count is given only when it was said aloud or the whole roll was heard. A voice vote has none.
- Uploads are limited to 200 MB. Sound taken from a video is copied as it is up to 100 MB, and pressed smaller above that.
- What it lists is not the official minutes.

## Tests

```sh
npm test                                  # engine, API, one newsroom can't see another's data
npm run typecheck
npx playwright install chromium           # once
npm run test:e2e                          # the full journey, laptop and 360 px phone, with axe
node eval/score.ts <folder> --each        # against a town's own minutes
```

The browser tests use the real speech model when it is there, and a stand-in when it is not. To use an installed Chrome instead: `PW_CHANNEL=chrome npm run test:e2e`.

## Backup and restore

Everything lives in one folder, `DATA_DIR` (`./data`, or the `data` volume in Docker): the database, the recordings and the sign-in secret.

- **Back up:** `npm run backup` writes a dated copy to `backups/` while the product runs. Keep copies on another machine.
- **Restore:** stop the product, move everything out of `DATA_DIR`, put the copied files in, and start it. Newer database changes are applied at start.

## Payments and email

Both are off until you add keys. Without Stripe keys the product offers a free trial and takes no money. Without SMTP, messages wait in an outbox: `npm run outbox`.

## Where things are

| | |
|---|---|
| `src/engine/` | Transcripts, motions, names, numbers, agendas, the story. No web code |
| `src/speech/` | The speech model and the program that runs it |
| `src/product/` | Councils, meetings, stories, corrections, exports, the sample town |
| `src/app/`, `src/client/` | Website, signed-in screens, API |
| `src/server/` | Accounts, workspaces, files, billing, email |
| `eval/` | The comparison with official minutes |
| `brand/`, `docs/` | Logo and brand page, market page, screenshots |

## Fonts, data and packages by others

They keep their own licences, listed in `DATA_LICENSES.md`.

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
