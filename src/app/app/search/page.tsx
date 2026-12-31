import type { Metadata } from "next";
import { Search } from "@/client/search";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Search" };
export default async function Page() { await pageWorkspace(); return <><h1>Search what was said</h1><Search start="" /></>; }
