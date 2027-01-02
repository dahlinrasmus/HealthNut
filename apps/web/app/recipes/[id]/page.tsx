import { NUTRIENTS, perServing, stockOf, pieceWeightOf, volumeWeightOf, weightsFor, type Nutrients, type Unit } from "@healthnut/domain";
import Link from "next/link";
import { notFound } from "next/navigation";
import sv from "../../../messages/sv.json";
import { searchFoods } from "../../../lib/livsmedel";
import { createClient } from "../../../lib/supabase";
import { addLine, deleteRecipe, removeLine, saveBoxes, updateRecipe } from "../actions";
import { SubmitButton } from "../../submit-button";
import { RecipeFields } from "../recipe-fields";

const number = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 1 });
const UNITS = ["g", "kg", "ml", "dl", "l", "msk", "tsk", "krm", "st"] as const;

interface Line {
  id: string;
  ingredient_id: string;
  quantity: number;
  unit: Unit;
  ingredients: { name: string } | null;
}

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; q?: string; cooked?: string; boxes?: string }>;
}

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

export default async function RecipePage({ params, searchParams }: Props) {
  const { id } = await params;
  const { error, q, cooked, boxes } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const supabase = await createClient();

  const [recipe, lines, lots, nutrition, ingredients, foods] = await Promise.all([
    supabase.from("recipes").select("id, name, servings, instructions").eq("id", id).maybeSingle(),
    supabase
      .from("recipe_ingredients")
      .select("id, ingredient_id, quantity, unit, ingredients(name)")
      .eq("recipe_id", id)
      .order("created_at"),
    supabase.from("inventory_items").select("ingredient_id, quantity, unit").gt("quantity", 0),
    supabase.from("ingredient_nutrition").select("ingredient_id, per_100, per_unit"),
    supabase.from("ingredients").select("id, name").order("name"),
    query.length >= 2 ? searchFoods(query) : [],
  ]);
  if (!recipe.data) notFound();
  if (lines.error || lots.error) throw new Error((lines.error ?? lots.error)!.message);

  const values = new Map(
    (nutrition.data ?? []).map((n) => [
      n.ingredient_id as string,
      { per100: n.per_100 as Nutrients, perUnit: n.per_unit as "g" | "ml" },
    ]),
  );
  const rows = (lines.data as unknown as Line[]).map((line) => {
    const quantity = Number(line.quantity);
    const weights = weightsFor(line.ingredients?.name ?? "");
    const known = values.get(line.ingredient_id);
    const atHome = lots.data
      .filter((lot) => lot.ingredient_id === line.ingredient_id)
      .map((lot) => ({ quantity: Number(lot.quantity), unit: lot.unit as Unit }));
    return {
      ...line,
      quantity,
      weights,
      nutrition: known,
      stock: stockOf({ quantity, unit: line.unit }, atHome, weights),
      // Shown when a fixed weight is used, so the calculation can be checked.
      volume: line.unit === "ml" ? volumeWeightOf(line.ingredients?.name ?? "") : undefined,
      piece: line.unit === "st" ? pieceWeightOf(line.ingredients?.name ?? "") : undefined,
    };
  });
  const sums = perServing(rows, recipe.data.servings as number);
  const notCounted = rows.filter((row) => !perServing([row], 1).kcal.complete);

  return (
    <main>
      <p><Link href="/recipes">← {sv.recipes.title}</Link></p>
      <h1>{recipe.data.name}</h1>
      {(error === "invalid" || error === "save") && (
        <p className="error" role="alert">{sv.pantry.errors[error]}</p>
      )}

      {cooked === "1" && (
        <section>
          <p role="status">{sv.cook.done}</p>
          <h2>{sv.boxes.question}</h2>
          <form action={saveBoxes}>
            <input type="hidden" name="recipeId" value={id} />
            <label>
              {sv.boxes.fridge}
              <input name="fridge" type="number" inputMode="numeric" min={0} max={100} defaultValue={0} />
            </label>
            <label>
              {sv.boxes.freezer}
              <input name="freezer" type="number" inputMode="numeric" min={0} max={100} defaultValue={0} />
            </label>
            <small>{sv.boxes.hint}</small>
            <SubmitButton label={sv.boxes.save} />
          </form>
        </section>
      )}
      {boxes === "1" && <p role="status">{sv.boxes.saved}</p>}
      {rows.length > 0 && <p><Link className="button" href={`/recipes/${id}/cook`}>{sv.cook.start}</Link></p>}

      {rows.length > 0 && (
        <section>
          <h2>{sv.recipes.perServing} ({recipe.data.servings} {sv.recipes.servingsShort})</h2>
          <p>
            {NUTRIENTS.filter((n) => sums[n].amount > 0 || sums[n].complete).map((n) => (
              <span key={n}>
                {!sums[n].complete && `${sv.recipes.atLeast} `}
                {number.format(sums[n].amount)} {sv.nutrients[n]}
                <br />
              </span>
            ))}
          </p>
          {notCounted.length > 0 && (
            <p className="error">
              {sv.recipes.notCounted} {notCounted.map((row) => row.ingredients?.name).join(", ")}
            </p>
          )}
        </section>
      )}

      <h2>{sv.recipes.ingredients}</h2>
      <ul>
        {rows.map((row) => (
          <li key={row.id}>
            <form action={removeLine}>
              <input type="hidden" name="recipeId" value={id} />
              <input type="hidden" name="lineId" value={row.id} />
              <div>
                <strong>{row.ingredients?.name}</strong> {number.format(row.quantity)} {row.unit} ·{" "}
                <span className={row.stock === "enough" ? undefined : "error"}>{sv.recipes.stock[row.stock]}</span>
              </div>
              {row.volume && <small>1 dl = {row.volume.gPerDl} g ({sv.weights[row.volume.source]})</small>}
              {row.piece && <small>1 st ≈ {row.piece.gPerPiece} g ({sv.weights[row.piece.source]})</small>}
              <button>{sv.recipes.remove}</button>
            </form>
          </li>
        ))}
      </ul>

      {ingredients.data?.some((i) => !(i.name as string).startsWith("Matlåda: ")) && (
        <details>
          <summary>{sv.recipes.addOwn}</summary>
          <form action={addLine}>
            <input type="hidden" name="recipeId" value={id} />
            <select name="ingredientId" aria-label={sv.pantry.name}>
              {ingredients.data!.filter((i) => !(i.name as string).startsWith("Matlåda: ")).map((i) => <option key={i.id as string} value={i.id as string}>{i.name as string}</option>)}
            </select>
            <Measure />
            <SubmitButton label={sv.pantry.save} />
          </form>
        </details>
      )}

      <details open={query !== ""}>
        <summary>{sv.recipes.addBasic}</summary>
        <form action={`/recipes/${id}`} method="get" role="search">
          <input name="q" type="search" defaultValue={query} minLength={2} required placeholder={sv.recipes.searchBasic} aria-label={sv.recipes.searchBasic} />
          <button>{sv.scan.search}</button>
        </form>
        {foods === null && <p className="error" role="alert">{sv.food.failed}</p>}
        {query.length >= 2 && foods?.length === 0 && <p>{sv.find.none}</p>}
        <ul>
          {foods?.map((food) => (
            <li key={food.number}>
              <form action={addLine}>
                <input type="hidden" name="recipeId" value={id} />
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

      {recipe.data.instructions && (
        <>
          <h2>{sv.recipes.instructions}</h2>
          <p className="pre">{recipe.data.instructions}</p>
        </>
      )}

      <details>
        <summary>{sv.edit.title}</summary>
        <form action={updateRecipe}>
          <input type="hidden" name="recipeId" value={id} />
          <RecipeFields name={recipe.data.name} servings={recipe.data.servings} instructions={recipe.data.instructions} />
          <button>{sv.edit.save}</button>
        </form>
        <details>
          <summary>{sv.recipes.delete}</summary>
          <form action={deleteRecipe}>
            <input type="hidden" name="recipeId" value={id} />
            <button>{sv.recipes.confirmDelete}</button>
          </form>
        </details>
      </details>
    </main>
  );
}
