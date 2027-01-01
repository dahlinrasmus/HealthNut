import type { Unit } from "./units";

export interface Need {
  name: string;
  quantity: number | null;
  unit: Unit | null;
}

const key = (need: Need) => `${need.name.trim().toLocaleLowerCase("sv")}|${need.unit ?? ""}`;

/**
 * What to change on the list so it covers the needs. An amount already on the
 * list is raised, never added to, so adding the same recipe twice changes nothing.
 */
export function mergeIntoList<T extends Need & { id: string }>(list: T[], needs: Need[]) {
  const wanted = new Map<string, Need>();
  for (const need of needs) {
    const earlier = wanted.get(key(need));
    if (!earlier) wanted.set(key(need), { ...need });
    else if (need.quantity !== null) earlier.quantity = Math.round(((earlier.quantity ?? 0) + need.quantity) * 1000) / 1000;
  }

  const insert: Need[] = [];
  const raise: { id: string; quantity: number }[] = [];
  for (const [id, need] of wanted) {
    const existing = list.find((item) => key(item) === id);
    if (!existing) insert.push(need);
    else if (need.quantity !== null && need.quantity > (existing.quantity ?? 0)) {
      raise.push({ id: existing.id, quantity: need.quantity });
    }
  }
  return { insert, raise };
}
