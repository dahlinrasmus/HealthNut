import Link from "next/link";
import sv from "../../messages/sv.json";
import { createClient } from "../../lib/supabase";
import { createRecipe } from "./actions";
import { RecipeFields } from "./recipe-fields";

export default async function RecipesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const recipes = await supabase.from("recipes").select("id, name, servings").order("name");
  if (recipes.error) console.error("reading recipes failed", recipes.error.message);

  return (
    <main>
      <p><Link href="/">← {sv.scan.back}</Link></p>
      <h1>{sv.recipes.title}</h1>
      {(error === "invalid" || error === "save") && (
        <p className="error" role="alert">{sv.pantry.errors[error]}</p>
      )}
      {recipes.error && (
        <p className="error" role="alert">
          {sv.recipes.failed} ({sv.login.errorCode}: {recipes.error.code})
        </p>
      )}
      {recipes.data?.length === 0 && <p>{sv.recipes.empty}</p>}
      <ul>
        {recipes.data?.map((recipe) => (
          <li key={recipe.id as string}>
            <Link href={`/recipes/${recipe.id}`}><strong>{recipe.name as string}</strong></Link>
          </li>
        ))}
      </ul>
      <details>
        <summary>{sv.recipes.add}</summary>
        <form action={createRecipe}>
          <RecipeFields />
          <button>{sv.recipes.create}</button>
        </form>
      </details>
    </main>
  );
}
