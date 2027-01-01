import Link from "next/link";
import sv from "../../messages/sv.json";
import { createClient } from "../../lib/supabase";
import { SubmitButton } from "../submit-button";
import { addShoppingItem, clearBought, removeShoppingItem, setBought } from "./actions";

const number = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 1 });
const UNITS = ["st", "g", "kg", "ml", "dl", "l"] as const;

interface Item {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  bought: boolean;
}

function Row({ item }: { item: Item }) {
  return (
    <li>
      <div>
        <strong>{item.name}</strong>
        {item.quantity !== null && ` ${number.format(item.quantity)} ${item.unit}`}
      </div>
      <div className="row">
        <form action={setBought}>
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="bought" value={item.bought ? "0" : "1"} />
          <button>{item.bought ? sv.shopping.undo : sv.shopping.bought}</button>
        </form>
        {item.bought ? (
          <Link className="button" href={`/find?q=${encodeURIComponent(item.name)}`}>{sv.shopping.toPantry}</Link>
        ) : (
          <form action={removeShoppingItem}>
            <input type="hidden" name="id" value={item.id} />
            <button>{sv.recipes.remove}</button>
          </form>
        )}
      </div>
    </li>
  );
}

export default async function ShoppingPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const result = await supabase.from("shopping_items").select("id, name, quantity, unit, bought").order("name");
  if (result.error) console.error("reading shopping list failed", result.error.message);
  const items = (result.data ?? []) as Item[];
  const open = items.filter((item) => !item.bought);
  const bought = items.filter((item) => item.bought);

  return (
    <main>
      <p><Link href="/">← {sv.scan.back}</Link></p>
      <h1>{sv.shopping.title}</h1>
      {(error === "invalid" || error === "save") && (
        <p className="error" role="alert">{sv.pantry.errors[error]}</p>
      )}
      {result.error && (
        <p className="error" role="alert">
          {sv.shopping.failed} ({sv.login.errorCode}: {result.error.code})
        </p>
      )}

      <form action={addShoppingItem}>
        <input name="name" maxLength={200} required placeholder={sv.pantry.name} aria-label={sv.pantry.name} />
        <div className="row">
          <input name="quantity" inputMode="decimal" placeholder={sv.shopping.amount} aria-label={sv.shopping.amount} />
          <select name="unit" aria-label={sv.pantry.unit}>
            {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <SubmitButton label={sv.pantry.save} />
      </form>

      {result.data && open.length === 0 && <p>{sv.shopping.empty}</p>}
      <ul>{open.map((item) => <Row key={item.id} item={item} />)}</ul>

      {bought.length > 0 && (
        <section>
          <h2>{sv.shopping.boughtHeading}</h2>
          <ul>{bought.map((item) => <Row key={item.id} item={item} />)}</ul>
          <form action={clearBought}>
            <button>{sv.shopping.clear}</button>
          </form>
        </section>
      )}
    </main>
  );
}
