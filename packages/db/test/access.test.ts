import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const migrations = new URL("../../../supabase/migrations/", import.meta.url);
const ANNA = "00000000-0000-0000-0000-00000000000a";
const BERT = "00000000-0000-0000-0000-00000000000b";

let db: PGlite;
let annaHome: string;
let flour: string;
let item: string;

async function as(user: string | null) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ""]);
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
}

async function one<T>(sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await db.query<{ v: T }>(sql, params);
  return rows[0]!.v;
}

const count = (table: string) => one<number>(`select count(*)::int as v from ${table}`);
const change = (delta: number, type: string) =>
  one<string>("select record_inventory_change($1, $2, $3) as v", [item, delta, type]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(new URL("./supabase-stub.sql", import.meta.url), "utf8"));
  for (const file of readdirSync(migrations).sort()) {
    await db.exec(readFileSync(new URL(file, migrations), "utf8"));
  }
  await db.query("insert into auth.users (id) values ($1), ($2)", [ANNA, BERT]);

  await as(ANNA);
  annaHome = await one("select id as v from households");
  flour = await one("insert into ingredients (household_id, name) values ($1, 'Vetemjöl') returning id as v", [annaHome]);
  item = await one("select add_inventory_item($1, $2, 1000, 'g', 'pantry') as v", [annaHome, flour]);
});

describe("pantry", () => {
  it("gives each new user their own household", async () => {
    await as(BERT);
    expect(await count("households")).toBe(1);
    expect(await one("select id as v from households")).not.toBe(annaHome);
  });

  it("keeps quantity and history in step", async () => {
    await as(ANNA);
    expect(Number(await change(-250, "consumed"))).toBe(750);
    expect(Number(await one("select sum(delta) as v from inventory_transactions"))).toBe(750);
  });

  it("refuses to go below zero or use the wrong sign", async () => {
    await as(ANNA);
    await expect(change(-9999, "consumed")).rejects.toThrow("insufficient_quantity");
    await expect(change(5, "consumed")).rejects.toThrow("check constraint");
    expect(Number(await one("select quantity as v from inventory_items"))).toBe(750);
  });

  it("blocks direct writes that would skip the history", async () => {
    await as(ANNA);
    await expect(db.query("update inventory_items set quantity = 1")).rejects.toThrow("permission denied");
    await expect(db.query("delete from inventory_transactions")).rejects.toThrow("permission denied");
  });
});

describe("isolation between households", () => {
  it("hides another household's data", async () => {
    await as(BERT);
    expect(await count("ingredients")).toBe(0);
    expect(await count("inventory_items")).toBe(0);
    expect(await count("inventory_transactions")).toBe(0);
    expect(await count("household_members")).toBe(1);
  });

  it("stops another household from writing", async () => {
    await as(BERT);
    await expect(change(-1, "consumed")).rejects.toThrow("not_a_member");
    await expect(
      db.query("select add_inventory_item($1, $2, 1, 'g', 'pantry')", [annaHome, flour]),
    ).rejects.toThrow("not_a_member");
    const bertHome = await one<string>("select id as v from households");
    await expect(
      db.query("select add_inventory_item($1, $2, 1, 'g', 'pantry')", [bertHome, flour]),
    ).rejects.toThrow("unknown_ingredient");
    await expect(
      db.query("insert into household_members values ($1, $2, 'owner')", [annaHome, BERT]),
    ).rejects.toThrow("permission denied");
  });

  it("gives signed-out visitors nothing", async () => {
    await as(null);
    await expect(count("inventory_items")).rejects.toThrow("permission denied");
    await expect(change(-1, "consumed")).rejects.toThrow("permission denied");
  });
});

describe("remembered products", () => {
  const insert = (household: string) =>
    db.query(
      `insert into household_products (household_id, barcode, name, quantity, unit, location)
       values ($1, '73513537', 'Mjölk', 1000, 'ml', 'fridge')`,
      [household],
    );

  it("are private to the household", async () => {
    await as(ANNA);
    await insert(annaHome);
    expect(await count("household_products")).toBe(1);

    await as(BERT);
    expect(await count("household_products")).toBe(0);
    await expect(insert(annaHome)).rejects.toThrow("row-level security");
    await db.query("update household_products set name = 'x'");
    await db.query("delete from household_products");

    await as(ANNA);
    expect(await one("select name as v from household_products")).toBe("Mjölk");
  });

  it("are closed to signed-out visitors", async () => {
    await as(null);
    await expect(count("household_products")).rejects.toThrow("permission denied");
  });
});

