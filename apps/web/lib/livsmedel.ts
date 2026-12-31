/** Generic foods from the Swedish Food Agency (Livsmedelsverket), CC BY 4.0. */
import type { Product } from "./product";

const API = "https://dataportal.livsmedelsverket.se/livsmedel/api/v1/livsmedel";
const WEEK = 7 * 86400;
const PAGE = 1000;

export interface Food {
  number: number;
  name: string;
  version: string;
}

type Json = Record<string, unknown>;

export function toFoods(response: unknown): Food[] {
  const list = (response as { livsmedel?: unknown } | null)?.livsmedel;
  if (!Array.isArray(list)) return [];
  return list.flatMap((raw: Json) => {
    const { nummer, namn, version } = raw ?? {};
    return typeof nummer === "number" && typeof namn === "string"
      ? [{ number: nummer, name: namn, version: typeof version === "string" ? version.slice(0, 10) : "" }]
      : [];
  });
}

/** Every word must occur; names that start with the first word come first. */
export function matchFoods(foods: Food[], query: string, limit = 8): Food[] {
  const words = query.toLocaleLowerCase("sv").split(/\s+/).filter(Boolean);
  const first = words[0];
  if (!first) return [];
  const rank = (name: string) => (name.startsWith(`${first} `) || name === first ? 0 : name.startsWith(first) ? 1 : 2);
  return foods
    .map((food) => ({ food, name: food.name.toLocaleLowerCase("sv") }))
    .filter(({ name }) => words.every((word) => name.includes(word)))
    .sort((a, b) => rank(a.name) - rank(b.name) || a.name.length - b.name.length)
    .slice(0, limit)
    .map(({ food }) => food);
}

/** Energy is listed twice under ENERC, so the unit picks kilocalories. */
export function toPer100(response: unknown): Product["per100"] {
  const list = Array.isArray(response) ? response : (response as { naringsvarden?: unknown } | null)?.naringsvarden;
  if (!Array.isArray(list)) return {};
  const value = (code: string, unit?: string) => {
    const hit = (list as Json[]).find(
      (n) => n?.euroFIRkod === code && (!unit || String(n.enhet).toLowerCase() === unit),
    );
    return typeof hit?.varde === "number" && hit.varde >= 0 ? hit.varde : undefined;
  };
  const per100: Product["per100"] = {};
  const fields = [["kcal", "ENERC", "kcal"], ["protein", "PROT"], ["carbs", "CHO"], ["fat", "FAT"]] as const;
  for (const [key, code, unit] of fields) {
    const found = value(code, unit);
    if (found !== undefined) per100[key] = found;
  }
  return per100;
}

async function get(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(10000), next: { revalidate: WEEK } });
  if (!response.ok) throw new Error(`Livsmedelsverket ${response.status}`);
  return response.json();
}

/** The API has no text search, so the whole list is fetched and cached. */
async function allFoods(): Promise<Food[]> {
  const page = (offset: number) => get(`${API}?offset=${offset}&limit=${PAGE}&sprak=1`);
  const first = await page(0);
  const total = (first as { _meta?: { totalRecords?: number } })._meta?.totalRecords ?? 0;
  const size = toFoods(first).length;
  const offsets: number[] = [];
  // Step by what was actually returned, in case the API caps the page size.
  for (let offset = size; size > 0 && offset < total && offsets.length < 200; offset += size) offsets.push(offset);
  const rest = await Promise.all(offsets.map(page));
  return [first, ...rest].flatMap(toFoods);
}

export async function searchFoods(query: string): Promise<Food[] | null> {
  try {
    return matchFoods(await allFoods(), query);
  } catch (error) {
    console.error("food search failed", error);
    return null;
  }
}

export async function getFood(number: number): Promise<(Food & { per100: Product["per100"] }) | null> {
  try {
    const food = (await allFoods()).find((f) => f.number === number);
    if (!food) return null;
    return { ...food, per100: toPer100(await get(`${API}/${number}/naringsvarden?sprak=1`)) };
  } catch (error) {
    console.error("food lookup failed", error);
    return null;
  }
}
