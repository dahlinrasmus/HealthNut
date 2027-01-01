"use client";

import Link from "next/link";
import { useActionState } from "react";
import sv from "../../messages/sv.json";
import { LOCATIONS } from "../../lib/item-input";
import { addReceiptItems, readReceipt } from "./actions";
import type { Receipt } from "@healthnut/domain";

const UNITS = ["st", "g", "kg", "ml", "dl", "l"] as const;

function Review({ receipt, fingerprint, importedAt }: { receipt: Receipt; fingerprint: string; importedAt?: string | undefined }) {
  const [state, save, saving] = useActionState(addReceiptItems, {});

  if (state.added !== undefined) {
    return (
      <>
        <p role="status">{sv.receipt.added}: {state.added}</p>
        {state.failed!.length > 0 && (
          <p className="error" role="alert">{sv.receipt.failedRows} {state.failed!.join(", ")}</p>
        )}
        <p><Link className="button" href="/">{sv.scan.back}</Link></p>
      </>
    );
  }

  return (
    <form action={save}>
      <p>{receipt.items.length} {sv.receipt.found} {receipt.date}</p>
      <p className={receipt.matchesTotal ? undefined : "error"}>
        {receipt.matchesTotal ? sv.receipt.matches : sv.receipt.mismatch}
      </p>
      <p><small>{sv.receipt.check}</small></p>
      <input type="hidden" name="rows" value={receipt.items.length} />
      <input type="hidden" name="date" value={receipt.date ?? ""} />
      <input type="hidden" name="store" value={receipt.store} />
      <input type="hidden" name="fingerprint" value={fingerprint} />
      {(importedAt || state.duplicate) && (
        <>
          <p className="error" role="alert">
            {sv.receipt.twice}
            {importedAt && ` ${new Date(importedAt).toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" })}`}.
          </p>
          <label className="check">
            <input type="checkbox" name="again" required />
            {sv.receipt.anyway}
          </label>
        </>
      )}
      <ul>
        {receipt.items.map((item, row) => (
          <li key={row}>
            <label className="check">
              <input type="checkbox" name={`include-${row}`} defaultChecked={item.food} />
              {sv.receipt.include}
            </label>
            <input type="hidden" name={`printed-${row}`} value={item.printed} />
            <input type="hidden" name={`count-${row}`} value={item.count} />
            <input type="hidden" name={`weighed-${row}`} value={item.weighed ? "1" : "0"} />
            <input name={`name-${row}`} defaultValue={item.name} maxLength={200} aria-label={sv.pantry.name} />
            <div className="row">
              <input name={`quantity-${row}`} inputMode="decimal" defaultValue={String(item.quantity)} aria-label={sv.pantry.quantity} />
              <select name={`unit-${row}`} defaultValue={item.unit} aria-label={sv.pantry.unit}>
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
              <select name={`location-${row}`} defaultValue={item.location} aria-label={sv.pantry.location}>
                {LOCATIONS.map((l) => <option key={l} value={l}>{sv.locations[l]}</option>)}
              </select>
            </div>
            {item.remembered && <small>{sv.receipt.remembered}</small>}
            {!item.remembered && item.unit === "st" && item.food && (
              <small>
                {sv.receipt.noWeight}
                {item.count > 1 && ` ${sv.receipt.total} ${item.count} ${sv.receipt.packages}`}
              </small>
            )}
          </li>
        ))}
      </ul>
      <button disabled={saving}>{sv.receipt.save}</button>
    </form>
  );
}

export function ReceiptImport() {
  const [state, read, reading] = useActionState(readReceipt, {});

  return (
    <>
      <form action={read}>
        <input name="file" type="file" accept="application/pdf" required aria-label={sv.receipt.file} />
        <button disabled={reading}>{reading ? sv.receipt.reading : sv.receipt.read}</button>
      </form>
      {state.error && <p className="error" role="alert">{sv.receipt.errors[state.error]}</p>}
      {state.receipt && <Review
          key={JSON.stringify(state.receipt)}
          receipt={state.receipt}
          fingerprint={state.fingerprint!}
          importedAt={state.importedAt}
        />}
    </>
  );
}
