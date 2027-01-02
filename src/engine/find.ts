import { itemFor } from "./agenda.ts";
import type { Member } from "./names.ts";
import { whoIs } from "./names.ts";
import { dollars, figures, isNumber, numberAt, sums } from "./numbers.ts";
import { type Line, linesOf, type Transcript } from "./transcript.ts";

export type Outcome = "passed" | "failed" | "tabled" | "withdrawn" | "died" | "unclear";
export type Method = "" | "voice" | "roll call" | "no objection" | "hands";
export type Vote = { name: string; vote: "yes" | "no" | "abstain" };
export type Unsure = "title" | "mover" | "seconder" | "outcome" | "count";
export type Found = {
  kind: "vote" | "money" | "watch"; at: number; until: number; title: string; mover: string; seconder: string; outcome: Outcome;
  yes: number | null; no: number | null; abstain: number | null; method: Method; votes: Vote[]; amount: string; agenda_item: string;
  /** Word ranges that show it: what was asked, moved, seconded and voted. */
  words: [from: number, to: number][]; unsure: Unsure[];
};
export type Ask = { members?: Member[]; watch?: string[]; moneyOver?: number; agenda?: { label: string; title: string }[] };

type Kind = "ask" | "move" | "second" | "need" | "call" | "roll" | "aye" | "nay" | "opposed" | "abstain" | "pass" | "fail" | "dies" | "withdraw" | "noobject" | "have";
type Cue = { kind: Kind; at: number; w: number; to: number; text: string; rolled?: Rolled };
/** A roll call: who answered what. "votes" holds the names we know, "yes" and the others count every answer. */
type Rolled = { votes: Vote[]; yes: number; no: number; abstain: number; strangers: number; until: number };

