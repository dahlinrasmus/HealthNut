import Link from "next/link";
import sv from "../../messages/sv.json";
import { Scanner } from "./scanner";

export default async function ScanPage({ searchParams }: { searchParams: Promise<{ added?: string }> }) {
  const { added } = await searchParams;

  return (
    <main>
      <p><Link href="/">← {sv.scan.back}</Link></p>
      <h1>{sv.scan.title}</h1>
      {added && <p role="status">{sv.scan.added}</p>}
      <Scanner />
      <form action="/" method="get">
        <label>
          {sv.scan.manual}
          <input name="barcode" inputMode="numeric" required />
        </label>
        <button>{sv.scan.search}</button>
      </form>
    </main>
  );
}
