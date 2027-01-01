import type { Metadata } from "next";
import Link from "next/link";
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export const metadata: Metadata = { title: "Privacy", description: "What Seconded stores, why, and how to delete it.", alternates: { canonical: "/privacy" } };
export default function Page() {
  return (
    <div className="text"><h1>Privacy</h1><p>Last changed December 31, 2026.</p>
      <h2>What we store</h2><ul><li><strong>Your account:</strong> name, email address and a scrambled password.</li><li><strong>Your work:</strong> the sound of the recordings you add, their transcripts, the votes, your stories and corrections, and a record of who changed what.</li><li><strong>Notes from readers</strong> sent through a public vote record.</li><li><strong>Safety records:</strong> sign-in sessions with internet address and browser type, and short-lived counts that stop abuse.</li><li><strong>Messages</strong> sent through the contact form.</li></ul>
      <h2>Recordings</h2><p>When you add a video, your browser takes out the sound and sends only that. If your browser can’t read the file, the whole file is sent and kept with the meeting. The words are written down by a program on our own server. No recording or transcript is sent to another company to be read.</p>
      <h2>Voices</h2><p>We do not make voice prints, and we do not try to tell who is speaking by the sound of a voice.</p>
      <h2>What we use it for</h2><p>To run the service, keep your account safe, send the emails you ask for and answer you. We don’t sell it, show ads, or train any model with your work.</p>
      <h2>Who else handles it</h2><p>The company that hosts our server, the one that sends our email, and, when you pay, Stripe, which handles your card. Card numbers never reach our server.</p>
      <h2>Cookies</h2><p>One cookie keeps you signed in. There are no tracking cookies and no outside analytics.</p>
      <h2>How long we keep it</h2><p>Until you delete it. A sample workspace is deleted after 24 hours. Backups are replaced over time.</p>
      <h2>Your choices</h2><p>You can download or delete a meeting, a workspace or your account yourself. Once a story was marked ready, only an owner of the workspace can delete its meeting. If you are named in a public record and something is wrong, use the form on that page, which goes to the newsroom that wrote it. For anything else, <Link href="/contact">write to us</Link>.</p></div>
  );
}
