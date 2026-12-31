import { isValidBarcode } from "@healthnut/domain";
import Link from "next/link";
import sv from "../messages/sv.json";
import { lookupBarcode } from "../lib/product";
import { AddForm } from "./add-form";

const number = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 1 });

/** The confirmation step after a scan. Nothing is saved until the form is sent. */
export async function Scanned({ barcode }: { barcode: string }) {
  const code = barcode.trim();
  const valid = isValidBarcode(code);
  const lookup = valid ? await lookupBarcode(code) : null;
  const product = lookup?.status === "found" ? lookup.product : null;
  const per100 = product ? Object.entries(product.per100) : [];

  return (
    <main>
      <p><Link href="/scan">← {sv.scan.again}</Link></p>
      <h1>{sv.scan.confirm}</h1>
      {!valid && <p className="error" role="alert">{sv.scan.invalid}</p>}
      {lookup?.status === "notFound" && <p role="status">{sv.scan.notFound}</p>}
      {lookup?.status === "failed" && <p className="error" role="alert">{sv.scan.failed}</p>}
      {valid && (
        <>
          <p>{sv.scan.code}: {code}</p>
          {per100.length > 0 && (
            <p>
              {sv.scan.per100} {product?.size?.unit ?? "g"}:{" "}
              {per100.map(([key, value]) => `${sv.nutrients[key as keyof typeof sv.nutrients]} ${number.format(value)}`).join(" · ")}
            </p>
          )}
          {product && <p><small>{sv.scan.attribution}</small></p>}
          <AddForm
            key={code}
            name={product?.name ?? ""}
            quantity={product?.size ? String(product.size.amount).replace(".", ",") : "1"}
            unit={product?.size?.unit ?? "st"}
            fromBarcode
          />
        </>
      )}
    </main>
  );
}
