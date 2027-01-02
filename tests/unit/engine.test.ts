import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { itemFor, readAgenda } from "@/engine/agenda";
import { type Ask, findAll, findVotes } from "@/engine/find";
import { whoIs } from "@/engine/names";
import { figures, sums } from "@/engine/numbers";
import { draft, type Fact, sentence, strays } from "@/engine/story";
import { asPrinted, atMoment, clock, linesOf, readText, seconds, toVtt } from "@/engine/transcript";

const members = ["Dale Huffner", "Priya Raman", "Owen Tackett", "Lorna Beasley", "Ruth Castellan"].map((name) => ({ name }));
/** A meeting with a line every four seconds. */
const talk = (...rows: string[]) => readText(["Welcome to this meeting of the town council. We have a full agenda tonight, so let us start and be brief.", ...rows].map((r, i) => `${clock(i * 4)} ${r}`).join("\n"));
const votes = (rows: string[], ask: Ask = { members }) => findVotes(talk(...rows), ask);
const one = (...rows: string[]) => { const v = votes(rows); expect(v.map((x) => x.title)).toHaveLength(1); return v[0]; };

test("a plain motion: what, who and how it went", () => {
  expect(one("I move to approve the paving contract with Tolland Pipe.", "Motion by Mr. Huffner.", "Seconded by Ms. Raman.", "All those in favor?", "Aye.", "Opposed? The motion carries.")).toMatchObject({ title: "Approve the paving contract with Tolland Pipe", mover: "Dale Huffner", seconder: "Priya Raman", outcome: "passed", method: "voice", yes: null, no: null, unsure: ["count"] });
});
test("so moved takes its words from the chair", () => {
  expect(one("Is there a motion to approve the agenda?", "So moved.", "Second.", "All in favor?", "Aye.", "Opposed?")).toMatchObject({ title: "Approve the agenda", outcome: "passed", mover: "", unsure: ["mover", "seconder", "count"] });
});
test("a roll call gives each member's vote", () => {
  const v = one("I make a motion to adopt the ordinance limiting short term rentals.", "Motion by Ms. Beasley, second by Ms. Raman. The clerk will call the roll.", "Beasley?", "Yes.", "Huffner?", "No.", "Raman?", "Yes.", "Tackett?", "No.", "Castellan?", "Yes.", "The motion passes three to two.");
  expect(v).toMatchObject({ outcome: "passed", yes: 3, no: 2, abstain: 0, method: "roll call", mover: "Lorna Beasley", seconder: "Priya Raman" });
  expect(v.votes.filter((x) => x.vote === "no").map((x) => x.name)).toEqual(["Dale Huffner", "Owen Tackett"]);
});
test("a count said aloud is used, and never guessed", () => {
  expect(one("I move to deny the rezoning request on Elm Street.", "Second.", "All in favor?", "Aye.", "Opposed?", "Nay.", "The motion passes four to one.")).toMatchObject({ yes: 4, no: 1, outcome: "passed" });
  expect(one("I move to deny the rezoning request on Elm Street.", "Second.", "All in favor?", "Aye.", "Opposed?")).toMatchObject({ yes: null, no: null });
});
test("motions that fail, die, or are taken back", () => {
  expect(one("I move to remove the property tax from the budget.", "Second.", "All those in favor?", "Aye.", "Opposed?", "Nay.", "The motion fails.")).toMatchObject({ outcome: "failed" });
  expect(one("I move that we close the library on Sundays.", "Is there a second?", "Hearing none, the motion dies for lack of a second.")).toMatchObject({ outcome: "died", title: "Close the library on Sundays", seconder: "" });
  expect(one("I move to hire a new consultant for the park.", "Second.", "We talked about this last month and it was not in the budget.", "I withdraw my motion.")).toMatchObject({ outcome: "withdrawn" });
});
test("putting a matter off is not the same as passing it", () => {
  expect(one("I move that we table the lunch contract until our August meeting.", "Second.", "All those in favor?", "Aye.", "Any opposed? The motion to table carries.")).toMatchObject({ outcome: "tabled" });
});
test("a roll call nobody announces, run together by the clerk", () => {
  const v = one("I move to buy the fire engine for six hundred thousand dollars.", "Second.", "Huffner yes. Raman yes. Tackett no. Beasley yes. Mayor Castellan yes."); expect(v).toMatchObject({ yes: 4, no: 1, outcome: "passed", method: "roll call" }); expect(v.votes.find((x) => x.vote === "no")?.name).toBe("Owen Tackett");
  expect(one("I move to buy the fire engine for six hundred thousand dollars.", "Second.", "Huffner Yes Raman Yes Tackett No", "Beasley Yes Mayor Castellan", "No.")).toMatchObject({ yes: 3, no: 2 });
});
test("a roll call with a name we don't know, or a tie, is left for a person", () => {
  const v = one("I move to buy the fire engine.", "Second.", "Mr. Huffner?", "Yes.", "Ms. Raman?", "Yes.", "Mr. Zimmerlein?", "Yes.", "Ms. Beasley?", "Yes."); expect(v.unsure).toContain("count");
  expect(one("I move to buy the fire engine.", "Second.", "Huffner?", "Yes.", "Raman?", "No.", "Tackett?", "Yes.", "Beasley?", "No.")).toMatchObject({ outcome: "unclear" });
});
test("motions read out in full, one after another, stay apart", () => {
  const v = votes(["I, Priya Raman, make a motion that the Lowell fund be kept in an account of its own.", "Second, thank you.", "Here is my other one.", "I, Priya Raman, make a motion that the trail fund be kept in an account of its own.", ...Array(9).fill("We talked about the rate at the bank for a while."), "I, Priya Raman, make a motion that the finance committee choose the bank.", "Second.", "All those in favor?", "Aye.", "Opposed?"]);
  expect(v.map((x) => [x.mover, x.outcome])).toEqual([["Priya Raman", "unclear"], ["Priya Raman", "unclear"], ["Priya Raman", "passed"]]); expect(v[0].unsure).toContain("outcome");
});
test("saying that one may move something later is not a motion", () => {
  expect(votes(["My suggestion, and I will make the motion, but first let us talk.", "I am going to make a motion about the trail fund in a while."])).toEqual([]);
});
test("the way speech is printed", () => {
  expect(asPrinted([[0, "MS."], [1, "Raman"], [2, "and"], [3, "mister"], [4, "Huffner"]]).map((w) => w[1]).join(" ")).toBe("Ms. Raman and Mr. Huffner");
});
test("agreed without objection", () => {
  expect(one("I move to excuse Mr. Tackett tonight.", "Second.", "Hearing no objections, so ordered.")).toMatchObject({ outcome: "passed", method: "no objection" });
});
test("an amendment is voted on before the motion it changes", () => {
  const v = votes(["I move to adopt the budget for next year.", "Second.", "I move to amend the budget by adding ten thousand dollars for the pool.", "Second.", "On the amendment, all in favor?", "Aye.", "Opposed? The amendment passes.", "Now on the main motion, all in favor?", "Aye.", "Opposed? The motion carries."]);
  expect(v.map((x) => [x.title.split(" ").slice(0, 3).join(" "), x.outcome])).toEqual([["Adopt the budget", "passed"], ["Amend the budget", "passed"]]);
});
test("talk about moving and seconds is not a motion", () => {
  expect(votes(["We moved the chairs to the other hall last week.", "Give me a second to find the page.", "I am in favor of parks in general, and people move here for them.", "The state passed a law about signs.", "Nobody opposed the parade last year."])).toEqual([]);
});
test("without a member list nobody is named by guess", () => {
  expect(votes(["I move to approve the paving contract.", "Seconded by Ms. Raman.", "All those in favor?", "Aye.", "Opposed?"], {})[0]).toMatchObject({ mover: "", seconder: "" });
});
test("captions that name the speakers give the mover and the seconder", () => {
  const v = findVotes(readText(readFileSync("src/product/sample/school.vtt", "utf8")), { members: ["Marcus Bell", "Ingrid Sorensen", "Theo Marchetti", "Grace Okafor", "Elaine Whitcomb"].map((name) => ({ name })) });
  expect(v.map((x) => [x.title, x.mover, x.seconder, x.outcome, x.yes, x.no])).toEqual([
    ["Approve the minutes of our last meeting", "Marcus Bell", "Ingrid Sorensen", "passed", null, null], ["Close Lincoln Elementary at the end of this school year and move its students to Harbor View", "Marcus Bell", "Ingrid Sorensen", "passed", 3, 2],
    ["Table the lunch contract until our next meeting, so we can see a second bid", "Grace Okafor", "Theo Marchetti", "tabled", null, null], ["Adjourn", "Theo Marchetti", "Marcus Bell", "passed", null, null]]);
  expect(clock(v[1].at)).toBe("1:42:10"); expect(v[1].votes.find((x) => x.name === "Elaine Whitcomb")?.vote).toBe("yes");
});
test("sums over the line and watch words are listed once, outside the votes", () => {
  const t = talk("The county will repave Route Nine for two point one million dollars.", "Yes, two point one million dollars.", "A new sign costs four hundred dollars.", "The library roof leaks again.", "The library needs help."), f = findAll(t, { members, moneyOver: 10_000, watch: ["library"] });
  expect(f.map((x) => [x.kind, x.amount])).toEqual([["money", "$2.1 million"], ["watch", ""]]); expect(findAll(t, { members, moneyOver: 0 })).toEqual([]);
});
test("numbers as people say them", () => {
  expect(figures("one hundred eighty four thousand five hundred dollars")).toBe("$184,500"); expect(figures("two point one million dollars")).toBe("$2.1 million");
  expect(sums("we paid $1,240,000 a year".split(" ")).map((s) => s.value)).toEqual([1_240_000]);
});
test("names are matched by sound, and only when they are close", () => {
  expect(whoIs("Mr. Hufner", members)?.name).toBe("Dale Huffner"); expect(whoIs("Miss Beesley", members)?.name).toBe("Lorna Beasley"); for (const s of ["the clerk", "Charles Dyson", "Second", "Thank you"]) expect(whoIs(s, members), s).toBeNull();
});
test("agendas are read, and matched only when the words fit", () => {
  const a = readAgenda("Regular Meeting\n1. Call to order\n5.A Award of contract, Mill Street water main\n6) Short term rentals ordinance, second reading\n7. Library hours"); expect(a.map((x) => x.label)).toEqual(["1", "5.A", "6", "7"]);
  expect(itemFor("award the mill street water main contract to tolland pipe", a)?.label).toBe("5.A"); expect(itemFor("adjourn", a)).toBeNull();
});
test("captions, transcripts and rolling captions", () => {
  const srt = readText("1\n00:00:01,000 --> 00:00:04,000\nGood evening and welcome to the regular meeting of the town council.\n\n2\n00:00:04,500 --> 00:00:09,000\nJANE: We will start with the minutes and then move on to the budget for next year."); expect(srt.words[0]).toEqual([1, "Good"]);
  const roll = readText("WEBVTT\n\n00:00:01.000 --> 00:00:03.000\ngood evening and welcome to the\n\n00:00:03.000 --> 00:00:05.000\ngood evening and welcome to the\nregular meeting of the town council\n\n00:00:05.000 --> 00:00:08.000\nregular meeting of the town council\ntonight we have eight items to go through"); expect(roll.words.map((w) => w[1]).join(" ")).toBe("good evening and welcome to the regular meeting of the town council tonight we have eight items to go through");
  expect(() => readText("No times here at all, only words.")).toThrow("We found no times"); const back = readText(toVtt(srt)); expect(back.words.length).toBeGreaterThan(20); expect(linesOf(srt).length).toBeGreaterThan(1);
});
test("times and links to a moment", () => {
  expect([seconds("1:02:03"), seconds("62:03"), seconds("1h2m3s"), seconds("x"), clock(3723)]).toEqual([3723, 3723, 3723, null, "1:02:03"]);
  expect(atMoment("https://www.youtube.com/watch?v=abc", 61.7)).toBe("https://www.youtube.com/watch?v=abc&t=61s"); expect(atMoment("https://vimeo.com/123", 61)).toBe("https://vimeo.com/123#t=61s"); expect(atMoment("https://town.example.com/a.mp4", 9)).toContain("#t=9"); expect(atMoment("javascript:alert(1)", 9)).toBe("");
});

