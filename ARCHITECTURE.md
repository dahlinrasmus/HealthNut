# Architecture

One modular application: Next.js (TypeScript) on Vercel, Supabase (Postgres, Auth, Storage, RLS).

## Decisions

| Decision | Reason |
| --- | --- |
| Pantry functionality is built first | Product priority; other features depend on accurate stock |
| Households from the first migration | Ownership and access rules touch every table |
| Calculations live in `packages/domain`, pure TypeScript | Testable and independent of framework and AI provider |
| Stock changes are append-only transactions | Every amount stays traceable |
| All writes go through server code | Validation in one place; secrets never reach the browser |
| AI is used for interpretation and generation only | Arithmetic and inventory updates must be reproducible |
| No separate OCR service until tests show a need | Try a vision model on real receipts first |
| Open Food Facts data stays in separate tables | ODbL share-alike terms; needs a legal check before selling licences |

## Units

Storage base units are `g`, `ml` and `st`. Converting between dimensions requires the
ingredient's density or piece weight. If it is missing, `convert` returns an error
so the UI can ask the user. Nothing is estimated silently.
