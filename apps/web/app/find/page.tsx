import Link from "next/link";
import sv from "../../messages/sv.json";
import { searchFoods } from "../../lib/livsmedel";
import { searchProducts } from "../../lib/product";
import { createClient } from "../../lib/supabase";

const number = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 1 });

interface Row {
  code: string;
  name: string;
  amount: number | null;
  unit: string | null;
  kcal: number | undefined;
}

function Result({ row }: { row: Row }) {
  return (
    <li>
      <Link href={`/?barcode=${row.code}&from=search`}>
        <strong>{row.name}</strong>
        <div>
          {row.amount !== null && `${number.format(row.amount)} ${row.unit} · `}
          {row.kcal === undefined ? sv.find.noCalories : `${number.format(row.kcal)} kcal/100 ${row.unit === "ml" ? "ml" : "g"}`}
        </div>
      </Link>
    </li>
  );
}

export default async function FindPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const searching = query.length >= 2;
  const supabase = await createClient();

  // The household's own products first; % and _ are wildcards in ilike.
  const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const [saved, found, basics] = searching
    ? await Promise.all([
        supabase
          .from("household_products")
          .select("barcode, name, quantity, unit, nutrition_per_100")
          .ilike("name", pattern)
          .limit(10),
        searchProducts(query),
        searchFoods(query),
      ])
    : [null, { hits: [] }, []];

  const own: Row[] = (saved?.data ?? []).map((p) => ({
    code: p.barcode as string,
    name: p.name as string,
    amount: Number(p.quantity),
    unit: p.unit as string,
    kcal: (p.nutrition_per_100 as { kcal?: number } | null)?.kcal,
  }));
  const others: Row[] = ("error" in found ? [] : found.hits)
    .filter((hit) => !own.some((row) => row.code === hit.code))
    .map((hit) => ({
      code: hit.code,
      name: hit.name,
      amount: hit.size?.amount ?? null,
      unit: hit.size?.unit ?? null,
      kcal: hit.per100.kcal,
    }));

  return (
    <main>
      <p><Link href="/">← {sv.scan.back}</Link></p>
      <h1>{sv.find.title}</h1>
      <form action="/find" method="get" role="search">
        <input name="q" type="search" defaultValue={query} minLength={2} required placeholder={sv.find.placeholder} aria-label={sv.find.placeholder} />
        <button>{sv.scan.search}</button>
      </form>

      {own.length > 0 && (
        <section>
          <h2>{sv.find.own}</h2>
          <ul>{own.map((row) => <Result key={row.code} row={row} />)}</ul>
        </section>
      )}
      {basics && basics.length > 0 && (
        <section>
          <h2>{sv.food.heading}</h2>
          <ul>
            {basics.map((food) => (
              <li key={food.number}>
                <Link href={`/?food=${food.number}`}><strong>{food.name}</strong></Link>
              </li>
            ))}
          </ul>
          <p><small>{sv.food.source}</small></p>
        </section>
      )}
      {basics === null && <p className="error" role="alert">{sv.food.failed}</p>}
      {others.length > 0 && (
        <section>
          <h2>Open Food Facts</h2>
          <ul>{others.map((row) => <Result key={row.code} row={row} />)}</ul>
          <p><small>{sv.scan.attribution}</small></p>
        </section>
      )}
      {"error" in found && (
        <p className="error" role="alert">
          {sv.find.failed} ({sv.login.errorCode}: {found.error})
        </p>
      )}
      {searching && !("error" in found) && own.length + others.length + (basics?.length ?? 0) === 0 && <p>{sv.find.none}</p>}
      {searching && <p><Link href="/">{sv.find.manual}</Link></p>}
    </main>
  );
}