/** The phrases of a meeting run by motions. Each is tried on the whole text, so one long sentence can hold several. */
const CUES: [Kind, RegExp][] = [
  ["have", /\b(?:we|i|you) (?:now )?(?:have|got|have got|heard) (?:a|the) (?:motion|first)\b|\bthere(?:'s| is| has been|'s been) a motion (?:and|on|made|by|from)\b|\bmotion (?:on|is on) the (?:table|floor)\b|\bmotion(?: was)?(?: made)? by\b|\bmoved? by\b|(?<=[.?!] )by (?=[a-z'’-]+[.,?]? second\b)|\b(?:made|making|makes) (?:the|a) motion\b|\bthe motion is (?=(?:to|that|for)\b)|\bfirst(?:ed)? by\b/g],
  ["ask", /\b(?:is there|do i have|do i hear|do we have|may i have|might i have|can i (?:get|have)|could i (?:get|have)|can we (?:get|have)|could we (?:get|have)|i(?:'d| would|'ll| will) (?:entertain|accept|take|ask for|like(?: to have)?|need|look for)|looking for|chair will entertain|need|would (?:someone|somebody|anyone|anybody) (?:like to |care to )?make|does (?:someone|somebody|anyone|anybody) (?:want|wish|care) to make|what is the (?:pleasure|will)|someone (?:want to )?make|(?:i'll|will|i will) call for)(?: \w+){0,3}? motions?\b|\bwould (?:anyone|someone) (?:like to )?move\b|\bwhat(?:'s| is) (?:the|your) pleasure\b/g],
  ["move", /\bso moved?\b|\bi(?:'ll| will)?,? (?:so |would |hereby )?move[d]?\b(?! (?:on|forward|ahead|to the next|into|back|down|around|here|along)\b)|\bi(?:'m)?,? (?:(?!(?:move|motion)\b)[a-z.'-]+,? ){1,4}(?:and )?(?:would )?(?:like to )?move,? (?=(?:the|that|to|we|town|city|for|approval|adoption)\b)|\b(?:like|want|going|wish) to (?:so )?move (?=(?:that|to|we|the|for|approval|adoption)\b)|(?<=[.?!,] |^)move (?=(?:to (?!the next)|that|we|approval|adoption|for|the (?:town|city|county|council|board))\b)|\b(?:i(?:'ll| will|'d| would)?|let me|like to|want to|going to|i'm gonna|gonna) (?:like to )?make (?:a |the |that |this |my )?motions?\b(?!,? (?:but|about|on that|later|next)\b)|(?<!\b(?:to|will|can|could|would|please|someone|anyone|you|they|we|not|gonna|must|should|may|let's|let me|i|i'll|i'd) )\bmake a motion (?=(?:that|to)\b)|\b(?:my (?:first |second |third |next |other )?)?motion (?:is|would be|will be|should be)\b(?= (?:to|that|for)\b)|\bmy motion is\b|(?<=[.?!,] |^)(?:a |the |so )?motion (?=(?:to|that we|that the|for|we)\b)|\b[a-z'-]+ (?:moves|has moved)\b(?! (?:on|forward|into|up|down|in|out)\b)/g],
  ["need", /\b(?:is there|do i have|do i hear|do we have|can i (?:get|have)|could i (?:get|have)|need|looking for|hear|may i have|have we got) a second\b|(?<=[.?!] |^)a second\?/g],
  ["second", /\b(?:i|i'll|i'd|i will|and i|i'll go ahead and) (?:will |would |can )?second(?:ed|s)?\b|\bseconded\b|(?<=[.?!,] |^)(?:okay,? |and |yes,? |yeah,? )?second(?=[.,!?])(?!,? (?:reading|page|item|one|thing|is|the|there))|\b(?<=move|moved) second\b|\bsecond (?:the motion|that motion|that|it|by)\b(?! (?:is|was|reading))|\b[a-z'-]+ seconds?(?= (?:it|that|the motion)\b)|\bsupport(?=\.)/g],
  ["roll", /\b(?:roll call(?: vote)?|call the roll|take the roll|poll the (?:board|council))\b/g],
  ["call", /\b(?:all|those|these|other|everyone|everybody|anyone|i'll|i|please)?(?: those)?(?: who are| that are)? ?in (?:favor|favour)\b(?! of)|\ball in favor of (?:the|that|this) motion\b|\b(?:call for the vote|take a vote|cast your votes?|please vote|signify by|say aye|raise (?:your|their) (?:right )?hands?|vote on (?:that|this|the motion)|ready to vote|ready for the question)\b/g],
  ["aye", /\bay?es?\b(?<!\ba)|\bayes\b|\baye\b/g],
  ["nay", /\bnays?\b|(?<=oppos(?:ed|e|ition)?[.?!,] )(?:no[.,!?]? ){1,6}no\b/g],
  ["opposed", /\b(?:any(?:one|body)? )?oppos(?:ed|e|ition)\b|\ball opposed\b|\bagainst\?/g],
  ["abstain", /\babst(?:ain|ained|aining|ention|entions|ains)\b/g],
  ["pass", /\b(?:motion|resolution|ordinance|amendment|item|it|that|this|measure|agenda|minutes|bill|permit|which) (?:\w+ ){0,3}?(?:carries|carried|passes|passed|is approved|are approved|is adopted|has been approved|has carried|has passed)\b|\b(?:carries|carried|passes|passed|approved) unanimous(?:ly)?\b|\bunanimous(?:ly)?\b|\b(?:the )?ayes have it\b|\bso ordered\b/g],
  ["fail", /\bmotion (?:\w+ ){0,2}?(?:fails|failed|falls|does not (?:pass|carry)|doesn't (?:pass|carry)|did not (?:pass|carry)|didn't (?:pass|carry)|is defeated|is denied)\b|\b(?:the )?nays have it\b|\bit (?:fails|failed|does not pass|doesn't pass)\b/g],
  ["dies", /\b(?:motion )?(?:dies|died|fails|dead) (?:for|due to|because of)? ?(?:a |the )?lack of (?:a )?second\b|\bmotion dies\b|\bno second\b/g],
  ["withdraw", /\b(?:withdraw|would draw|with draw)(?:s|n|ing)? (?:the|my|that|your|his|her)? ?motion\b|\bmotion (?:is |has been |was )?withdrawn\b|\bi(?:'ll| will)? withdraw\b(?=[.,])|\brescind (?:my|the) motion\b/g],
  ["noobject", /\b(?:hearing|seeing|if there(?:'s| is| are)|with|is there|are there|any) no objections?\b|\bwithout objection\b/g],
];

const tidy = (s: string) => s.toLowerCase().replace(/[^\p{L}\d$%'.,?! -]/gu, "");
/** Finds every cue, and which words it covers. */
export function cuesOf(t: Transcript): Cue[] {
  const starts: number[] = [], parts: string[] = []; let n = 0; for (const [, x] of t.words) { const y = tidy(x) || "-"; starts.push(n); parts.push(y); n += y.length + 1; }
  const text = parts.join(" "), word = (c: number) => { let a = 0, b = starts.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (starts[m] <= c) a = m; else b = m - 1; } return a; }, out: Cue[] = [];
  for (const [kind, re] of CUES) for (const m of text.matchAll(re)) { const lead = m[0].length - m[0].trimStart().length, w = word(m.index + lead), to = word(m.index + m[0].trimEnd().length - 1) + 1; out.push({ kind, w, to, at: t.words[w][0], text: m[0].trim() }); }
  return out.sort((a, b) => a.w - b.w || b.to - a.to);
}

/** "I, Mary Bradley, make a motion that": read out in full, so it counts even when nobody is heard to second it. */
const formal = (c: Cue) => c.text === "make a motion";
type Open = { ask?: Cue; move?: Cue; moves: Cue[]; second?: Cue; call?: Cue; roll?: boolean; heard: Cue[]; result?: Cue; have: Cue[]; rolled?: Cue; within?: Open };
const VERBS = "approve|adopt|accept|appoint|authorize|appropriate|adjourn|table|deny|amend|award|purchase|pay|enter|go|close|open|set|continue|postpone|reappoint|ratify|direct|donate|renew|recommend|remove|allow|grant|hire|pass|send|support|transfer|waive|suspend|recess|receive|refer|reject|nominate|elect|move|establish|execute|sign|extend|increase|reduce|ask|request|give|make|hold|take|add|change|disband|instruct|release|convene|dismiss|file|proceed|schedule|submit|use|vacate|dedicate|rezone|sell|buy|lease|designate|certify|contribute|fund|spend|repeal|introduce|excuse|confirm|enact|strike";
const LOOSE = new RegExp(`^(?:${VERBS})\\b`, "i");
/** "Move" that only puts the motion: "move to approve", "move that we", "move the council adopt", "move the fee be waived". In "move the market to Depot Street" it is the motion itself. */
const PUTS = `move(?= (?:that|for|we|motion|approval|adoption|acceptance|(?:to )?(?!(?:open|close) session)(?:${VERBS})|the (?:town |city |county |village )?(?:council|board|commission|committee|town|city|county|village) (?:${VERBS})|(?:the|this|our|an?) (?:(?!will|to|should|can|must|and)[\\w'-]+ ){1,6}be [a-z]+ed)\\b)`;
const LEAD = new RegExp(`^(?:[,.\\s]+|(?:that|to|is|would be|will be|like to|please|we|the (?:town |city |county |village )?(?:council|board|commission|committee)|town council|council|be|for|so|and|a|on|the|it'?s|go ahead and|should|will|would|motion|${PUTS})\\b[,\\s]*(?=\\S))`, "i");
/** "Move the hearing to our next meeting" puts a matter off. "Move the market to Depot Street until October" does not. */
const PUT_OFF = /^(?:(?:table|postpone|defer|delay|continue .*\b(?:until|to (?:the|our) (?:next|\w+ meeting)))\b|move (?:.*\bto (?:the|our) (?:next (?:\w+ ){0,2}meeting|\w+ meeting)\b|(?:\w+ ){0,4}?(?:items?|matter|decision|vote|discussion|question|hearing|reading|resolution|ordinance|motion|request|application|it|this|that) (?:.*\b)?(?:until|to (?:the|our) next)\b))/i;

const YES = /^(?:aye|ayes|yes|yea|yeah|yep|i|in favor|approve|support|yes ma'am|yes sir|i vote (?:yes|aye))$/, NO = /^(?:no|nay|opposed|against|i vote (?:no|nay))$/, HON = /\b(?:mr|mrs|ms|miss|mister|council(?:man|woman|member|or|lor)?|commissioner|supervisor|trustee|member|mayor|director|alderman)\b/i;
/** Finds roll calls by their shape: a name, an answer, a name, an answer. Clerks often start one without saying so. */
export function rollsOf(t: Transcript, members: Member[]): Cue[] {
  type One = { name: string; vote: Vote["vote"]; w: number; to: number }; const bits: { text: string; w: number; to: number }[] = [], got: One[] = []; let from = 0;
  t.words.forEach((x, i) => { const gap = i + 1 < t.words.length && t.words[i + 1][0] - x[0] > 2.5; if (/[.?!,]$/.test(x[1]) && !/^(?:mr|mrs|ms|dr)\.$/i.test(x[1]) || gap || i === t.words.length - 1 || (/^(?:yes|no|aye|nay|abstain)$/i.test(x[1]) && /^[A-Z]/.test(t.words[i + 1][1]) && !/^I\b/.test(t.words[i + 1][1]))) { bits.push({ text: t.words.slice(from, i + 1).map((y) => y[1]).join(" "), w: from, to: i + 1 }); from = i + 1; } });
  let who: { name: string; w: number } | null = null;
  for (const b of bits) {
    const low = b.text.toLowerCase().replace(/[^a-z' ]/g, "").trim(), n = low.split(" ").length, end = low.split(" ").at(-1)!, answer = (x: string): Vote["vote"] | "" => (YES.test(x) ? "yes" : NO.test(x) ? "no" : /^(?:i )?(?:abstain|recuse|abstained|present)/.test(x) ? "abstain" : ""); let v = answer(low);
    if (v) { if (who && t.words[b.w][0] - t.words[who.w][0] < 15) got.push({ name: who.name, vote: v, w: who.w, to: b.to }); who = null; continue; }
    if (n > 7) { who = null; continue; } v = n > 1 && !/^i$/.test(end) ? answer(end) : ""; const name = v ? b.text.replace(/\S+$/, "") : b.text, hit = whoIs(name, members), called = !hit && (HON.test(name) && n < 5);
    if (!hit && !called) { if (n > 2) who = null; continue; } if (v) { got.push({ name: hit?.name ?? "", vote: v, w: b.w, to: b.to }); who = null; } else who = { name: hit?.name ?? "", w: b.w };
  }
  const out: Cue[] = []; let run: One[] = []; const flush = () => { if (run.length >= 3 && (new Set(run.filter((x) => x.name).map((x) => x.name)).size >= 2 || !members.length)) { const last = new Map<string, One>(); run.forEach((x, i) => last.set(x.name || `?${i}`, x)); const all = [...last.values()], c = (v: string) => all.filter((x) => x.vote === v).length; out.push({ kind: "roll", at: t.words[run[0].w][0], w: run[0].w, to: run.at(-1)!.to, text: "roll", rolled: { votes: all.filter((x) => x.name).map(({ name, vote }) => ({ name, vote })), yes: c("yes"), no: c("no"), abstain: c("abstain"), strangers: all.filter((x) => !x.name).length, until: run.at(-1)!.to } }); } run = []; };
  for (const g of got) { const p = run.at(-1); if (p && (t.words[g.w][0] - t.words[p.to - 1][0] > 25 || (g.name && run.some((x) => x.name === g.name) && run.length >= Math.max(3, members.length - 3)))) flush(); run.push(g); } flush(); return out;
}

/** Finds every motion in a transcript, and what happened to it. */
export function findVotes(t: Transcript, ask: Ask = {}): Found[] {
  const members = ask.members ?? [], rolls = rollsOf(t, members), cues = [...cuesOf(t).filter((c) => !rolls.some((r) => c.w >= r.w && c.w < r.to)), ...rolls].sort((a, b) => a.w - b.w || b.to - a.to), lines = linesOf(t), out: Found[] = []; let cur: Open | null = null, asked: Cue | undefined;
  const lineAt = (w: number) => { let a = 0, b = lines.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (lines[m].from <= w) a = m; else b = m - 1; } return a; };
  const said = (from: number, to: number) => t.words.slice(Math.max(0, from), to).map((w) => w[1]).join(" ");
  const blank = (): Open => ({ moves: [], heard: [], have: [] }), last = (o: Open) => Math.max(o.ask?.at ?? 0, o.moves.at(-1)?.at ?? 0, o.second?.at ?? 0, o.call?.at ?? 0, o.heard.at(-1)?.at ?? 0, o.result?.at ?? 0, o.have.at(-1)?.at ?? 0, o.rolled ? t.words[o.rolled.to - 1][0] : 0);
  const done = () => { if (cur) { const f = close(cur); if (f) out.push(f); cur = cur.within ?? null; } };

  for (const c of cues) {
    if (cur && (cur.call || cur.result) && c.at - last(cur) > 75) done();
    // A motion that was seconded and then left alone: the editor should know that too.
    if (cur && !cur.call && c.at - last(cur) > 1500) done();
    if (cur && cur.call && cur.result && !["aye", "nay", "abstain", "opposed", "pass", "fail", "have"].includes(c.kind)) done();
    if (c.rolled) {
      if (cur?.rolled || (cur?.call && cur.heard.length && c.at - last(cur) > 25)) done(); if (!cur) { cur = Object.assign(blank(), { ask: asked && c.at - asked.at < 900 ? asked : undefined }); asked = undefined; } cur.call ??= c; cur.roll = true; cur.rolled = c; continue;
    }
    switch (c.kind) {
      case "ask": if (cur?.call) done(); if (cur && !cur.second && c.at - last(cur) > 20) cur = cur.within ?? null; asked = c; break;
      case "move": {
        if (cur?.call) done(); if (formal(c) && cur && (cur.second || (cur.move && formal(cur.move) && c.at - last(cur) > 30))) { delete cur.within; done(); } const recent = asked && c.at - asked.at < 240 ? asked : undefined, so = /^so move/.test(c.text);
        if (cur && !cur.second && c.at - last(cur) < 150) { cur.moves.push(c); break; }
        if (cur?.second) { if (so || (c.at - last(cur) < 6 && !(/^i\b/.test(c.text) && /amend/i.test(said(c.w, c.w + 12))))) break; const near = said(c.w, c.w + 40).toLowerCase(); if (/^\S+ (?:moves|has moved)/.test(c.text)) break; const next = blank(); if (/amend/.test(near) || (!recent && c.at - last(cur) < 300)) next.within = cur; else done(); next.move = c; next.moves = [c]; next.ask = /amend/.test(near) ? undefined : recent; cur = next; asked = undefined; break; }
        cur = Object.assign(blank(), { ask: recent, move: c, moves: [c] }); asked = undefined; break;
      }
      case "need": if (!cur && asked && c.at - asked.at < 120) { cur = Object.assign(blank(), { ask: asked }); asked = undefined; } break;
      case "second": if (cur?.call) { if (/second(?:ed)? by|seconded/.test(c.text)) cur.have.push(c); break; } if (!cur && asked && c.at - asked.at < 90) { cur = Object.assign(blank(), { ask: asked }); asked = undefined; } if (cur && !cur.second) cur.second = c; else if (cur) cur.have.push(c); break;
      // "Move by Helms. Second by Vetter." is a chair or a clerk opening the next motion. "Moved by" can also look back at the last one.
      case "have": if (cur?.call && (cur.result || cur.rolled) && /^(?:move )?by$/.test(c.text)) done(); if (cur) cur.have.push(c); else if (/^by$|motion (?:was )?(?:made )?by|moved? by|first|made a/.test(c.text) && !/\b(i|we|had) (?:had )?made/i.test(said(c.w - 2, c.to))) { cur = Object.assign(blank(), { ask: asked && c.at - asked.at < 240 ? asked : undefined, moves: [c], move: c }); asked = undefined; } break;
      case "roll": case "call":
        if (cur?.call && c.at - cur.call.at > 25 && cur.heard.length) done();
        if (!cur && asked && c.at - asked.at < 300) { cur = Object.assign(blank(), { ask: asked }); asked = undefined; }
        if (!cur && c.kind === "call" && /favor|favour/.test(c.text)) cur = blank(); if (cur) { cur.call ??= c; if (c.kind === "roll") cur.roll = true; } break;
      case "aye": case "nay": case "opposed": case "abstain": if (cur?.call) cur.heard.push(c); else if (cur?.second && c.kind === "aye") { cur.call = c; cur.heard.push(c); } break;
      case "pass": case "fail": if (cur && (cur.call || (cur.second && c.at - last(cur) < 240 && /motion|unanimous|ayes|nays/.test(c.text)))) { cur.result ??= c; } break;
      case "dies": if (cur && !cur.call && !cur.second) { cur.result = c; done(); } break;
      case "withdraw": if (cur && !cur.result && !cur.rolled) { cur.result = c; done(); } else if (!cur && out.length && c.at - out.at(-1)!.until < 300) { const f = out.at(-1)!, l = lines[lineAt(c.w)]; f.outcome = "withdrawn"; f.words.push([l.from, l.to]); f.until = l.until; f.unsure = [...new Set<Unsure>([...f.unsure.filter((u) => u !== "count"), "outcome"])]; f.yes = f.no = f.abstain = null; } break;
      case "noobject": if (cur && !cur.call) { cur.call = c; cur.result = c; } break;
    }
  }
  while (cur) done();
  return out.sort((a, b) => a.at - b.at);

  function close(o: Open): Found | null {
    const first = o.ask ?? o.moves[0] ?? o.second ?? o.call; if (!first) return null; const voted = !!(o.call || o.result); if (!voted && !(o.move && (o.second || formal(o.move)))) return null;
    const unsure: Unsure[] = [], end = Math.max(...[o.call, o.result, o.rolled, ...o.heard, o.second, ...o.moves].filter(Boolean).map((c) => c!.to)), endLine = lineAt(end - 1);
    const got = name(o), from = got.from, vague = /^(\w+) (?:it|this|that|them|these|the item|the motion)(?: (?:as|to the)\b.*)?$/i.exec(got.title), guess = got.title && !vague ? "" : before(o), title = vague && guess ? `${vague[1]} ${guess.replace(new RegExp(`^(?:${VERBS}) `, "i"), "").replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase())}` : got.title; if (!title || vague) unsure.push("title");
    const tail = lines.slice(lineAt((o.call ?? o.result ?? first).w), Math.min(lines.length, endLine + 4)).filter((l) => l.at < t.words[end - 1][0] + 25), R = o.rolled?.rolled, votes = R ? R.votes : o.call ? roll(o, tail) : [];
    let outcome: Outcome = "unclear", method: Method = R || o.roll || votes.length > 2 ? "roll call" : o.call ? "voice" : ""; const spoken = tally(o, end), count = R ? (spoken && spoken.yes + spoken.no >= R.yes + R.no ? spoken : { yes: R.yes, no: R.no, abstain: R.abstain }) : votes.length > 2 ? { yes: votes.filter((v) => v.vote === "yes").length, no: votes.filter((v) => v.vote === "no").length, abstain: votes.filter((v) => v.vote === "abstain").length } : spoken;
    // Half a roll call gives a wrong count, so its numbers stay out of sight. The votes we did hear are still listed.
    const voters = members.filter((m) => m.votes !== false).length, all = !!R && (!voters || (R.strangers === 0 && R.yes + R.no + R.abstain >= voters - 1) || (R.strangers === 1 && R.yes + R.no + R.abstain === voters)), shown = R && count !== spoken && !all ? null : count;
    if (o.call?.kind === "noobject") method = "no objection"; else if (o.call && method === "voice" && /\b(?:rais\w+|show of|put up) (?:\w+ ){0,3}hands?\b|\bhands? (?:up|raised)\b/i.test(t.words.slice(Math.max(0, o.call.w - 8), o.call.to + 8).map((w) => w[1]).join(" "))) method = "hands";
    const k = o.result?.kind; if (k === "pass" || k === "noobject") outcome = "passed"; else if (k === "fail") outcome = "failed"; else if (k === "dies") outcome = "died"; else if (k === "withdraw") outcome = "withdrawn";
    else if (count) outcome = count.yes > count.no ? "passed" : count.yes === count.no ? "unclear" : "failed"; else if (o.heard.some((h) => h.kind === "aye") && !o.heard.some((h) => h.kind === "nay")) outcome = "passed"; else if (o.call && !o.heard.some((h) => h.kind === "nay")) outcome = "passed";
    // Ayes, a call for those opposed, and nothing more: that is how most motions pass. Anything else needs an ear.
    const quiet = o.heard.some((h) => h.kind === "aye") && !o.heard.some((h) => h.kind === "nay" || (h.kind === "opposed" && /^i |oppose$/.test(h.text)));
    if ((!k && !shown && !quiet) || (count && (count.yes > count.no) !== (outcome === "passed") && (outcome === "passed" || outcome === "failed"))) unsure.push("outcome");
    if (outcome === "passed" && PUT_OFF.test(title)) outcome = "tabled";
    const who = people(o, end); if (!who.mover || !who.moverSure) unsure.push("mover"); if (outcome !== "died" && (!who.seconder || !who.seconderSure)) unsure.push("seconder"); if (voted && (!shown || (R && (R.strangers > 0 || R.yes + R.no + R.abstain < members.filter((m) => m.votes !== false).length - 1 || shown.yes !== R.yes || shown.no !== R.no))) && method !== "no objection" && !["died", "withdrawn"].includes(outcome)) unsure.push("count");
    const ranges: [number, number][] = [], add = (c?: Cue, more = 0) => { if (!c) return; const a = lineAt(c.w), b = Math.min(lines.length - 1, lineAt(c.to - 1) + more); ranges.push([lines[a].from, lines[b].to]); };
    add(o.ask); for (const m of o.moves.slice(0, 3)) add(m, 0); if (from) ranges.push(from); add(o.second); add(o.call); for (const h of o.heard.slice(0, 6)) add(h); add(o.rolled); add(o.result); ranges.sort((a, b) => a[0] - b[0]);
    const words: [number, number][] = []; for (const r of ranges) { const p = words.at(-1); if (p && r[0] <= p[1] + 6) p[1] = Math.max(p[1], r[1]); else words.push([...r]); }
    const money = sums(t.words.slice(words[0][0], (o.call ?? o.second ?? first).to).map((w) => w[1])).map((s) => s.value), amount = money.length && title && /\$/.test(title) ? /\$[\d,.]+(?: (?:million|billion))?/.exec(title)![0].replace(/[.,]$/, "") : "";
    return { kind: "vote", at: t.words[words[0][0]][0], until: lines[endLine].until, title: title || (guess && LOOSE.test(guess) ? guess[0].toUpperCase() + guess.slice(1) : guess ? `Vote on ${guess.replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase())}` : "Vote on something not named aloud"), mover: who.mover, seconder: outcome === "died" ? "" : who.seconder, outcome, yes: shown?.yes ?? null, no: shown?.no ?? null, abstain: shown?.abstain ?? null, method, votes, amount, agenda_item: "", words, unsure };
  }

  /** What the motion was for. The mover's own words first, then the words of the chair who asked for it. */
  function name(o: Open): { title: string; from?: [number, number] } {
    const tries: { c: Cue; from: number; rank: number }[] = [...o.moves.map((c, i) => ({ c, from: c.to, rank: /^so move/.test(c.text) ? 0 : 2 - i * 0.4 })), ...(o.ask ? [{ c: o.ask, from: o.ask.to, rank: 1 }] : []), ...o.have.map((c) => ({ c, from: c.to, rank: 0.5 }))]; let best = { title: "", score: 0, from: undefined as [number, number] | undefined };
    for (const x of tries) {
      if (x.rank === 0) continue; let i = lineAt(x.from - 1), to = lines[i].to; const limit = o.second && o.second.w > x.from ? lines[lineAt(o.second.w)].from : Infinity;
      // Speakers stop for breath in the middle of a motion, so a very short sentence borrows the next one.
      while (i + 1 < lines.length && to - x.from < 6 && lines[i + 1].at - lines[i].until < 9 && lines[i + 1].from < limit && lines[i + 1].to - lines[i + 1].from > 2 && !cues.some((c) => ["move", "second", "need", "call"].includes(c.kind) && c.w >= lines[i + 1].from && c.w < lines[i + 1].to)) to = lines[++i].to;
      let s = said(x.from, Math.min(to, Math.max(limit, x.from + 1))).replace(/^[,.\s]+/, ""); if (/\bby$/.test(x.c.text)) { const about = /^(?:[\w.'’-]+,? ){1,4}?(?:to|that) (.+)$/i.exec(s); if (!about) continue; s = about[1]; } s = clean(s); if (!s) continue; const good = LOOSE.test(s), n = s.split(" ").length, score = x.rank + (good ? 2 : 0) + Math.min(n, 12) / 12 - (n < 2 && !/^(adjourn|recess|table)/i.test(s) ? 2.5 : 0);
      if (score > best.score) best = { title: s, score, from: [x.c.w, to] };
    }
    return { title: best.score >= 2 ? best.title[0].toUpperCase() + best.title.slice(1) : "", from: best.from };
  }
  /** "The tax be removed from the budget" reads better as "remove the tax from the budget". */
  function active(s: string): string {
    const m = /^((?:the|a|an|our|all|any|this|these|both)\b.{3,90}?|[A-Z][\w' ]{3,60}?) be ([a-z]+)\b ?(.*)$/i.exec(s); if (!m) return s; const verb = VERBS.split("|").find((v) => [v + "ed", v + "d", v.replace(/y$/, "ied"), v + v.at(-1) + "ed"].includes(m[2].toLowerCase())); return verb ? `${verb} ${m[1]}${m[3] ? ` ${m[3]}` : ""}` : s;
  }
  /** Nobody said what the motion was for. The chair usually named the item just before. */
  function before(o: Open): string {
    const c = o.ask ?? o.moves[0] ?? o.second ?? o.call!; let stop = lineAt(c.w), from = Math.max(0, stop - 25); const prior = out.at(-1); if (prior) from = Math.max(from, lineAt(prior.words.at(-1)![1] - 1));
    for (let i = stop; i >= from; i--) { if (t.words[c.w][0] - lines[i].at > 200) break; let s = i === stop ? said(lines[i].from, c.w) : lines[i].text; if (prior && lines[i].from < prior.words.at(-1)![1]) { const rest = /\b(?:carried|carries|passed|passes)[.,]? (?:and )?(.+)$/i.exec(s); if (!rest) break; s = rest[1]; }
      const doing = /\bconsider (\w+)ing (.+)$/i.exec(s), verb = doing && VERBS.split("|").find((v) => v.replace(/e$/, "") === doing[1].toLowerCase()); if (verb) { let rest = doing[2]; for (let j = i + 1; j < stop && rest.split(" ").length < 9; j++) rest += ` ${lines[j].text}`; return clean(`${verb} ${rest}`); }
      const m = /(?:next(?: item| up)?(?: on the agenda)?(?: is| we have)|moving on to|move on to|item (?:number )?\w+(?: is)?|consider(?:ation of)?|this is|we have|under [a-z ]{3,20}business|^)[,:]? ?((?:the |a |an )?(?:[\w'-]+ ){0,4}?(?:resolution|ordinance|renewal|request|appointment|contract|agreement|approval|adoption|minutes|budget|application|permit|proposal|purchase|bid|grant)\b.*)/i.exec(s.trim()); const wish = /\b(?:like|ask|asking|request|need)(?: for)? (?:the )?(?:town |city )?(?:council|board|commission|us)(?: members)? to (.+)/i.exec(s); if (wish && LOOSE.test(wish[1])) return clean(wish[1]); if (m && !/\?$/.test(s)) { const more = m[1].split(" ").length < 7 && i + 1 < stop ? ` ${lines[i + 1].text.replace(/^[A-Z](?=[a-z])/, (q) => q.toLowerCase())}` : "", x = clean(m[1].replace(/\.$/, "") + more); if (x.split(" ").length > 2) return x; } } return "";
  }
  function clean(s: string): string {
    let x = s.replace(/(resolution|ordinance)((?: \w+){1,5})\. (?=(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty)\b)/gi, "$1$2 point ").replace(/\. (?=[a-z])/g, " ").replace(/\b(?:um+|uh+|er|ah),?\s/gi, "").replace(/\b(\w+(?: \w+){0,4}) \1\b/gi, (m, a: string) => (isNumber(a.split(" ")[0]) ? m : a)); for (let i = 0; i < 6; i++) x = x.replace(LEAD, (m) => (/^(?:the|a|for|on)\s*$/i.test(m) ? m : ""));
    x = x.replace(/^(?:the|a|for|on) (?=(?:approval|adoption|acceptance|appointment) )/i, "").replace(/^(approval|adoption|acceptance|appointment|authorization|ratification|denial) (?:of )?/i, (_m, w: string) => `${({ approval: "approve", adoption: "adopt", acceptance: "accept", appointment: "appoint", authorization: "authorize", ratification: "ratify", denial: "deny" } as Record<string, string>)[w.toLowerCase()]} `).replace(/^for (?=the (?:town|city|county))/i, "");
    const stopAt = /^.*?[.?!](?= )/.exec(x)?.[0]; if (stopAt && LOOSE.test(x) && (stopAt.split(" ").length > 2 || /^(adjourn|recess)/i.test(x))) x = stopAt; x = x.replace(/^(?:approve|accept|authorize) (?=(?:make|donate|appropriate|adopt|give)\b)/i, "");
    x = figures(active(x)).replace(/[,\s]+(?:please|and so on|so moved?|do i (?:have|hear)[^.]*|is there[^.]*)[.?!]*$/i, "").replace(/[.?!,;\s]+$/, "").replace(/([.?!]) ([a-z])/g, (_m, a, b) => `${a === "." ? "" : a} ${b}`); if (x.length > 260) x = `${x.slice(0, 260).replace(/\s\S*$/, "")}...`; return x;
  }
  /** Only names that were said, or that the captions give. A voice without a name stays open for a person to fill in. */
  function people(o: Open, end: number) {
    const r = { mover: "", moverSure: false, seconder: "", seconderSure: false }, first = o.moves[0] ?? o.ask ?? o.second ?? o.call!, after = cues.find((c) => c.w >= end && ((["ask", "move"].includes(c.kind) && !/moves|has moved/.test(c.text)) || /^(?:moved? )?by$/.test(c.text))), span = said(lines[lineAt(first.w)].from, Math.min(t.words.length, end + 45, after ? lines[lineAt(after.w)].from : Infinity)); if (!members.length && !t.who) return r;
    const speaker = (c?: Cue) => (c ? lines[lineAt(c.w)].who : undefined), named = (s?: string) => (s ? (whoIs(s, members)?.name ?? (members.length ? "" : s)) : "");
    const set = (k: "mover" | "seconder", hit: { name: string; sure: boolean } | null) => { if (hit && (!r[k] || (hit.sure && !r[`${k}Sure`]))) { r[k] = hit.name; r[`${k}Sure`] = hit.sure; } };
    for (const m of o.moves) { const own = /^i|make|my|move|so/.test(m.text) && !/moves|has moved/.test(m.text) ? named(speaker(m)) : ""; if (own) set("mover", { name: own, sure: true }); } const s2 = o.second && !/seconded|by|seconds/.test(o.second.text) ? named(speaker(o.second)) : ""; if (s2) set("seconder", { name: s2, sure: true });
    const W = "((?:[\\w.'’-]+ ?){1,4})", look = (k: "mover" | "seconder", re: RegExp, back = false) => { for (const m of span.matchAll(re)) { let w = m[1].trim().split(/\s+/); const stop = (x: string) => /[.?!]$/.test(x) && !/^(?:mr|mrs|ms|dr|jr|sr|st|\w)\.$/i.test(x);
      // A name ends with its sentence. In "Move by Helms. Second." the name before "second" is the mover's.
      if (back) { if (stop(w.at(-1)!) || /^by$/i.test(w.at(-2) ?? "") || /^by$/i.test(w.at(-3) ?? "")) continue; w = w.slice(w.findLastIndex(stop) + 1).slice(-3); } else { const i = w.findIndex(stop); if (i >= 0) w = w.slice(0, i + 1); }
      const hit = whoIs(w.join(" "), members); if (hit) set(k, hit); } };
    look("mover", new RegExp(`\\b[Ii],?(?:'m)? ${W},? (?:would like to )?(?:make a motion|move)\\b`, "g"), true); look("mover", new RegExp(`\\b(?:motion|moved|motioned|made|move|first(?:ed)?)(?: was)?(?: made)? by ${W}`, "gi")); look("mover", new RegExp(`(?:^|(?<=[.?!] ))[Bb]y ${W}`, "g")); look("mover", new RegExp(`${W} (?:moves|moved|makes|made (?:the|a|that) motion|has moved|motioned|has made)\\b`, "gi"), true); look("mover", new RegExp(`\\bmotion (?:is )?from ${W}`, "gi"));
    look("seconder", new RegExp(`\\bsecond(?:ed)?(?: was)?(?: made)?(?: is)? (?:by|from) ${W}`, "gi")); look("seconder", new RegExp(`${W} (?:seconds|seconded|second(?=[.,])|has seconded|will second)`, "gi"), true);
    if (r.mover && r.mover === r.seconder) { r.seconder = ""; r.seconderSure = false; } return r;
  }
  /** "Bradley? Aye. Johnson? No." read as each member's vote. */
  function roll(o: Open, tail: Line[]): Vote[] {
    const votes = new Map<string, Vote>(); let who = ""; const yes = /^(aye|yes|yea|yeah|i|in favor|approve)$/, no = /^(no|nay|opposed|against)$/;
    for (const l of tail) { const parts = l.text.split(/(?<=[.?!,])\s+/); for (const p of parts) { const w = p.toLowerCase().replace(/[^a-z' ]/g, "").trim(); const tailWord = w.split(" ").at(-1)!; const vote = yes.test(w) || yes.test(tailWord) ? "yes" : no.test(w) || no.test(tailWord) ? "no" : /abstain|recuse/.test(w) ? "abstain" : ""; if (vote && who) { votes.set(who, { name: who, vote }); who = ""; if (yes.test(w) || no.test(w)) continue; } if (w.split(" ").length <= 5) { const hit = whoIs(vote ? w.split(" ").slice(0, -1).join(" ") : w, members); if (hit) { if (vote && !votes.has(hit.name)) votes.set(hit.name, { name: hit.name, vote }); else if (!vote) who = hit.name; } } } }
    return votes.size > 2 && (o.roll || votes.size >= Math.max(3, members.length / 2)) ? [...votes.values()] : [];
  }
  /** A count said aloud, such as "five to two" or "seven zero". */
  function tally(o: Open, end: number): { yes: number; no: number; abstain: number } | null {
    const a = (o.call ?? o.result)?.w; if (a === undefined) return null; const after = cues.find((c) => c.w >= end && c.kind === "ask"), w = t.words.slice(a, Math.min(t.words.length, end + 25, after?.w ?? Infinity)).map((x) => x[1]), n = (s: string) => { const b = s.toLowerCase().replace(/[^a-z0-9]/g, ""); return b === "oh" || b === "nothing" || b === "none" ? 0 : (numberAt([b], 0)?.value ?? -1); };
    for (let i = 0; i < w.length; i++) { const d = /^(\d{1,2})[-–](\d{1,2})(?:[-–](\d{1,2}))?[.,]?$/.exec(w[i]); if (d) return { yes: +d[1], no: +d[2], abstain: +(d[3] ?? 0) }; const x = n(w[i]); if (n(w[i - 1] ?? "") > 0 || /\b(?:resolution|ordinance|item|number|bill|page|section|lot|district|precinct)\b/i.test(w.slice(Math.max(0, i - 6), i).join(" ").split(/[.?!] /).at(-1)!)) continue; // "Resolution twenty twenty six oh four" is not a 6-0 vote.
      if (x < 0 || x > (members.length ? members.length + 1 : 20) || /[.?!]$/.test(w[i])) continue; const j = /^(to|and)$/i.test(w[i + 1] ?? "") ? i + 2 : /^(ayes?|yes|yeses|in|for|yeas?)[,.]?$/i.test(w[i + 1] ?? "") ? (/^and$/i.test(w[i + 2] ?? "") ? i + 3 : i + 2) : i + 1, near = w.slice(Math.max(0, i - 8), i + 12).join(" "); const y = w[j] ? n(w[j]) : -1; if (y < 0 || x + y < Math.max(2, members.length / 2) || x + y > (members.length ? members.length + 1 : 25) || !/pass|carr|fail|vote|motion|aye|yes|nay|favor|oppos|against/i.test(near)) continue; const z = w[j + 1] && !/[.?!]$/.test(w[j]) ? n(w[j + 1]) : -1; return { yes: x, no: y, abstain: z >= 0 && z < 20 ? z : 0 }; }
    return null;
  }
}


const plainWord = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "").replace(/(?:es|s)$/, "");
/** Sums of money over the editor's line, outside the votes. The same sum said again within ten minutes is one item. */
export function findMoney(t: Transcript, over: number, votes: Found[]): Found[] {
  const lines = linesOf(t), out: Found[] = [], seen = new Map<number, number>();
  for (const l of lines) for (const s of sums(t.words.slice(l.from, l.to).map((w) => w[1]))) {
    if (s.value < over) continue; const w = l.from + s.from, at = t.words[w][0], was = seen.get(s.value); seen.set(s.value, at); if (was !== undefined && at - was < 600) continue; if (votes.some((v) => v.words.some(([a, b]) => w >= a - 5 && w < b + 5))) continue;
    out.push(plain("money", l, `${dollars(s.value)}: ${short(figures(l.text))}`, dollars(s.value)));
  }
  return out;
}
/** Places where one of the editor's words was said. Three minutes around one place count as one item. */
export function findWatch(t: Transcript, watch: string[], votes: Found[]): Found[] {
  const lines = linesOf(t), out: Found[] = [];
  for (const phrase of watch) { const p = phrase.split(/\s+/).map(plainWord).filter(Boolean); if (!p.length) continue; let last = -999;
    for (const l of lines) { const w = t.words.slice(l.from, l.to).map((x) => plainWord(x[1])), i = w.findIndex((_x, k) => p.every((q, n) => w[k + n] === q)); if (i < 0) continue; if (l.at - last < 180) { last = l.at; continue; } last = l.at; if (votes.some((v) => v.words.some(([a, b]) => l.from + i >= a && l.from + i < b))) continue; out.push(plain("watch", l, `${phrase[0].toUpperCase()}${phrase.slice(1)}: ${short(figures(l.text))}`, "")); } }
  return out;
}
const short = (s: string) => (s.length > 180 ? `${s.slice(0, 180).replace(/\s\S*$/, "")}...` : s);
const plain = (kind: "money" | "watch", l: Line, title: string, amount: string): Found => ({ kind, at: l.at, until: l.until, title, mover: "", seconder: "", outcome: "unclear", yes: null, no: null, abstain: null, method: "", votes: [], amount, agenda_item: "", words: [[l.from, l.to]], unsure: [] });

/** Everything worth an editor's ear, in the order it happened. */
export function findAll(t: Transcript, ask: Ask): Found[] {
  const votes = findVotes(t, ask), all = [...votes, ...(ask.moneyOver ? findMoney(t, ask.moneyOver, votes) : []), ...findWatch(t, ask.watch ?? [], votes)].sort((a, b) => a.at - b.at);
  if (ask.agenda?.length) for (const f of all) {
    const near = (back: number) => itemFor(`${f.title} ${t.words.slice(Math.max(0, f.words[0][0] - back), f.words.at(-1)![1]).map((w) => w[1]).join(" ")}`, ask.agenda!), hit = near(0) ?? near(25) ?? near(120); if (!hit) continue; f.agenda_item = [hit.label, hit.title].filter(Boolean).join(". ");
    if (f.kind === "vote" && f.unsure.includes("title")) f.title = `Vote on ${hit.title}`;
  }
  return all;
}