const fact = (x: Partial<Fact>): Fact => ({ id: "a", kind: "vote", at: 60, title: "Close Lincoln Elementary at the end of June", mover: "Marcus Bell", seconder: "Ingrid Sorensen", outcome: "passed", yes: 3, no: 2, abstain: 0, method: "roll call", votes: [{ name: "Theo Marchetti", vote: "no" }], amount: "", ...x });
const meeting = { body: "Wexley Falls School Board", place: "Wexley Falls", heldOn: "2026-06-11", title: "June meeting", seconds: 7200 };
test("each result has its own true sentence", () => {
  const s = (["passed", "failed", "tabled", "withdrawn", "died", "unclear"] as const).map((outcome) => sentence(fact({ outcome }), "the board")); expect(s[0]).toBe("The board voted 3-2 to close Lincoln Elementary at the end of June.");
  expect(s[1]).toBe("A motion to close Lincoln Elementary at the end of June failed 3-2."); expect(new Set(s).size).toBe(6); expect(sentence(fact({ yes: null, no: null, method: "voice" }), "the board")).toBe("The board voted to close Lincoln Elementary at the end of June.");
});
test("the draft leads with what matters, says only what the items hold, and an editor can choose the lead", () => {
  const facts = [fact({ id: "m", at: 1, title: "Approve the minutes of the May meeting", yes: null, no: null, votes: [], method: "voice" }), fact({ id: "a" }), fact({ id: "b", at: 90, title: "Buy two buses for $310,000", yes: 5, no: 0, votes: [], amount: "$310,000" })], d = draft(meeting, facts);
  expect(d.headline).toBe("Wexley Falls School Board votes to close Lincoln Elementary at the end of June, 3-2"); expect(d.parts[0].text).toBe("The Wexley Falls School Board voted 3-2 to close Lincoln Elementary at the end of June at its Thursday, June 11, meeting.");
  expect(d.parts.some((p) => /minutes of/.test(p.text))).toBe(false); expect(draft(meeting, facts, "b").parts[0].items).toEqual(["b"]);
  const known = facts.map((f) => `${f.title} ${f.mover} ${f.seconder} ${f.yes}-${f.no} ${f.votes.map((v) => v.name).join(" ")}`).join(" ") + " Wexley Falls School Board 11 2 0"; for (const p of d.parts) expect(strays(p.text, known), p.text).toEqual([]);
});
test("the mover's own words are put in the newspaper's voice", () => {
  const f = (g: Partial<Fact>): Fact => ({ id: "a", kind: "vote", at: 1, title: "", mover: "", seconder: "", outcome: "passed", yes: null, no: null, abstain: null, method: "voice", votes: [], amount: "", ...g });
  expect(sentence(f({ title: "Table the lunch contract until our next meeting, so we can see a second bid", outcome: "tabled" }), "the board")).toBe("The board agreed to put off the lunch contract until its next meeting.");
  expect(sentence(f({ kind: "money", title: "$1.24 million: Keeping it open costs $1,240,000 a year." }))).toBe("A speaker said: Keeping it open costs $1,240,000 a year.");
});
test("names and figures that no item holds are pointed out", () => {
  expect(strays("The board voted 4-1, and Pat Quimby spoke for $90,000.", "voted 3-2 $310,000 Marcus Bell")).toEqual(["4-1", "$90,000", "Pat", "Quimby"]); expect(strays("Bell said five buses is enough.", "Marcus Bell 5")).toEqual([]);
});

