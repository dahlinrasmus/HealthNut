import { dayTotal, NUTRIENTS, type Nutrient } from "@healthnut/domain";
import { headers } from "next/headers";
import Link from "next/link";
import sv from "../../messages/sv.json";
import { isDay, MEALS, mealNow, shiftDay, today, type Meal } from "../../lib/day";
import { searchFoods } from "../../lib/livsmedel";
import { createClient } from "../../lib/supabase";
import { SubmitButton } from "../submit-button";
import { eatBox, logFood, logRecipe, removeEntry } from "./actions";

const number = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 1 });
const UNITS = ["g", "ml", "dl", "msk", "tsk", "st"] as const;

type Entry = { id: string; meal: Meal | null; label: string; amount: number; unit: string } & Record<Nutrient, number | null>;

function Measure() {
  return (
    <div className="row">
      <input name="quantity" inputMode="decimal" required placeholder={sv.pantry.quantity} aria-label={sv.pantry.quantity} />
      <select name="unit" aria-label={sv.pantry.unit}>
        {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
      </select>
    </div>
  );
}

function MealSelect({ value }: { value: Meal }) {
  return (
    <select name="meal" defaultValue={value} aria-label={sv.meals.label}>
      {MEALS.map((m) => <option key={m} value={m}>{sv.meals[m]}</option>)}
    </select>
  );
}

interface Box {
  item_id: string;
  kcal: number | null;
  inventory_items: { quantity: number; location: "fridge" | "freezer" | "pantry"; ingredients: { name: string } | null } | null;
}

export default async function LogPage({ searchParams }: { searchParams: Promise<{ date?: string; q?: string; error?: string }> }) {
  const { date, q, error } = await searchParams;
  const timeZone = (await headers()).get("x-vercel-ip-timezone");
  const now = today(timeZone);
  const meal = mealNow(timeZone);
  const day = date && isDay(date) ? date : now;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const supabase = await createClient();

  const [log, recipes, ingredients, foods, boxes] = await Promise.all([
    supabase.from("food_log").select("id, meal, label, amount, unit, kcal, protein, carbs, fat").eq("eaten_on", day).order("created_at"),
    supabase.from("recipes").select("id, name").order("name"),
    supabase.from("ingredients").select("id, name").order("name"),
    query.length >= 2 ? searchFoods(query) : [],
    supabase.from("meal_boxes").select("item_id, kcal, inventory_items(quantity, location, ingredients(name))"),
  ]);
  if (log.error) console.error("reading food log failed", log.error.message);
  const entries = (log.data ?? []).map((row) => ({
    ...(row as Entry),
    amount: Number(row.amount),
    ...Object.fromEntries(NUTRIENTS.map((n) => [n, row[n] === null ? null : Number(row[n])])),
  })) as Entry[];
  const total = dayTotal(entries);
  const groups = [...MEALS, null]
    .map((m) => ({ meal: m, items: entries.filter((entry) => (entry.meal ?? null) === m) }))
    .filter((group) => group.items.length > 0);
  const inStock = ((boxes.data ?? []) as unknown as Box[]).filter((box) => Number(box.inventory_items?.quantity) > 0);
  // Saved boxes have their own form, which also takes them out of stock.
  const own = (ingredients.data ?? []).filter((i) => !(i.name as string).startsWith("Matlåda: "));
  const hidden = <input type="hidden" name="date" value={day} />;

  return (
    <main>
      <p><Link href="/">← {sv.scan.back}</Link></p>
      <h1>{sv.log.title}</h1>
      <div className="row">
        <Link className="button" href={`/log?date=${shiftDay(day, -1)}`}>← {sv.log.previous}</Link>
        <Link className="button" href={`/log?date=${shiftDay(day, 1)}`}>{sv.log.next} →</Link>
      </div>
      <h2>{day === now ? `${sv.log.today} ${day}` : day}</h2>
      {(error === "invalid" || error === "save" || error === "tooMuch") && <p className="error" role="alert">{sv.pantry.errors[error]}</p>}
      {log.error && (
        <p className="error" role="alert">
          {sv.log.failed} ({sv.login.errorCode}: {log.error.code})
        </p>
      )}

      {entries.length > 0 && (
        <p>
          {NUTRIENTS.map((n) => (
            <span key={n}>
              {!total[n].complete && `${sv.recipes.atLeast} `}
              {number.format(total[n].amount)} {sv.nutrients[n]}
              <br />
            </span>
          ))}
        </p>
      )}
      {log.data && entries.length === 0 && <p>{sv.log.empty}</p>}

      {groups.map((group) => {
        const sum = dayTotal(group.items).kcal;
        return (
          <section key={group.meal ?? "other"}>
            <h3>
              {sv.meals[group.meal ?? "other"]} · {!sum.complete && `${sv.recipes.atLeast} `}
              {number.format(sum.amount)} kcal
            </h3>
            <ul>
              {group.items.map((entry) => (
                <li key={entry.id}>
                  <form action={removeEntry}>
                    {hidden}
                    <input type="hidden" name="id" value={entry.id} />
                    <div>
                      <strong>{entry.label}</strong> {number.format(entry.amount)}{" "}
                      {entry.unit === "portion" ? sv.recipes.servingsShort : entry.unit}
                      {" · "}
                      {entry.kcal === null ? sv.log.unknown : `${number.format(entry.kcal)} kcal`}
                    </div>
                    <button>{sv.recipes.remove}</button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {inStock.length > 0 && (
        <details>
          <summary>{sv.boxes.eat}</summary>
          <ul>
            {inStock.map((box) => (
              <li key={box.item_id}>
                <form action={eatBox}>
                  {hidden}
                  <input type="hidden" name="itemId" value={box.item_id} />
                  <div>
                    <strong>{box.inventory_items?.ingredients?.name}</strong> · {sv.locations[box.inventory_items!.location]} ·{" "}
                    {number.format(Number(box.inventory_items?.quantity))} {sv.boxes.left}
                    {box.kcal !== null && ` · ${number.format(Number(box.kcal))} ${sv.boxes.perBox}`}
                  </div>
                  <MealSelect value={meal} />
                  <input name="count" type="number" min={1} max={Number(box.inventory_items?.quantity)} defaultValue={1} required aria-label={sv.boxes.count} />
                  <SubmitButton label={sv.boxes.eatButton} />
                </form>
              </li>
            ))}
          </ul>
        </details>
      )}

      {(recipes.data?.length ?? 0) > 0 && (
        <details>
          <summary>{sv.log.fromRecipe}</summary>
          <form action={logRecipe}>
            {hidden}
            <MealSelect value={meal} />
            <select name="recipeId" aria-label={sv.recipes.title}>
              {recipes.data!.map((r) => <option key={r.id as string} value={r.id as string}>{r.name as string}</option>)}
            </select>
            <input name="portions" inputMode="decimal" defaultValue="1" required aria-label={sv.recipes.servings} />
            <SubmitButton label={sv.pantry.save} />
          </form>
        </details>
      )}
      {own.length > 0 && (
        <details>
          <summary>{sv.recipes.addOwn}</summary>
          <form action={logFood}>
            {hidden}
            <MealSelect value={meal} />
            <select name="ingredientId" aria-label={sv.pantry.name}>
              {own.map((i) => <option key={i.id as string} value={i.id as string}>{i.name as string}</option>)}
            </select>
            <Measure />
            <SubmitButton label={sv.pantry.save} />
          </form>
        </details>
      )}
      <details open={query !== ""}>
        <summary>{sv.recipes.addBasic}</summary>
        <form action="/log" method="get" role="search">
          {hidden}
          <input name="q" type="search" defaultValue={query} minLength={2} required placeholder={sv.recipes.searchBasic} aria-label={sv.recipes.searchBasic} />
          <button>{sv.scan.search}</button>
        </form>
        {foods === null && <p className="error" role="alert">{sv.food.failed}</p>}
        {query.length >= 2 && foods?.length === 0 && <p>{sv.find.none}</p>}
        <ul>
          {foods?.map((food) => (
            <li key={food.number}>
              <form action={logFood}>
                {hidden}
                <input type="hidden" name="foodNumber" value={food.number} />
                <strong>{food.name}</strong>
                <MealSelect value={meal} />
                <Measure />
                <SubmitButton label={sv.pantry.save} />
              </form>
            </li>
          ))}
        </ul>
        <p><small>{sv.food.source}</small></p>
      </details>
      <p><small>{sv.log.hint}</small></p>
    </main>
  );
}
