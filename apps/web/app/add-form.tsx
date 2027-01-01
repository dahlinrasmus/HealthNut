import sv from "../messages/sv.json";
import { LOCATIONS, type Location } from "../lib/item-input";
import { addItem } from "./actions";

interface Props {
  name?: string;
  quantity?: string;
  unit?: string;
  location?: Location;
  /** Set after a scan. */
  barcode?: string;
  /** Set for a generic food from Livsmedelsverket. */
  foodNumber?: number;
  source?: "barcode" | "manual";
}

export function AddForm({ name = "", quantity = "", unit = "st", location = "pantry", barcode, foodNumber, source = "barcode" }: Props) {
  return (
    <form action={addItem}>
      {foodNumber !== undefined && <input type="hidden" name="foodNumber" value={foodNumber} />}
      {barcode && (
        <>
          <input type="hidden" name="source" value={source} />
          <input type="hidden" name="barcode" value={barcode} />
        </>
      )}
      <label>
        {sv.pantry.name}
        <input name="name" maxLength={200} defaultValue={name} required />
      </label>
      <div className="row">
        <label>
          {sv.pantry.quantity}
          <input name="quantity" inputMode="decimal" defaultValue={quantity} required />
        </label>
        <label>
          {sv.pantry.unit}
          <select name="unit" defaultValue={unit}>
            {["st", "g", "kg", "ml", "dl", "l"].map((u) => <option key={u}>{u}</option>)}
          </select>
        </label>
      </div>
      <label>
        {sv.pantry.location}
        <select name="location" defaultValue={location}>
          {LOCATIONS.map((l) => <option key={l} value={l}>{sv.locations[l]}</option>)}
        </select>
      </label>
      <label>
        {sv.pantry.bestBefore}
        <input name="bestBefore" type="date" />
      </label>
      <button>{sv.pantry.save}</button>
    </form>
  );
}