test("a partly heard roll call gives no count, and the story does not name a part as the whole", () => {
  const v = one("I move to adopt the noise ordinance. Clerk, call the roll.", "Beasley?", "Yes.", "Raman?", "Yes.", "Castellan?", "Yes.", "All right, next we turn to the library report.");
  expect(v).toMatchObject({ method: "roll call", yes: null, no: null }); expect(v.unsure).toContain("count"); expect(v.votes).toHaveLength(3);
  const f = { id: "x", kind: "vote", at: 9, title: "Adopt the noise ordinance", mover: "", seconder: "", outcome: "passed", yes: 3, no: 2, abstain: 0, method: "roll call", amount: "", votes: [{ name: "Owen Tackett", vote: "no" }] } as Fact, text = (g: Fact) => draft({ body: "Town Council", place: "", heldOn: "2026-12-29", title: "", seconds: 60 }, [g]).parts.map((p) => p.text).join(" ");
  expect(text(f)).toContain("Owen Tackett was among those who voted no."); expect(text({ ...f, votes: [...f.votes, { name: "Dale Huffner", vote: "no" }] })).toContain("Owen Tackett and Dale Huffner voted no.");
});
test("a show of hands, and a member who abstains", () => {
  expect(one("I move to buy a used fire engine for the volunteers.", "Second.", "All in favor, raise your hand.", "Four in favor.", "Opposed? None. The motion carries.")).toMatchObject({ outcome: "passed", method: "hands" });
  const v = one("I move to approve the paving contract with Tolland Pipe. Second.", "The clerk will call the roll.", "Beasley?", "Yes.", "Huffner?", "Abstain.", "Raman?", "Yes.", "Tackett?", "Yes.", "Castellan?", "Yes.", "The motion passes.");
  expect(v).toMatchObject({ yes: 4, no: 0, abstain: 1, outcome: "passed" }); expect(v.votes).toContainEqual({ name: "Dale Huffner", vote: "abstain" });
});
test("captions as YouTube Studio gives them, .sbv", () => {
  const t = readText("0:00:01.000,0:00:04.000\nIs there a motion to approve the agenda for tonight\n\n0:00:05.500,0:00:07.000\nSo moved and I will second that\n\n0:01:08.000,0:01:10.000\nAll in favor say aye please"); expect(t.words[0]).toEqual([1, "Is"]); expect(t.words.find((w) => w[1] === "All")![0]).toBe(68); expect(t.words.map((w) => w[1]).join(" ")).not.toMatch(/\d/);
});
test("a chair who says 'Move by' and 'Second by' names both people, and the next item keeps its own", () => {
  const roll = ["Roll call, please. Huffner? Yes. Raman? Yes. Tackett? Yes. Beasley? Yes. Castellan? Yes.", "Motion is carried."];
  const v = votes(["Number one, consider approving the paving contract with Tolland Pipe.", "Move by Huffner. Second by Raman. Questions or discussion?", ...roll, "Number two, consider adopting the parking ordinance for Main Street.", "By Beasley. Second. Second by Tackett. Any questions?", ...roll]);
  expect(v.map((x) => [x.title, x.mover, x.seconder])).toEqual([["Approve the paving contract with Tolland Pipe", "Dale Huffner", "Priya Raman"], ["Adopt the parking ordinance for Main Street", "Lorna Beasley", "Owen Tackett"]]);
});
test("the number of a resolution is not a count", () => {
  expect(one("I move that we adopt resolution twenty twenty six oh three, the budget amendment.", "Second.", "Roll call vote. Huffner? Yes. Raman? Yes. Beasley? Yes.", "Resolution twenty twenty six oh four is next.")).toMatchObject({ yes: null, no: null, outcome: "passed" });
});

