import sv from "../../messages/sv.json";

export function RecipeFields({ name, servings, instructions }: { name?: string; servings?: number; instructions?: string }) {
  return (
    <>
      <label>
        {sv.recipes.name}
        <input name="name" maxLength={200} defaultValue={name} required />
      </label>
      <label>
        {sv.recipes.servings}
        <input name="servings" type="number" inputMode="numeric" min={1} max={100} defaultValue={servings ?? 4} required />
      </label>
      <label>
        {sv.recipes.instructions}
        <textarea name="instructions" rows={6} maxLength={10000} defaultValue={instructions} />
      </label>
    </>
  );
}
