import sv from "../messages/sv.json";
import { LOCATIONS } from "../lib/item-input";
import { addItem } from "./actions";

interface Props {
  name?: string;
  quantity?: string;
  unit?: string;
  fromBarcode?: boolean;
}

export function AddForm({ name = "", quantity = "", unit = "st", fromBarcode = false }: Props) {
  return (
    <form action={addItem}>
      {fromBarcode && <input type="hidden" name="source" value="barcode" />}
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
        <select name="location" defaultValue="pantry">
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
