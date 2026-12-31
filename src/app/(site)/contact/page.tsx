import type { Metadata } from "next";
import { ContactForm } from "@/client/contact";
export const metadata: Metadata = { title: "Contact", description: "Write to Seconded." };
export default function Page() {
  return <div className="text narrow"><h1>Contact</h1><p>Ask about the product, a price for more councils, or a meeting that was read badly. For a meeting, tell us the council, the date and the time in the recording.</p><ContactForm /></div>;
}
