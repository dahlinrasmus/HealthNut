# Changelog

## Unreleased
- The food log is split into breakfast, lunch, dinner and snacks (needs a new migration)
- After cooking, lunch boxes can be saved to the fridge or freezer and later eaten from the log
- Added a personal food log with daily totals (needs a new migration)
- Households can be shared with a single-use invitation code (needs a new migration)
- A shared receipt can only be imported by one member without confirming
- Importing the same receipt again asks for confirmation (needs a new migration)
- Corrections to receipt rows (name, amount per package, location) are remembered (needs a new migration)
- Added import of ICA and Willys PDF receipts, reviewed before anything is saved
- Added a shopping list, including what a recipe is missing (needs a new migration)
- The cooking preview shows recipe amount, deducted amount and what is left, and warns about repeated ingredients
- Adding a recipe ingredient cannot be submitted twice by a double tap
- Cooking a recipe takes the ingredients out of the pantry, soonest best-before first (needs a new migration)
- Added fixed weights from USDA FoodData Central (CC0) for sugar, oils, rice, pasta, eggs, fruit, vegetables and more
- Amounts in volume count for foods with a fixed weight per dl from Livsmedelsverket (read-only)
- Added recipes with nutrition per serving and a pantry check (needs a new migration)
- Added generic foods from Livsmedelsverket and calories in the pantry (needs a new migration)
- Product search now uses Search-a-licious; the legacy endpoint was failing
- Added product search by name and brand
- Added editing, search, best-before warnings and a compact pantry list
- Scanned products are remembered per household, including nutrition (needs a new migration)
- Added barcode scanning and manual code entry with Open Food Facts lookup
- Added pnpm workspace with `apps/web` (Next.js) and `packages/domain`
- Added unit conversion with Swedish kitchen units and tests
- Added CI running typecheck, lint, tests and build
- Sign-in errors show their code; a Supabase URL with a path is accepted
- Added email/password sign-in and the first pantry page
- Added households and pantry schema with Row Level Security and access tests
