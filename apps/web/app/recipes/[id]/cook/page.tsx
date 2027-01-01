import Link from "next/link";
import { notFound } from "next/navigation";
import sv from "../../../../messages/sv.json";
import { cookingPlan } from "../../../../lib/cooking";
import { createClient } from "../../../../lib/supabase";
import { cookRecipe } from "../../actions";
import { ConfirmButton } from "./confirm-button";

const number = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 1 });

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}

export default async function CookPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { error } = await searchParams;
  const plan = await cookingPlan(await createClient(), id);
  if (!plan) notFound();

  return (
    <main>
      <p><Link href={`/recipes/${id}`}>← {plan.name}</Link></p>
      <h1>{sv.cook.title}</h1>
      {error && (
        <p className="error" role="alert">
          {sv.pantry.errors.save} ({sv.login.errorCode}: {error})
        </p>
      )}

      {plan.takes.length === 0 && <p>{sv.cook.nothing}</p>}
      {plan.takes.length > 0 && (
        <>
          <h2>{sv.cook.takes}</h2>
          <ul>
            {plan.takes.map((take) => {
              const lot = plan.lots.find((l) => l.id === take.lotId)!;
              const name = plan.lines.find((line) => line.ingredientId === lot.ingredientId)?.name;
              return (
                <li key={take.lotId}>
                  <strong>{name}</strong> {number.format(take.amount)} {lot.unit} {sv.cook.of} {number.format(lot.quantity)} {lot.unit}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {plan.shortfalls.length > 0 && (
        <>
          <h2>{sv.cook.short}</h2>
          <ul>
            {plan.shortfalls.map((short) => (
              <li key={short.line} className="error">
                <strong>{plan.lines[short.line]!.name}</strong> {number.format(short.missing)} {plan.lines[short.line]!.unit}
              </li>
            ))}
          </ul>
        </>
      )}

      {plan.takes.length > 0 && (
        <form action={cookRecipe}>
          <input type="hidden" name="recipeId" value={id} />
          <ConfirmButton label={sv.cook.confirm} />
        </form>
      )}
    </main>
  );
}
