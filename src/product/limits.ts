import { db } from "../server/db.ts";
import { scoped } from "../server/scoped.ts";
import { dayOf, today } from "../server/zone.ts";

/** How to count each limit in product.config.ts. "members" and "storageMb" are counted elsewhere. */
export const counters: Record<string, (workspaceId: string) => number> = {
  bodies: (id) => scoped(id).count("body"),
  /** Hours of recordings this calendar month in the workspace's time zone, with the ones still waiting. */
  hours: (id) => {
    const rows = db().prepare("select seconds, created_at from heard where workspace_id = ? and created_at >= ?").all(id, new Date(Date.now() - 33 * 86400_000).toISOString()) as { seconds: number; created_at: string }[], month = today({ id }).slice(0, 7);
    return Math.round(rows.filter((r) => dayOf({ id }, r.created_at).startsWith(month)).reduce((n, r) => n + r.seconds, 0) / 36) / 100;
  },
};
