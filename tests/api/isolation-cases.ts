import { settled } from "@/product/listen";
import { addBody, addMeeting, items, sound } from "../meeting";
import type { Person } from "./helpers";

const at = (rest: string, recorded = false) => async (p: Person) => { const id = await addMeeting(p, "SECRET-A meeting", recorded ? { file: new File([sound], "council.webm") } : {}); await settled(); return `/api/meetings/${id}${rest}`; };

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/bodies/[id]": { make: async (p) => `/api/bodies/${await addBody(p)}`, change: { name: "stolen" } },
  "/api/items/[id]": { make: async (p) => `/api/items/${(await items(await addMeeting(p)))[0].id}`, change: { title: "stolen", state: "checked" } },
  "/api/meetings/[id]": { make: at(""), change: { title: "stolen" } },
  "/api/meetings/[id]/again": { make: at("/again") },
  "/api/meetings/[id]/audio": { make: at("/audio", true) },
  "/api/meetings/[id]/items": { make: at("/items"), change: { kind: "vote", at: 3, title: "stolen" } },
  "/api/meetings/[id]/lines": { make: at("/lines"), change: { from: 0, text: "stolen" } },
  "/api/meetings/[id]/out": { make: at("/out?as=words") },
  "/api/meetings/[id]/ready": { make: at("/ready"), change: { seen: [] } },
  "/api/meetings/[id]/story": { make: at("/story"), change: { headline: "stolen", parts: [] } },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/shared/[token]", "/api/contact"];
