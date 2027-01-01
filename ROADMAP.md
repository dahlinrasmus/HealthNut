# Roadmap

## Done
- Project foundation: workspace, Next.js shell, CI, unit conversion
- First migration: households, pantry model, access tests
- Sign-in; add items, use up or throw away, history
- Barcode scanning with Open Food Facts lookup
- Remembered name, amount, location and nutrition per barcode
- Editing with recorded corrections, search, best-before warnings
- Product search by name and brand
- Generic foods from Livsmedelsverket; calories shown in the pantry
- Own recipes with nutrition per serving and a pantry check

## Next
1. Verify recipes against the live project
2. More fixed weights (sugar, oil, rice, eggs, vegetables) from a source that allows reuse (USDA FoodData Central, CC0)
3. Cook a recipe: deduct the ingredients from the pantry
4. Receipt scanning prototype (needs sample receipts)

## Later
- Shared households: invite family members to the same pantry, fridge and freezer (households and membership are already in the schema; needs invitations, a household picker and a custom email service)
- Daily push notification about items about to expire, with a recipe suggestion (much later)
Receipt scanning, recipes and nutrition, food log, meal planning, shopping list, productization.
A receipt-reading prototype can run in parallel once sample receipts exist.

## Known issues
- Scanned product names are stored as ingredient names; separate `products` and `barcodes` tables are still to come.
- Open Food Facts lookups share the server's rate limit (about 10 searches per minute; check the current product-read limit).
- Two simultaneous adds can create the same ingredient twice.
- Deleting the last member of a household leaves its data behind; needed before account deletion ships.
- Database tests use a stand-in for Supabase auth; verify once against the real project.
- UI text is read directly from `messages/sv.json`; add an i18n library before a second language.
- ESLint 9 is deprecated upstream; move to 10 when the toolchain supports it.
- TypeScript is pinned to 5.9 for tooling compatibility.