const closing = ["Second.", "All those in favor?", "Aye.", "Opposed? The motion carries."], moved = (...rows: string[]) => { const v = one(...rows, ...closing); return [v.title, v.outcome]; };
test("a motion to move something keeps its verb, in the title, the headline and the first paragraph", () => {
  const asked = "move the Saturday market to Depot Street until October 30", roll = ["Second.", "The clerk will call the roll.", "Huffner?", "Yes.", "Raman?", "No.", "Tackett?", "Yes.", "Beasley?", "No.", "Castellan?", "Yes.", "The motion passes three to two."];
  const v = one(`I move to ${asked}.`, ...roll); expect(v).toMatchObject({ title: "Move the Saturday market to Depot Street until October 30", outcome: "passed", yes: 3, no: 2 });
  const d = draft({ body: "Sample Town Council", place: "", heldOn: "2027-05-11", title: "", seconds: 60 }, [fact({ ...v })]); expect(d.headline).toBe(`Sample Town Council votes to ${asked}, 3-2`); expect(d.parts[0].text).toBe(`The Sample Town Council voted 3-2 to ${asked} at its Tuesday, May 11, meeting.`);
});
test("other ways to say that something moves keep the verb too", () => {
  for (const [said, title] of [["I move that we move the Saturday market to Depot Street.", "Move the Saturday market to Depot Street"], ["Motion to move the town hall to Main Street.", "Move the town hall to Main Street"], ["I make a motion to move the library to Main Street.", "Move the library to Main Street"], ["I, Priya Raman, move to move the polling place to the school.", "Move the polling place to the school"], ["I'd like to make a motion that we move the council meeting to Tuesday.", "Move the council meeting to Tuesday"], ["I move to move $5,000 from the park fund to the road fund.", "Move $5,000 from the park fund to the road fund"], ["I move that we move to executive session.", "Move to executive session"]]) expect(moved(said), said).toEqual([title, "passed"]);
  expect(one("Is there a motion to move the farm stand to Oak Street?", "So moved.", ...closing).title).toBe("Move the farm stand to Oak Street"); expect(one("Next, consider moving the bus stop to Elm Street.", "So moved.", ...closing).title).toBe("Move the bus stop to Elm Street");
});
test("a move that only puts the motion still goes from the title", () => {
  for (const [said, title] of [["I move to approve the contract.", "Approve the contract"], ["I make a motion to move to approve the contract.", "Approve the contract"], ["I move, move to approve the contract.", "Approve the contract"], ["I move to move approval of the contract.", "Approve the contract"], ["I make a motion to move that we adopt the plan.", "Adopt the plan"], ["I make a motion to move the council adopt the plan.", "Adopt the plan"], ["I make a motion to move the fee be waived for the scouts.", "Waive the fee for the scouts"]]) expect(moved(said), said).toEqual([title, "passed"]);
});
test("moving a matter to a later meeting puts it off, moving a thing does not", () => {
  for (const s of ["I move to move the hearing to our next meeting.", "I move to move the item until October.", "I move that the matter be moved to the June meeting."]) expect(moved(s)[1], s).toBe("tabled"); expect(moved("I move that the market be moved to Depot Street until October 30.")).toEqual(["Move the market to Depot Street until October 30", "passed"]);
});
test("No. is an answer with a line of its own, and short for number only before a figure", () => {
  const rows = (...r: string[]) => linesOf(readText(["Welcome to this meeting of the town council, with a full agenda tonight, so let us start now and be very brief.", ...r].map((x, i) => `${clock(100 + i * 2)} ${x}`).join("\n"))).slice(1).map((l) => `${clock(l.at)} ${l.text}`);
  expect(rows("Linden?", "No.", "Maple?", "No.", "Mr. Alder?", "No.")).toEqual(["1:42 Linden?", "1:44 No.", "1:46 Maple?", "1:48 No.", "1:50 Mr. Alder?", "1:52 No."]);
  for (const s of ["Next is No. 12 on the agenda.", "We adopt Ordinance No. 2027-4 tonight.", "That is Resolution No. R-2027-4 again.", "We turn to Item No. Twelve now."]) expect(rows(s), s).toEqual([`1:42 ${s}`]);
  expect(rows("Linden? No. Maple? Yes.").map((x) => x.replace(/^\S+ /, ""))).toEqual(["Linden?", "No.", "Maple?", "Yes."]); expect(rows("Maple? No. 3-2, the motion passes.").map((x) => x.replace(/^\S+ /, ""))).toEqual(["Maple?", "No.", "3-2, the motion passes."]);
  expect(rows("Linden?", "No.", "12 people spoke.")).toEqual(["1:42 Linden?", "1:44 No.", "1:46 12 people spoke."]);
});
test("what these motions say today stays as it is", () => {
  const town = ["Fay Maple", "Cora Hazel", "June Birch", "Otto Linden", "Reed Alder"].map((name) => ({ name })), roll = (no: string[]) => ["The clerk will call the roll.", ...town.flatMap(({ name }) => [`${name.split(" ")[1]}?`, no.includes(name) ? "No." : "Yes."])];
  const t = talk("I move to open the town pool at 7 in the morning from June 14.", "Motion by Hazel, second by Linden.", "All those in favor?", "Aye.", "Opposed? The motion carries.", "I move to hold the Saturday market on Depot Street until October 30.", "Second.", ...roll(["Otto Linden", "Reed Alder"]), "The motion passes three to two.", "I move to close Mill Bridge for repairs from June 7 to June 18.", "Second.", ...roll(["Fay Maple"]), "The motion passes four to one.", "I move to buy a used snowplow for forty eight thousand dollars.", "Second.", ...roll([]), "The motion passes five to zero.");
  const v = findVotes(t, { members: town }); expect(v.map((x) => [x.title, x.outcome, x.yes, x.no])).toEqual([["Open the town pool at 7 in the morning from June 14", "passed", null, null], ["Hold the Saturday market on Depot Street until October 30", "passed", 3, 2], ["Close Mill Bridge for repairs from June 7 to June 18", "passed", 4, 1], ["Buy a used snowplow for $48,000", "passed", 5, 0]]);
  expect([v[0].mover, v[0].seconder]).toEqual(["Cora Hazel", "Otto Linden"]); const m = { body: "Sample Town Council", place: "", heldOn: "2027-05-11", title: "", seconds: 60 }, d = (i: number) => draft(m, [fact({ ...v[i] })]);
  expect(d(2).headline).toBe("Sample Town Council votes to close Mill Bridge for repairs from June 7 to June 18, 4-1"); expect(d(2).parts[0].text).toBe("The Sample Town Council voted 4-1 to close Mill Bridge for repairs from June 7 to June 18 at its Tuesday, May 11, meeting."); expect(d(1).parts[0].text).toContain("until October 30 at its Tuesday, May 11, meeting"); expect(d(0).parts[1].text).toContain("It was a voice vote and no count was read aloud.");
});
