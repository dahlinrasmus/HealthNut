import { expiryOf } from "@healthnut/domain";
import Link from "next/link";
import sv from "../messages/sv.json";
import type { Location } from "../lib/item-input";
import { removeFromItem } from "./actions";

export interface Item {
  id: string;
  ingredient_id: string;
  kcal?: number;
  kcalUnit?: string;
  isBox?: boolean;
  boxKcal?: number | null;
  best_before_estimated?: boolean;
  quantity: number;
  unit: string;
  location: Location;
  best_before: string | null;
  ingredients: { name: string } | null;
}

const number = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 3 });

/** One lot: a compact line that opens to the actions. */
export function ItemRow({ item, today }: { item: Item; today: string }) {
  const expiry = expiryOf(item.best_before, today);

  return (
    <li>
      <details>
        <summary>
          <strong>{item.ingredients?.name}</strong> {number.format(item.quantity)} {item.unit}
          {item.best_before && (
            <span className={expiry === "passed" || expiry === "soon" ? "error" : undefined}>
              {" · "}
              {expiry === "passed" ? sv.expiry.passed : sv.expiry.bestBefore} {item.best_before}
              {item.best_before_estimated && ` ${sv.boxes.estimated}`}
            </span>
          )}
          {item.kcal !== undefined && (
            <small>{` · ${number.format(item.kcal)} kcal/100 ${item.kcalUnit}`}</small>
          )}
          {typeof item.boxKcal === "number" && <small>{` · ${number.format(item.boxKcal)} ${sv.boxes.perBox}`}</small>}
        </summary>
        {item.isBox && <p><Link className="button" href="/log">{sv.boxes.eat}</Link></p>}
        <form action={removeFromItem}>
          <input type="hidden" name="itemId" value={item.id} />
          <input type="hidden" name="remaining" value={String(item.quantity)} />
          <input name="amount" inputMode="decimal" placeholder={sv.pantry.amount} aria-label={sv.pantry.amount} />
          <div className="row">
            <button name="intent" value="consumed">{sv.pantry.consumed}</button>
            <button name="intent" value="discarded">{sv.pantry.discarded}</button>
          </div>
          <Link className="button" href={`/item/${item.id}`}>{sv.edit.title}</Link>
        </form>
      </details>
    </li>
  );
}
