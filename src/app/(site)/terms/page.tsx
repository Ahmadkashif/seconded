import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export const metadata: Metadata = { title: "Terms", description: "The terms for using Seconded.", alternates: { canonical: "/terms" } };
export default function Page() {
  return (
    <div className="text"><h1>Terms</h1><p>Last changed December 31, 2026.</p>
      <h2>What you get</h2><p>Seconded writes down what was said in recordings of public meetings, lists motions, votes and sums of money, and drafts a story from the items you have checked.</p>
      <h2>What it is not</h2><p>It is not the official record of any meeting. It mishears words and misses votes. A person at your newsroom checks each item, and you are the publisher of what you print and of any public page you switch on.</p>
      <h2>Your files</h2><p>What you add stays yours. You give us permission to store it and make copies so that the service works. Add only recordings you may use. Don’t add closed sessions or private conversations.</p>
      <h2>Fair use</h2><p>Don’t try to reach other people’s data, overload the service, or use it to harass anyone.</p>
      <h2>Paying and stopping</h2><p>The trial lasts {product.trialDays} days and needs no card. Paid plans are charged each month until you cancel, and work until the end of the month you paid for. You can download everything at any time.</p>
      <h2>If something goes wrong</h2><p>We work to keep the service correct and running, but we can’t promise that it never fails. As far as the law allows, we are not responsible for losses beyond what you paid us in the last 12 months.</p><p>Questions? <Link href="/contact">Write to us</Link>.</p></div>
  );
}
