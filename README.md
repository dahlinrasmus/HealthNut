# HealthNut

All-in-one food app: pantry, receipts, recipes, nutrition and meal planning.
The UI is Swedish first; code and documentation are English.

**Status:** project foundation. No accounts, database or pantry features yet.

## Getting started

Requires Node 22+ and pnpm 10.

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

## Layout

| Path | Contents |
| --- | --- |
| `apps/web` | Next.js app |
| `packages/domain` | Framework-independent rules (units so far) |

See [ARCHITECTURE](ARCHITECTURE.md), [DATABASE](DATABASE.md), [ROADMAP](ROADMAP.md) and [CHANGELOG](CHANGELOG.md).
