import Link from "next/link";
import sv from "../messages/sv.json";
import { getFood } from "../lib/livsmedel";
import { AddForm } from "./add-form";

const number = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 1 });

/** The confirmation step for a generic food. */
export async function BasicFood({ foodNumber }: { foodNumber: number }) {
  const food = await getFood(foodNumber);

  return (
    <main>
      <p><Link href="/">← {sv.scan.back}</Link></p>
      <h1>{sv.scan.confirm}</h1>
      {!food && <p className="error" role="alert">{sv.food.failed}</p>}
      {food && (
        <>
          <p>
            {sv.scan.per100} g:{" "}
            {Object.entries(food.per100)
              .map(([key, value]) => `${sv.nutrients[key as keyof typeof sv.nutrients]} ${number.format(value)}`)
              .join(" · ")}
          </p>
          <p><small>{sv.food.attribution} {food.version}</small></p>
          <AddForm key={food.number} name={food.name} unit="g" foodNumber={food.number} source="manual" />
        </>
      )}
    </main>
  );
}
