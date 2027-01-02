# Status

Seconded, first version. Checked January 2, 2027. Port 5222.

## Acceptance criteria

| # | Criterion (from `docs/PRODUCT.md`) | State | Proof |
|---|---|---|---|
| 1 | A council with its members, words to listen for and a sum worth reporting. Changed and deleted | Met | API and browser tests |
| 2 | Video, sound, captions and pasted text go in. Files we can't use are refused with the reason | Met | API test sends mp3, wav, m4a, ogg, opus, flac, aac, mp4, mov and webm. Unit tests for .vtt, .srt and text. Refusals: no sound, not a recording, no times, too large |
| 3 | The sound is taken out of a video in the browser | Met | Browser test with an mp4 and a webm: the server gets sound only |
| 4 | Each motion with who, how and the second it happened, playable | **Met in part** | It finds most motions. **Who moved and seconded is mostly left for a person**, because it is often not said. See `eval/RESULTS.md` |
| 5 | Every outcome and way of voting | Met | `tests/unit/engine.test.ts`: passed, failed, tabled, withdrawn, no second, not clear. Voice, roll call, no objection, show of hands |
| 6 | A count only when said aloud or read from a whole roll call | Met | Unit tests, one with half a roll call |
| 7 | Check, put right, drop, bring back, add. What the machine wrote is kept | Met | API and browser tests |
| 8 | The story uses checked items only. Quotes are word for word | Met | API and browser tests |
| 9 | "Ready" is refused while something is not settled, and names the person | Met | API and browser tests |
| 10 | Text, Word, web page, spreadsheet and captions come out | Met | Tests read the words inside each file |
| 11 | A public vote record by link, with corrections, and a switch-off | Met | API and browser tests. The link's secret is stored only as a hash |
| 12 | One newsroom never sees another's meetings. The sample is marked | Met | `tests/api/isolation.test.ts` tries every address |
| 13 | Measured on real meetings that were put aside, against the simple way | Met | `eval/RESULTS.md` |
| 14 | The journey at 360 px and on a laptop, no serious axe findings | Met | Browser tests, axe on every page |
| 15 | Every version marked ready is kept, and from then on only an owner deletes the meeting or its council | Met | `tests/api/finished.test.ts`: kept word for word through an edit, a new draft, a correction and a changed transcript. A member is refused and reads whom to ask. It also upgrades an older database. Browser test for both roles |
| 16 | A ready story never changes silently when a transcript line it quotes is put right | Met | `tests/api/finished.test.ts`: refused without a line for readers, and nothing is saved. With one, the correction is written and the story is a draft again. Lines it does not quote stay free. Also in the browser test |

## Measured

On January 2, 2027, after the fixes below:

- Unit and API tests: 127 of 127 passed. Type check and build clean.
- Browser tests with the real speech model, laptop and 360 px phone: 22 of 22 passed. In the run before it, on a busy machine, the laptop test of a video's sound passed its 60 second limit while the recording was still being written down.
- The reading figures in `eval/RESULTS.md` did not change. All 20 meetings were scored again with the code before and after.

From a clean copy on January 1, 2027, not repeated since:

- `npm audit`: 0 vulnerabilities.
- `docker compose up --build`: builds, starts, answers `/api/health`, and hears a recording.
- Lighthouse: home, pricing and method pages score 91 to 100 for performance on a phone and 100 on a laptop, and 100 for accessibility. The home page is 258 KB with its pictures and fonts.
- The app sends no usage data to the makers of its web framework or payment library (`tests/api/usage-data.test.ts`).

## Fixed on January 2, 2027

- "I move to move the market to Depot Street" lost its verb in the title, the headline and the first paragraph. It is kept now. Moving a thing to a place until a date counts as passed, not as put off.
- "No." in a roll call was joined to the next line, because it was read as "number". It is "number" now only before a figure, as in "No. 12".
- A device whose session had ended elsewhere had to sign in twice. Once is enough now.

## Not done, and limits

- **Getting recordings.** It does not follow a council's calendar or fetch videos. A person adds each file. Some rivals do this.
- **Speakers.** It does not label who is talking, unless captions do.
- **One recording at a time.** A server with many newsrooms needs more than one worker.
- **One town.** 10 of the 12 main test meetings are one council. Others will give other numbers.
- **Motions that fail.** Every motion in the meetings put aside passed, so we don't know how well it hears one fail. In the five meetings we built with, four did not pass. It gave a result for three, all right.
- **Names were a fault we found late.** The first held-out score had 4 of 16 names right. After the fix it was 14 of 17, on three meetings nobody had opened (`eval/RESULTS.md`).
- **English only.**
- **Paying.** Card payment, once keys are added.
- **Legal pages.** The privacy and terms pages are drafts and need a lawyer.
- **No newsroom has used it yet.**
