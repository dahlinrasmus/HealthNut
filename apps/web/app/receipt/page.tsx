import Link from "next/link";
import sv from "../../messages/sv.json";
import { ReceiptImport } from "./import";

export default function ReceiptPage() {
  return (
    <main>
      <p><Link href="/">← {sv.scan.back}</Link></p>
      <h1>{sv.receipt.title}</h1>
      <p><small>{sv.receipt.hint}</small></p>
      <ReceiptImport />
    </main>
  );
}
