import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
export const metadata: Metadata = { title: "How it works", description: "Add the recording, check each vote against the sound, and take the story and the vote record with you.", alternates: { canonical: "/how-it-works" } };
const steps: [string, string[], string, string, number, number][] = [
  ["Tell it who votes", ["Type the members’ names once for each council or board. Seconded uses the list to spell names and to read roll calls.", "You can also give it words to listen for, such as a road or a company, and a sum of money worth knowing about."], "council", "The form for a council, with members' names, words to listen for and a sum of money", 960, 600],
  ["Add the recording", ["Drop in the video or sound file, or captions, or a transcript. From a video, your browser takes out the sound and sends only that.", "A two-hour meeting takes a while to write down. You can close the page and come back."], "add", "The form for adding a meeting", 960, 600],
  ["Listen to each vote", ["Every vote has a time. Press it and you hear the moment. If it is right, say so. If a name or a count was not said aloud, you fill it in or leave it out.", "Each change keeps your name, the date and what it said before."], "check", "A vote with its result, the members who voted yes and no, and the transcript beside it", 960, 600],
  ["Edit the story", ["The draft is written by fixed rules from the votes you checked, with the closest vote or the largest sum first. You choose another lead if you know better.", "To quote someone, find the words in the transcript. The quote keeps its place in the recording, so you can hear it again before you print it."], "story", "The story editor with a headline and paragraphs, each with its time in the recording", 960, 600],
  ["Give readers the votes", ["Take the story as a Word file, a web page or plain text. Take the votes as a spreadsheet, from one meeting or from all of them.", "If you want, switch on a public page for the meeting. It shows checked votes and corrections, never your draft."], "record", "The public vote record of a meeting, with a correction at the top", 960, 600],
];
export default function Page() {
  return (
    <div className="how"><header><h1>From a two-hour recording to a story you can stand behind</h1><p className="lead">The program does the listening and the typing. You decide what is true.</p></header>
      <ol>{steps.map(([h, ps, img, alt, wide, high]) => <li key={h}><div><h2>{h}</h2>{ps.map((p) => <p key={p}>{p}</p>)}</div>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={`/how/${img}.webp`} alt={alt} width={wide} height={high} loading="lazy" /></li>)}</ol>
      <div className="row"><Do path="/api/sample" then="/app">Try it with sample data</Do><Link href="/method">See how well it hears</Link></div></div>
  );
}
