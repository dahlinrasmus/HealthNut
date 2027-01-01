import Link from "next/link";
import { notFound } from "next/navigation";
import sv from "../../../../messages/sv.json";
import { cookingPlan } from "../../../../lib/cooking";
import { createClient } from "../../../../lib/supabase";
import { addMissing } from "../../../shopping/actions";
import { cookRecipe } from "../../actions";
import { SubmitButton } from "../../../submit-button";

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
              const lines = plan.lines.filter((line) => line.ingredientId === lot.ingredientId);
              return (
                <li key={take.lotId}>
                  <strong>{lines[0]?.name}</strong>
                  <div>{sv.cook.inRecipe}: {lines.map((line) => `${number.format(line.quantity)} ${line.unit}`).join(" + ")}</div>
                  <div>{sv.cook.deduct}: <strong>{number.format(take.amount)} {lot.unit}</strong></div>
                  <div>{sv.cook.after}: {number.format(lot.quantity - take.amount)} {lot.unit}</div>
                  {lines.length > 1 && <div className="error">{sv.cook.repeated}</div>}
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
          <form action={addMissing}>
            <input type="hidden" name="recipeId" value={id} />
            <SubmitButton label={sv.shopping.addMissing} />
          </form>
        </>
      )}

      {plan.takes.length > 0 && (
        <form action={cookRecipe}>
          <input type="hidden" name="recipeId" value={id} />
          <SubmitButton label={sv.cook.confirm} />
        </form>
      )}
    </main>
  );
}
