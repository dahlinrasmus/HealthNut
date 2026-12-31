import { isUnit, convert, baseUnitOf } from "@healthnut/domain";

export interface Product {
  name: string;
  /** Package size in g or ml, or null when the source does not say. */
  size: { amount: number; unit: "g" | "ml" } | null;
  per100: { kcal?: number; protein?: number; carbs?: number; fat?: number };
}

type Json = Record<string, unknown>;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const amountOf = (value: unknown) => {
  const n = typeof value === "number" ? value : Number(text(value) || Number.NaN);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

/** Reads package texts such as "500 g", "1,5 l" or "6 x 33 cl". */
export function parsePackageSize(value: string): Product["size"] {
  const match = /^(?:(\d+)\s*[x×*]\s*)?(\d+(?:[.,]\d+)?)\s*([a-zA-Z]+)\s*(?:℮|e)?$/.exec(value.trim());
  if (!match) return null;
  const [, count = "1", number = "", rawUnit = ""] = match;
  const unit = rawUnit.toLowerCase();
  if (!isUnit(unit)) return null;
  const base = baseUnitOf(unit);
  if (base === "st") return null;
  const converted = convert(Number(count) * Number(number.replace(",", ".")), unit, base);
  return converted.ok && converted.amount > 0 ? { amount: converted.amount, unit: base } : null;
}

/** Maps an Open Food Facts response. Returns null if it has no usable name. */
export function toProduct(response: unknown): Product | null {
  const product = (response as { product?: Json } | null)?.product;
  if (!product) return null;

  const title = text(product.product_name_sv) || text(product.product_name);
  if (!title) return null;
  const brand = text(product.brands).split(",")[0]?.trim() ?? "";
  const name = brand && !title.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${title}` : title;

  const amount = amountOf(product.product_quantity);
  const unit = text(product.product_quantity_unit).toLowerCase();
  const size =
    amount && (unit === "g" || unit === "ml")
      ? { amount, unit: unit as "g" | "ml" }
      : parsePackageSize(text(product.quantity));

  const nutriments = (product.nutriments ?? {}) as Json;
  const per100: Product["per100"] = {};
  const fields = { kcal: "energy-kcal_100g", protein: "proteins_100g", carbs: "carbohydrates_100g", fat: "fat_100g" } as const;
  for (const [key, field] of Object.entries(fields)) {
    const value = amountOf(nutriments[field]);
    if (value !== undefined) per100[key as keyof typeof fields] = value;
  }

  return { name: name.slice(0, 200), size, per100 };
}

export type Lookup = { status: "found"; product: Product } | { status: "notFound" | "failed" };

/** Server-side lookup. The code must already be validated. */
export async function lookupBarcode(code: string): Promise<Lookup> {
  const fields = "product_name,product_name_sv,brands,product_quantity,product_quantity_unit,quantity,nutriments";
  try {
    const response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${fields}`, {
      headers: { "User-Agent": "HealthNut/0.1 (https://github.com/dahlinrasmus/HealthNut)" },
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 86400 },
    });
    if (response.status === 404) return { status: "notFound" };
    if (!response.ok) return { status: "failed" };
    const product = toProduct(await response.json());
    return product ? { status: "found", product } : { status: "notFound" };
  } catch (error) {
    console.error("barcode lookup failed", error);
    return { status: "failed" };
  }
}