describe("ingredient nutrition", () => {
  const insert = (household: string, ingredient: string) =>
    db.query(
      `insert into ingredient_nutrition (household_id, ingredient_id, per_100, per_unit, source, source_ref)
       values ($1, $2, '{"kcal": 364}', 'g', 'livsmedelsverket', '1')`,
      [household, ingredient],
    );

  it("is private and cannot point at another household's ingredient", async () => {
    await as(ANNA);
    await insert(annaHome, flour);

    await as(BERT);
    expect(await count("ingredient_nutrition")).toBe(0);
    const bertHome = await one<string>("select id as v from households");
    await expect(insert(annaHome, flour)).rejects.toThrow("row-level security");
    await expect(insert(bertHome, flour)).rejects.toThrow("row-level security");
  });
});

describe("recipes", () => {
  it("are private and cannot mix households", async () => {
    await as(ANNA);
    const recipe = await one<string>(
      "insert into recipes (household_id, name, servings) values ($1, 'Bröd', 4) returning id as v",
      [annaHome],
    );
    const line = (household: string) =>
      db.query(
        "insert into recipe_ingredients (household_id, recipe_id, ingredient_id, quantity, unit) values ($1, $2, $3, 500, 'g')",
        [household, recipe, flour],
      );
    await line(annaHome);

    await as(BERT);
    expect(await count("recipes")).toBe(0);
    expect(await count("recipe_ingredients")).toBe(0);
    await expect(line(annaHome)).rejects.toThrow("row-level security");
    const bertHome = await one<string>("select id as v from households");
    await expect(line(bertHome)).rejects.toThrow(/row-level security|foreign key/);

    await as(ANNA);
    await db.query("delete from recipes");
    expect(await count("recipe_ingredients")).toBe(0);
  });
});

describe("cooking", () => {
  const cook = (amount: number) =>
    db.query("select cook_items($1::jsonb)", [JSON.stringify([{ item_id: item, amount }])]);

  it("takes from the pantry and records it", async () => {
    await as(ANNA);
    const before = Number(await one("select quantity as v from inventory_items where id = $1", [item]));
    await cook(100);
    expect(Number(await one("select quantity as v from inventory_items where id = $1", [item]))).toBe(before - 100);
    expect(await one("select source as v from inventory_transactions where type = 'cooked'")).toBe("recipe");
  });

  it("changes nothing when one amount is too large", async () => {
    await as(ANNA);
    const before = await count("inventory_transactions");
    await expect(
      db.query("select cook_items($1::jsonb)", [
        JSON.stringify([{ item_id: item, amount: 1 }, { item_id: item, amount: 99999 }]),
      ]),
    ).rejects.toThrow("insufficient_quantity");
    expect(await count("inventory_transactions")).toBe(before);
  });

  it("is closed to other households and visitors", async () => {
    await as(BERT);
    await expect(cook(1)).rejects.toThrow("not_a_member");
    await as(null);
    await expect(cook(1)).rejects.toThrow("permission denied");
  });
});

describe("shopping list", () => {
  const insert = (household: string) =>
    db.query("insert into shopping_items (household_id, name) values ($1, 'Mjölk')", [household]);

  it("is private to the household", async () => {
    await as(ANNA);
    await insert(annaHome);

    await as(BERT);
    expect(await count("shopping_items")).toBe(0);
    await expect(insert(annaHome)).rejects.toThrow("row-level security");

    await as(null);
    await expect(count("shopping_items")).rejects.toThrow("permission denied");
  });
});

describe("receipt names", () => {
  const insert = (household: string) =>
    db.query(
      "insert into receipt_names (household_id, store, printed, name, per_count, unit, location) values ($1, 'ica', 'Mjölk', 'Mjölk', 1000, 'ml', 'fridge')",
      [household],
    );

  it("are private to the household", async () => {
    await as(ANNA);
    await insert(annaHome);

    await as(BERT);
    expect(await count("receipt_names")).toBe(0);
    await expect(insert(annaHome)).rejects.toThrow("row-level security");

    await as(null);
    await expect(count("receipt_names")).rejects.toThrow("permission denied");
  });
});

describe("receipt imports", () => {
  const insert = (household: string) =>
    db.query("insert into receipt_imports (household_id, fingerprint) values ($1, $2)", [household, "a".repeat(64)]);

  it("are private to the household", async () => {
    await as(ANNA);
    await insert(annaHome);

    await as(BERT);
    expect(await count("receipt_imports")).toBe(0);
    await expect(insert(annaHome)).rejects.toThrow("row-level security");
  });
});

