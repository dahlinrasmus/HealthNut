# Database

Not implemented yet. This is the planned design for the first migrations.

| Table | Purpose |
| --- | --- |
| `profiles`, `households`, `household_members` | People and shared ownership |
| `ingredients`, `ingredient_names` | What a food is, with density and piece weight |
| `products`, `barcodes` | What you buy |
| `inventory_items` | One lot: amount left, unit, location, dates |
| `inventory_transactions` | Append-only history with type, source and actor |

Rules: household tables carry `household_id` and use Row Level Security. One database
function writes a transaction and updates the lot atomically. Amounts are `numeric`.
