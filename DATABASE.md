# Database

Schema lives in `supabase/migrations`. Access tests are in `packages/db` and run on
PGlite (in-process Postgres) with a small stand-in for Supabase's `auth` schema.

| Table | Purpose |
| --- | --- |
| `profiles`, `households`, `household_members` | People and shared ownership |
| `ingredients` | What a food is; `household_id` null means shared catalog |
| `inventory_items` | One lot: amount left, unit, location, dates |
| `inventory_transactions` | Append-only history with type, source and actor |
| `ingredient_nutrition` | Values per 100 g or ml for a household's ingredients, with source and version |
| `recipes`, `recipe_ingredients` | Household recipes; nutrition is calculated when shown, not stored |
| `shopping_items` | The household's shopping list |
| `receipt_names` | What the household confirmed for a printed receipt name |
| `receipt_imports` | Hashes of added receipts, to point out a second import |
| `meal_boxes` | Nutrition per box for lunch boxes saved from cooking; shared with the household |
| `food_log` | What each person has eaten; private to that person |
| `household_products` | What the household confirmed per barcode, with Open Food Facts nutrition |

Rules:

- Row Level Security is on for every table. `anon` has no access.
- Quantity changes only through `add_inventory_item` and `record_inventory_change`,
  which write the history in the same transaction and never let stock go negative.
- A user has one active household (`household_members.active`); `is_household_member` only counts that one. Invitations are single-use codes reached through `create_invite`, `join_household` and `remove_member`.
- `cook_items` takes several amounts at once, all or nothing, and records them as cooked.
- New users automatically get a personal household.

Planned: `ingredient_names` (locales), `products`, `barcodes`.
