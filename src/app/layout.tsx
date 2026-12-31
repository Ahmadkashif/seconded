import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { product } from "@config";
import { env } from "@/server/env";
import "./globals.css";

const aleo = localFont({ src: "../../node_modules/@fontsource-variable/aleo/files/aleo-latin-wght-normal.woff2", weight: "100 900", variable: "--aleo", display: "swap" });
const text = localFont({ src: "../../node_modules/@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2", weight: "100 900", variable: "--public", display: "swap" });

// The public address is only known when the server runs.
export const dynamic = "force-dynamic";
const say = "Give Seconded the recording of a council or school board meeting. It lists every motion it hears, with the moment it happened. You listen, put it right, and take a story built from what you checked.";
export const generateMetadata = (): Metadata => ({
  metadataBase: new URL(env.appUrl), title: { default: `${product.name}: find the votes in a public meeting`, template: `%s | ${product.name}` }, description: say,
  openGraph: { siteName: product.name, type: "website", description: say, images: [{ url: "/share.png", width: 1200, height: 630, alt: "A town council vote of three to two, with the names and the moment it was called" }] }, twitter: { card: "summary_large_image" },
});
export const viewport: Viewport = { themeColor: "#2c3a16" };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className={`${aleo.variable} ${text.variable}`}><body>{children}</body></html>;
}
