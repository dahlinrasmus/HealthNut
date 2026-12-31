import sv from "../messages/sv.json";

export default function PantryPage() {
  return (
    <main>
      <h1>{sv.pantry.title}</h1>
      <p>{sv.pantry.empty}</p>
    </main>
  );
}
