# Measured results

**What we compared with.** Recordings of town council meetings, and the minutes each council approved later. We ran the speech model on each recording, let Seconded list the motions, and compared the list with the minutes.

**The split.** Five Irvington meetings were used to build the finder. Another 12, from three towns, were left alone. We fixed the finder and the scoring script, and only then scored them, once.

**The simple way.** Search the same transcript for "motion" or "in favor", and count each hit that comes a minute or more after the last one.

| | Built with (5), ours | Built with, simple | **Put aside (12), ours** | **Put aside, simple** |
|---|---:|---:|---:|---:|
| Motions in the minutes that it found | 66 of 70 (94%) | 56 of 70 (80%) | **120 of 137 (88%)** | **94 of 137 (69%)** |
| Items on the list that were real motions | 66 of 71 (93%) | 56 of 95 (59%) | **120 of 133 (90%)** | **94 of 143 (66%)** |

For the motions it found, the first time we scored them:

| | Built with, how often it said | Built with, right when it did | **Put aside, how often it said** | **Put aside, right when it did** |
|---|---:|---:|---:|---:|
| The result | 62 of 65 (95%) | 61 of 62 (98%) | **116 of 117 (99%)** | **116 of 116 (100%)** |
| The result, when a motion did not pass | 3 of 4 (75%) | 3 of 3 (100%) | **none** | **none** |
| Who moved it | 8 of 66 (12%) | 7 of 8 (88%) | **7 of 114 (6%)** | **2 of 7 (29%)** |
| Who seconded it | 3 of 66 (5%) | 2 of 3 (67%) | **9 of 112 (8%)** | **2 of 9 (22%)** |
| The count of yes and no | 1 of 41 (2%) | 1 of 1 (100%) | **3 of 92 (3%)** | **1 of 3 (33%)** |

The simple way says nothing about results, names or counts. No motion in the 12 meetings failed, so this test can't say how well it hears a failure.

**The names were mostly wrong.** It named only 16 people, and 4 of them were right. Most of the mistakes were in East Grand Forks. The chair there says "Move by Helms. Second by Vetter", and the finder did not know "move by". It started at the roll call and took names from the next item. In Irvington it read "resolution twenty twenty six oh four" as a vote of 6-0.

## After the fix, on three more meetings

We fixed both faults. Then we scored three meetings that nobody had opened: one more from East Grand Forks, and two from Enumclaw, Washington, a town the finder had never met. They were scored once too.

| | Before the fix | After the fix |
|---|---:|---:|
| Motions in the minutes that it found | 21 of 24 (88%) | 21 of 24 (88%) |
| Items on the list that were real motions | 21 of 23 (91%) | 21 of 23 (91%) |
| Who moved it, right when it said | 0 of 1 | 7 of 9 (78%) |
| Who seconded it, right when it said | 1 of 5 | 7 of 8 (88%) |
| The count, right when it said | 4 of 4 | 4 of 4 (100%) |

It gave a mover for 9 of 21 (43%) and a seconder for 8 of 21 (38%). The simple way found 17 of 24 (71%) of these motions, and 17 of 19 (89%) of its hits were real.

The fix did not change how many motions it found in the first 12 meetings, or how many items on its list were real.

## Each meeting put aside

| Meeting | Length | Motions in the minutes | Found | On our list, not in the minutes |
|---|---:|---:|---:|---:|
| Irvington, August 14, 2025 | 0:58 | 9 | 8 | 0 |
| Irvington, September 11, 2025 | 1:19 | 13 | 9 | 0 |
| Irvington, October 9, 2025 | 0:48 | 10 | 9 | 2 |
| Irvington, November 13, 2025 | 1:17 | 14 | 12 | 3 |
| Irvington, December 11, 2025 | 1:00 | 14 | 13 | 0 |
| Irvington, January 8, 2026 | 0:48 | 11 | 11 | 0 |
| Irvington, February 12, 2026 | 0:55 | 10 | 7 | 2 |
| Irvington, April 9, 2026 | 1:02 | 11 | 9 | 2 |
| Irvington, June 11, 2026 | 0:42 | 10 | 10 | 2 |
| Irvington, July 9, 2026 | 0:47 | 12 | 12 | 0 |
| East Grand Forks, January 2, 2024 | 0:16 | 15 | 14 | 1 |
| Belmont, February 6, 2023 | 2:38 | 8 | 6 | 1 |

## What weakens this test

- Irvington makes up 10 of the 12 meetings put aside. It is one town, one room and mostly one chair, and the finder was built on the same council.
- A motion counts as found when an item on the list and a motion in the minutes come in the same order and share enough of the same words. The words come from the talk around the item, so a few pairs can be wrong either way.
- Minutes leave out some motions that were made, and list some made while the recorder was off. Both count against us.
- A script read the motions out of the minutes. Belmont's were typed by hand. Nobody checked the script's reading of every line. The names of members came from the roll call in the minutes, as a newsroom would type them.
- No newsroom has used it yet.

## Repeat it

```sh
node eval/score.ts <folder> --each
node eval/score.ts <folder> --simple
```

The top of `eval/score.ts` says which files the folder needs. The recordings, transcripts and minutes are not in this repository. `DATA_LICENSES.md` says where they are.
