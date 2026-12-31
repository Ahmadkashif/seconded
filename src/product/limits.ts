import { db } from "../server/db.ts";
import { scoped } from "../server/scoped.ts";

/** How to count each limit in product.config.ts. "members" and "storageMb" are counted elsewhere. */
export const counters: Record<string, (workspaceId: string) => number> = {
  bodies: (id) => scoped(id).count("body"),
  /** Hours of recordings this calendar month, with the ones still waiting. */
  hours: (id) => Math.round((db().prepare("select coalesce(sum(seconds), 0) n from heard where workspace_id = ? and created_at >= ?").get(id, `${new Date().toISOString().slice(0, 7)}-01`) as { n: number }).n / 36) / 100,
};
