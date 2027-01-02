import { answer } from "@/server/api";
import { auth } from "@/server/auth";
/** A cookie of a session that has ended would make the library clear the new cookie too, and the first sign-in would seem to fail. So it is left out. */
async function fresh(req: Request): Promise<Request> {
  if (req.method !== "POST" || !req.headers.get("cookie") || !/\/sign-(?:in|up)\//.test(new URL(req.url).pathname)) return req;
  if (await auth().api.getSession({ headers: req.headers, query: { disableRefresh: true } })) return req;
  const headers = new Headers(req.headers);
  headers.delete("cookie");
  return new Request(req, { headers });
}
/** `answer` checks that a change came from our own site before the library sees it. */
const handle = (req: Request) => answer(req, async () => auth().handler(await fresh(req)));
export { handle as GET, handle as POST };
