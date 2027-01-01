import Link from "next/link";
import { notFound } from "next/navigation";
import sv from "../../../messages/sv.json";
import { LOCATIONS } from "../../../lib/item-input";
import { createClient } from "../../../lib/supabase";
import { toWeights } from "../../../lib/weights";
import { saveWeights } from "../../weight-actions";
import { WeightFields } from "../../weight-fields";
import { updateItem } from "../../actions";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}

export default async function ItemPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from("inventory_items")
    .select("id, ingredient_id, quantity, unit, location, best_before, ingredients(name, density_g_per_ml, piece_weight_g)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const name = (data.ingredients as unknown as { name: string } | null)?.name ?? "";

  return (
    <main>
      <p><Link href="/">← {sv.scan.back}</Link></p>
      <h1>{sv.edit.title}</h1>
      {(error === "invalid" || error === "save") && (
        <p className="error" role="alert">{sv.pantry.errors[error]}</p>
      )}
      <form action={updateItem}>
        <input type="hidden" name="itemId" value={data.id} />
        <label>
          {sv.pantry.name}
          <input name="name" maxLength={200} defaultValue={name} required />
          <small>{sv.edit.nameHint}</small>
        </label>
        <label>
          {sv.pantry.quantity} ({data.unit})
          <input name="quantity" inputMode="decimal" defaultValue={String(data.quantity).replace(".", ",")} required />
        </label>
        <label>
          {sv.pantry.location}
          <select name="location" defaultValue={data.location}>
            {LOCATIONS.map((l) => <option key={l} value={l}>{sv.locations[l]}</option>)}
          </select>
        </label>
        <label>
          {sv.pantry.bestBefore}
          <input name="bestBefore" type="date" defaultValue={data.best_before ?? ""} />
        </label>
        <button>{sv.edit.save}</button>
      </form>

      <h2>{sv.weights.heading}</h2>
      <p><small>{sv.weights.hint}</small></p>
      <form action={saveWeights}>
        <input type="hidden" name="itemId" value={data.id} />
        <input type="hidden" name="ingredientId" value={data.ingredient_id} />
        <WeightFields weights={toWeights(data.ingredients as unknown as Record<string, unknown>)} density piece />
        <button>{sv.weights.save}</button>
      </form>
    </main>
  );
}
