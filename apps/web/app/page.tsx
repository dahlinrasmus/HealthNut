import { expiryOf } from "@healthnut/domain";
import Link from "next/link";
import sv from "../messages/sv.json";
import { LOCATIONS } from "../lib/item-input";
import { createClient } from "../lib/supabase";
import { signOut } from "./actions";
import { AddForm } from "./add-form";
import { BasicFood } from "./basic-food";
import { ItemRow, type Item } from "./item-row";
import { Scanned } from "./scanned";

interface Entry {
  id: string;
  delta: number;
  type: keyof typeof sv.types;
  created_at: string;
  inventory_items: { unit: string; ingredients: { name: string } | null } | null;
}

const number = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Europe/Stockholm" });
const ERRORS = ["invalid", "tooMuch", "save"] as const;

export default async function PantryPage({ searchParams }: { searchParams: Promise<{ error?: string; barcode?: string; q?: string; from?: string; food?: string }> }) {
  const { error, barcode, q, from, food } = await searchParams;
  if (typeof food === "string" && /^\d{1,9}$/.test(food)) return <BasicFood foodNumber={Number(food)} />;
  if (typeof barcode === "string") return <Scanned barcode={barcode} fromSearch={from === "search"} />;

  const errorKey = ERRORS.find((e) => e === error);
  const supabase = await createClient();

  const [items, history, nutrition, boxes] = await Promise.all([
    supabase
      .from("inventory_items")
      .select("id, ingredient_id, quantity, unit, location, best_before, best_before_estimated, ingredients(name)")
      .gt("quantity", 0)
      .order("best_before", { nullsFirst: false }),
    supabase
      .from("inventory_transactions")
      .select("id, delta, type, created_at, inventory_items(unit, ingredients(name))")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("ingredient_nutrition").select("ingredient_id, per_100, per_unit"),
    supabase.from("meal_boxes").select("item_id, kcal"),
  ]);
  if (items.error) throw new Error(items.error.message);
  if (history.error) throw new Error(history.error.message);

  // Calories are extra information, so the pantry still shows if they cannot be read.
  if (nutrition.error) console.error("reading nutrition failed", nutrition.error.message);
  const energy = new Map(
    (nutrition.data ?? []).map((n) => [n.ingredient_id as string, n as { per_100: { kcal?: number }; per_unit: string }]),
  );
  const box = new Map((boxes.data ?? []).map((b) => [b.item_id as string, b.kcal === null ? null : Number(b.kcal)]));
  const all = (items.data as unknown as Item[]).map((item) => {
    if (box.has(item.id)) return { ...item, isBox: true, boxKcal: box.get(item.id) ?? null };
    const known = energy.get(item.ingredient_id);
    return known?.per_100.kcal === undefined ? item : { ...item, kcal: known.per_100.kcal, kcalUnit: known.per_unit };
  });
  const query = typeof q === "string" ? q.trim() : "";
  const wanted = query.toLocaleLowerCase("sv");
  const rows = all.filter((item) => item.ingredients?.name.toLocaleLowerCase("sv").includes(wanted));
  // en-CA formats as YYYY-MM-DD.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Stockholm" }).format(new Date());
  const urgent = rows.filter((item) => ["passed", "soon"].includes(expiryOf(item.best_before, today)));
  const entries = history.data as unknown as Entry[];

  return (
    <main>
      <h1>{sv.pantry.title}</h1>
      {errorKey && <p className="error" role="alert">{sv.pantry.errors[errorKey]}</p>}

      <p><Link className="button" href="/scan">{sv.scan.title}</Link></p>
      <p><Link className="button" href="/log">{sv.log.title}</Link></p>
      <p><Link className="button" href="/household">{sv.household.title}</Link></p>
      <p><Link className="button" href="/receipt">{sv.receipt.title}</Link></p>
      <p><Link className="button" href="/recipes">{sv.recipes.title}</Link></p>
      <p><Link className="button" href="/shopping">{sv.shopping.title}</Link></p>

      {all.length > 0 && (
        <form action="/" method="get" role="search">
          <input name="q" type="search" defaultValue={query} placeholder={sv.pantry.search} aria-label={sv.pantry.search} />
        </form>
      )}

      {all.length === 0 && <p>{sv.pantry.empty}</p>}
      {all.length > 0 && rows.length === 0 && <p>{sv.pantry.noMatch}</p>}

      {urgent.length > 0 && (
        <section>
          <h2>{sv.expiry.heading}</h2>
          <ul>{urgent.map((item) => <ItemRow key={item.id} item={item} today={today} />)}</ul>
        </section>
      )}

      {LOCATIONS.map((location) => {
        const here = rows.filter((item) => item.location === location && !urgent.includes(item));
        if (here.length === 0) return null;
        return (
          <section key={location}>
            <h2>{sv.locations[location]}</h2>
            <ul>{here.map((item) => <ItemRow key={item.id} item={item} today={today} />)}</ul>
          </section>
        );
      })}

      <h2>{sv.pantry.add}</h2>
      <form action="/find" method="get">
        <input name="q" type="search" minLength={2} required placeholder={sv.find.placeholder} aria-label={sv.find.placeholder} />
        <button>{sv.find.title}</button>
      </form>
      <details>
        <summary>{sv.find.manual}</summary>
        <AddForm />
      </details>

      {entries.length > 0 && (
        <details>
          <summary>{sv.pantry.history}</summary>
          <ul>
            {entries.map((entry) => (
              <li key={entry.id}>
                {date.format(new Date(entry.created_at))} · {sv.types[entry.type]} ·{" "}
                {entry.inventory_items?.ingredients?.name} ({number.format(Math.abs(entry.delta))} {entry.inventory_items?.unit})
              </li>
            ))}
          </ul>
        </details>
      )}

      <form action={signOut}>
        <button>{sv.pantry.signOut}</button>
      </form>
    </main>
  );
}
