import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { SignUpForm } from "@/client/account-forms";
export const metadata: Metadata = { title: "Create account" };
export default function Page() {
  return <div className="join"><div><h1>Create your account</h1><SignUpForm /><p>Have an account? <Link href="/sign-in">Sign in</Link></p></div>
    <aside><h2>What to have ready</h2><ul><li>The names of the members of one council or board, from the town’s website.</li><li>The recording of its last meeting, or the captions file.</li><li>About half an hour. A two-hour recording takes ten to twenty minutes to write down, and then you listen.</li></ul><p>The trial lasts {product.trialDays} days, with {product.trial.limits.hours} hours of recordings. It needs no card.</p></aside></div>;
}
