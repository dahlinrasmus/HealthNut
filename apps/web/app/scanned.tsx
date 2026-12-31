import { isValidBarcode } from "@healthnut/domain";
import Link from "next/link";
import sv from "../messages/sv.json";
import { lookupBarcode } from "../lib/product";
import { findRemembered } from "../lib/remembered";
import { createClient } from "../lib/supabase";
import { AddForm } from "./add-form";

const number = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 1 });

/** The confirmation step after a scan. Nothing is saved until the form is sent. */
export async function Scanned({ barcode, fromSearch }: { barcode: string; fromSearch: boolean }) {
  const code = barcode.trim();
  const valid = isValidBarcode(code);
  // The household's own earlier answer wins over the public database.
  const known = valid ? await findRemembered(await createClient(), code) : null;
  const lookup = valid && !known ? await lookupBarcode(code) : null;
  const product = lookup?.status === "found" ? lookup.product : null;
  const per100 = Object.entries(known?.nutrition_per_100 ?? product?.per100 ?? {});
  const baseUnit = known?.unit ?? product?.size?.unit ?? "st";
  const amount = known?.quantity ?? product?.size?.amount ?? 1;

  return (
    <main>
      <p><Link href={fromSearch ? "/" : "/scan"}>← {fromSearch ? sv.scan.back : sv.scan.again}</Link></p>
      <h1>{sv.scan.confirm}</h1>
      {!valid && <p className="error" role="alert">{sv.scan.invalid}</p>}
      {lookup?.status === "notFound" && <p role="status">{sv.scan.notFound}</p>}
      {lookup?.status === "failed" && <p className="error" role="alert">{sv.scan.failed}</p>}
      {valid && (
        <>
          <p>{sv.scan.code}: {code}</p>
          {per100.length > 0 && (
            <p>
              {sv.scan.per100} {baseUnit === "ml" ? "ml" : "g"}:{" "}
              {per100.map(([key, value]) => `${sv.nutrients[key as keyof typeof sv.nutrients]} ${number.format(value)}`).join(" · ")}
            </p>
          )}
          {known && <p role="status">{sv.scan.remembered}</p>}
          {(product || per100.length > 0) && <p><small>{sv.scan.attribution}</small></p>}
          <AddForm
            key={code}
            name={known?.name ?? product?.name ?? ""}
            quantity={String(amount).replace(".", ",")}
            unit={baseUnit}
            location={known?.location ?? "pantry"}
            barcode={code}
            source={fromSearch ? "manual" : "barcode"}
          />
        </>
      )}
    </main>
  );
}
