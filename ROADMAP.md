# Roadmap

## Done
- Project foundation: workspace, Next.js shell, CI, unit conversion
- First migration: households, pantry model, access tests
- Sign-in; add items, use up or throw away, history

## Next
1. Deploy and verify against the live Supabase project
2. Edit items (location, best-before)
3. Barcode scanning

## Later
Receipt scanning, recipes and nutrition, food log, meal planning, shopping list, productization.
A receipt-reading prototype can run in parallel once sample receipts exist.

## Known issues
- Two simultaneous adds can create the same ingredient twice.
- Sign-up errors are shown generically.
- Deleting the last member of a household leaves its data behind; needed before account deletion ships.
- Database tests use a stand-in for Supabase auth; verify once against the real project.
- UI text is read directly from `messages/sv.json`; add an i18n library before a second language.
- ESLint 9 is deprecated upstream; move to 10 when the toolchain supports it.
- TypeScript is pinned to 5.9 for tooling compatibility.
