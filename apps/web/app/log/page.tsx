import { dayTotal, NUTRIENTS, type Nutrient } from "@healthnut/domain";
import { headers } from "next/headers";
import Link from "next/link";
import sv from "../../messages/sv.json";
import { isDay, shiftDay, today } from "../../lib/day";
import { searchFoods } from "../../lib/livsmedel";
import { createClient } from "../../lib/supabase";
import { SubmitButton } from "../submit-button";
import { logFood, logRecipe, removeEntry } from "./actions";

const number = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 1 });
const UNITS = ["g", "ml", "dl", "msk", "tsk", "st"] as const;

type Entry = { id: string; label: string; amount: number; unit: string } & Record<Nutrient, number | null>;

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

export default async function LogPage({ searchParams }: { searchParams: Promise<{ date?: string; q?: string; error?: string }> }) {
  const { date, q, error } = await searchParams;
  const now = today((await headers()).get("x-vercel-ip-timezone"));
  const day = date && isDay(date) ? date : now;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const supabase = await createClient();

  const [log, recipes, ingredients, foods] = await Promise.all([
    supabase.from("food_log").select("id, label, amount, unit, kcal, protein, carbs, fat").eq("eaten_on", day).order("created_at"),
    supabase.from("recipes").select("id, name").order("name"),
    supabase.from("ingredients").select("id, name").order("name"),
    query.length >= 2 ? searchFoods(query) : [],
  ]);
  if (log.error) console.error("reading food log failed", log.error.message);
  const entries = (log.data ?? []).map((row) => ({
    ...(row as Entry),
    amount: Number(row.amount),
    ...Object.fromEntries(NUTRIENTS.map((n) => [n, row[n] === null ? null : Number(row[n])])),
  })) as Entry[];
  const total = dayTotal(entries);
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
      {(error === "invalid" || error === "save") && <p className="error" role="alert">{sv.pantry.errors[error]}</p>}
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

      <ul>
        {entries.map((entry) => (
          <li key={entry.id}>
            <form action={removeEntry}>
              {hidden}
              <input type="hidden" name="id" value={entry.id} />
              <div>
                <strong>{entry.label}</strong> {number.format(entry.amount)} {entry.unit === "portion" ? sv.recipes.servingsShort : entry.unit}
                {" · "}
                {entry.kcal === null ? sv.log.unknown : `${number.format(entry.kcal)} kcal`}
              </div>
              <button>{sv.recipes.remove}</button>
            </form>
          </li>
        ))}
      </ul>

      {(recipes.data?.length ?? 0) > 0 && (
        <details>
          <summary>{sv.log.fromRecipe}</summary>
          <form action={logRecipe}>
            {hidden}
            <select name="recipeId" aria-label={sv.recipes.title}>
              {recipes.data!.map((r) => <option key={r.id as string} value={r.id as string}>{r.name as string}</option>)}
            </select>
            <input name="portions" inputMode="decimal" defaultValue="1" required aria-label={sv.recipes.servings} />
            <SubmitButton label={sv.pantry.save} />
          </form>
        </details>
      )}
      {(ingredients.data?.length ?? 0) > 0 && (
        <details>
          <summary>{sv.recipes.addOwn}</summary>
          <form action={logFood}>
            {hidden}
            <select name="ingredientId" aria-label={sv.pantry.name}>
              {ingredients.data!.map((i) => <option key={i.id as string} value={i.id as string}>{i.name as string}</option>)}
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