describe("shared households", () => {
  const CARA = "00000000-0000-0000-0000-00000000000c";
  const DAN = "00000000-0000-0000-0000-00000000000d";
  const home = () => one<string>("select id as v from households");
  const invite = () => one<string>("select create_invite() as v");
  const join = (code: string) => db.query("select join_household($1)", [code]);
  const claim = (household: string) =>
    db.query("insert into receipt_imports (household_id, fingerprint) values ($1, $2)", [household, "c".repeat(64)]);
  let caraHome: string;
  let danHome: string;

  beforeAll(async () => {
    await db.exec("reset role");
    await db.query("insert into auth.users (id, email) values ($1, 'cara@example.com'), ($2, 'dan@example.com')", [CARA, DAN]);
    await as(CARA);
    caraHome = await home();
    await db.query("insert into shopping_items (household_id, name) values ($1, 'Kaffe')", [caraHome]);
    await claim(caraHome);
    await as(DAN);
    danHome = await home();
    await db.query("insert into shopping_items (household_id, name) values ($1, 'Te')", [danHome]);
  });

  it("lets an invited person see and use the shared data, including receipts", async () => {
    await as(CARA);
    const code = await invite();
    await as(DAN);
    await join(code.toLowerCase());
    expect(await home()).toBe(caraHome);
    expect(await one("select name as v from shopping_items")).toBe("Kaffe");
    await expect(claim(caraHome)).rejects.toThrow("duplicate key");
    expect(await count("household_overview()")).toBe(2);
    // The own household is closed while sharing.
    await expect(db.query("insert into shopping_items (household_id, name) values ($1, 'X')", [danHome])).rejects.toThrow("row-level security");
  });

  it("uses a code once and lets only the owner invite or remove", async () => {
    await as(DAN);
    await expect(invite()).rejects.toThrow("not_owner");
    await expect(db.query("select remove_member($1)", [CARA])).rejects.toThrow("not_allowed");
    await expect(db.query("select * from household_invites")).rejects.toThrow("permission denied");
    await as(CARA);
    const code = await invite();
    await as(BERT);
    await join(code);
    await db.query("select remove_member()");
    await expect(join(code)).rejects.toThrow("invalid_code");
  });

  it("returns a removed member to their own data", async () => {
    await as(CARA);
    await db.query("select remove_member($1)", [DAN]);
    await as(DAN);
    expect(await home()).toBe(danHome);
    expect(await one("select name as v from shopping_items")).toBe("Te");
  });
});

describe("food log", () => {
  const insert = () =>
    db.query("insert into food_log (eaten_on, label, amount, unit, kcal) values ('2027-01-01', 'Gröt', 1, 'portion', 300)");

  it("is personal, also within a household", async () => {
    await as(ANNA);
    await insert();
    const code = await one<string>("select create_invite() as v");

    await as(BERT);
    await db.query("select join_household($1)", [code]);
    expect(await count("food_log")).toBe(0);
    await expect(
      db.query("insert into food_log (user_id, eaten_on, label, amount, unit) values ($1, '2027-01-01', 'X', 1, 'g')", [ANNA]),
    ).rejects.toThrow("row-level security");
    await db.query("select remove_member()");

    await as(null);
    await expect(count("food_log")).rejects.toThrow("permission denied");
  });
});

describe("meal boxes", () => {
  let recipe: string;
  const add = (fridge: number, freezer: number) =>
    db.query("select add_meal_boxes($1, $2, $3, '2027-01-05', 500, 30, 40, 20)", [recipe, fridge, freezer]);
  const eat = (id: string, boxes: number) =>
    db.query("select eat_meal_box($1, $2, '2027-01-02', 'lunch')", [id, boxes]);
  const fridgeBox = () =>
    one<string>("select b.item_id as v from meal_boxes b join inventory_items i on i.id = b.item_id where i.location = 'fridge'");

  it("saves boxes in the fridge and freezer", async () => {
    await as(ANNA);
    const home = await one<string>("select household_id as v from household_members where user_id = $1 and active", [ANNA]);
    recipe = await one("insert into recipes (household_id, name, servings) values ($1, 'Gryta', 4) returning id as v", [home]);
    await add(2, 3);
    expect(await count("meal_boxes")).toBe(2);
    expect(await one("select best_before_estimated as v from inventory_items where id = $1", [await fridgeBox()])).toBe(true);
    await expect(add(0, 0)).rejects.toThrow("invalid_count");
  });

  it("takes a box from stock and logs it in one step", async () => {
    await as(ANNA);
    const id = await fridgeBox();
    await eat(id, 2);
    expect(Number(await one("select quantity as v from inventory_items where id = $1", [id]))).toBe(0);
    expect(Number(await one("select kcal as v from food_log where meal = 'lunch'"))).toBe(1000);
    await expect(eat(id, 1)).rejects.toThrow("insufficient_quantity");
    expect(await one("select count(*)::int as v from food_log where meal = 'lunch'")).toBe(1);
  });

  it("is closed to other households", async () => {
    await as(ANNA);
    const id = await one<string>("select item_id as v from meal_boxes limit 1");
    await as(BERT);
    expect(await count("meal_boxes")).toBe(0);
    await expect(add(1, 0)).rejects.toThrow("not_a_member");
    await expect(eat(id, 1)).rejects.toThrow("not_a_member");
  });
});
