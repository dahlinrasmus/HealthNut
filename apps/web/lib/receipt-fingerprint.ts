import type { Receipt } from "@healthnut/domain";
import { createHash } from "node:crypto";

/** The same receipt gives the same value. Use the rows as read, before any corrections. */
export function fingerprint({ store, date, items }: Receipt): string {
  const rows = items.map((item) => [item.printed, item.quantity, item.unit]);
  return createHash("sha256").update(JSON.stringify([store, date, rows])).digest("hex");
}
