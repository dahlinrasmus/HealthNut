import sv from "../messages/sv.json";
import { LOCATIONS, type Location } from "../lib/item-input";
import { createClient } from "../lib/supabase";
import { addItem, removeFromItem, signOut } from "./actions";

interface Item {
  id: string;
  quantity: number;
  unit: string;
  location: Location;
  best_before: string | null;
  ingredients: { name: string } | null;
}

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

export default async function PantryPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const errorKey = ERRORS.find((e) => e === error);
  const supabase = await createClient();

  const [items, history] = await Promise.all([
    supabase
      .from("inventory_items")
      .select("id, quantity, unit, location, best_before, ingredients(name)")
      .gt("quantity", 0)
      .order("best_before", { nullsFirst: false }),
    supabase
      .from("inventory_transactions")
      .select("id, delta, type, created_at, inventory_items(unit, ingredients(name))")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  if (items.error) throw new Error(items.error.message);
  if (history.error) throw new Error(history.error.message);

  const rows = items.data as unknown as Item[];
  const entries = history.data as unknown as Entry[];

  return (
    <main>
      <h1>{sv.pantry.title}</h1>
      {errorKey && <p className="error" role="alert">{sv.pantry.errors[errorKey]}</p>}

      {rows.length === 0 && <p>{sv.pantry.empty}</p>}
      {LOCATIONS.map((location) => {
        const here = rows.filter((item) => item.location === location);
        if (here.length === 0) return null;
        return (
          <section key={location}>
            <h2>{sv.locations[location]}</h2>
            <ul>
              {here.map((item) => (
                <li key={item.id}>
                  <strong>{item.ingredients?.name}</strong> {number.format(item.quantity)} {item.unit}
                  {item.best_before && <div>{sv.pantry.bestBefore.replace(" (valfritt)", "")}: {item.best_before}</div>}
                  <form action={removeFromItem}>
                    <input type="hidden" name="itemId" value={item.id} />
                    <input type="hidden" name="remaining" value={String(item.quantity)} />
                    <input name="amount" inputMode="decimal" placeholder={sv.pantry.amount} aria-label={sv.pantry.amount} />
                    <div className="row">
                      <button name="intent" value="consumed">{sv.pantry.consumed}</button>
                      <button name="intent" value="discarded">{sv.pantry.discarded}</button>
                    </div>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <h2>{sv.pantry.add}</h2>
      <form action={addItem}>
        <label>
          {sv.pantry.name}
          <input name="name" maxLength={200} required />
        </label>
        <div className="row">
          <label>
            {sv.pantry.quantity}
            <input name="quantity" inputMode="decimal" required />
          </label>
          <label>
            {sv.pantry.unit}
            <select name="unit" defaultValue="st">
              {["st", "g", "kg", "ml", "dl", "l"].map((unit) => <option key={unit}>{unit}</option>)}
            </select>
          </label>
        </div>
        <label>
          {sv.pantry.location}
          <select name="location" defaultValue="pantry">
            {LOCATIONS.map((l) => <option key={l} value={l}>{sv.locations[l]}</option>)}
          </select>
        </label>
        <label>
          {sv.pantry.bestBefore}
          <input name="bestBefore" type="date" />
        </label>
        <button>{sv.pantry.save}</button>
      </form>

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
