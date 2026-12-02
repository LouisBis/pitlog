# ADR-014 — Equipment generalization: types, units, and the catalog boundary

## Status

Accepted.

## Context

Pitlog was built, end to end, for motorcycles — the schema, the API, and every component name said so. The product scope is widening to any owned equipment with a recurring maintenance schedule (a tractor, a bike, anything else). The core engine (tickets, recurring intervals, done-history, import/export, photos) was already generic enough in substance — "a possessed thing, recurring maintenance tickets, a history, reference data" — to carry over unchanged. Three things were not generic: the owned-thing's vocabulary (`motorcycles`/`brand`/`model`), its unit of measurement (every column assumed kilometres), and whether every new type needs the same brand/model catalog a motorcycle gets.

This ADR covers the first of three planned generalization chantiers. Two more are intentionally out of scope here: the catalog's category taxonomy for non-motorcycle types (see "Why the catalog boundary" below — this turned out to be mostly moot), and whether the kanban board is the right visualization for every equipment type or a simpler list view should exist alongside it for low-maintenance equipment.

## Decision

**Equipment type is a fixed, short enum** (`motorcycle` | `tractor` | `bike` | `other`), extensible by code when a genuinely new recurring type is needed. `other` is the free-form escape hatch for anything unanticipated.

**Unit of measurement is implied by type for the three fixed types** (`motorcycle` → km, `tractor` → hours, `bike` → km) and **explicit only for `other`** (`km` | `hours` | `none`, chosen at creation). When `unit === 'none'`, no `currentValue`/`usage_history` tracking happens at all, and no endpoint will accept a value-based target or override for that equipment — enforced server-side via one shared `hasNoValueUnit()` check called from every write path that could otherwise set one (`server/src/lib/ticketRegeneration.ts`).

**The existing brand/model catalog (`catalog/`, with real service-manual data and torque specs) stays exactly as it was, reserved for `equipmentType === 'motorcycle'` only.** It is not extended to `tractor`/`bike`. Those two get a small flat default-recurrence template instead (`server/src/lib/defaultEquipmentTemplates.ts`) — not a brand/model catalog, no categories, no torque specs. `other` gets no auto-seed at all; it starts with an empty board.

**Every unit-bearing identifier was renamed from km-specific to unit-agnostic**, across schema, API, and client: `motorcycles`→`equipment`, `user_motorcycles`→`user_equipment`, `km_history`→`usage_history`, `currentKm`/`targetKm`/`doneKm`/`intervalKm`/`customKm`→`currentValue`/`targetValue`/`doneValue`/`intervalValue`/`customValue`, `/api/v1/user-motorcycles`→`/api/v1/user-equipment`.

## Why a fixed enum, not a free-form "kind" string

A fully free-form type (the user types anything, like a custom motorcycle's brand/model today) would need a unit question on every single creation, since nothing could be inferred from arbitrary text. A fixed enum lets the three real, recurring types each imply their own unit with zero extra friction, and reserves the explicit unit question for the one case — `other` — where there's genuinely nothing to infer from. The cost is that a fourth recurring type (say, a lawnmower with its own implied unit) needs a code change, not just a database row. That's an acceptable trade for a single-user, developer-maintained app; it would not be for a multi-tenant product where every user might want their own fixed type.

## Why the catalog boundary — not extending the catalog to new types

The catalog's real value is service-manual-sourced torque specs and brand-accurate intervals — data a generic template can't replace. But the catalog's *contribution* model (CONTRIBUTING.md, a validation CI job, three ADRs' worth of machinery) was never going to scale to tractor and bike brands with no realistic contributor base — rebuilding that machinery per equipment type would be pure friction for no benefit. The alternative — a flat, author-maintained default-template map per type — gets a new equipment type to a usable starting board in a few lines of data, no taxonomy design required. This also means the previously-planned "catalog category taxonomy" generalization chantier is largely moot: there is no taxonomy to generalize, because the catalog itself isn't generalizing.

## Consequences

- `equipment.year` had to become nullable — not every equipment type has a meaningful model year, and the migration that dropped this `NOT NULL` constraint required SQLite's full table-rebuild pattern (a direct `ALTER` can't drop a column constraint).
- Tractor/bike default-template tickets carry no `catalogSlug` and no `customIntervalId` — `resolveInterval()` has nothing to resolve for them, so completing one does **not** regenerate a new ticket. This is a deliberate one-shot starting checklist, not a recurring schedule, until the user explicitly turns one into a recurring interval via the existing `PATCH /tickets/:id/interval` flow (unchanged, already generic across catalog and custom intervals). The board currently gives no visual signal that a seeded default ticket behaves differently from a catalog-linked one — flagged as a product question for a future pass, not resolved here.
- The rename touched effectively every server and client file that ever read a motorcycle's odometer or identity. The migration itself (`server/src/db/migrations/0007_parallel_vance_astro.sql`) is pure `ALTER TABLE ... RENAME` — verified non-destructive against the real dev database (`PRAGMA integrity_check`, `foreign_key_check`, zero orphaned rows) before and after every subsequent migration in this same chantier.
- `GET /api/v1/user-equipment` and `POST /api/v1/user-equipment` must return the exact same shape (including `unit`/`equipmentType`) — this project shipped a regression once where only `POST` did, and every mock/test/e2e fixture independently hardcoded the missing field, so nothing caught it until a whole-branch review exercised the real endpoint. Any new field added to this response needs a test asserting the *list* endpoint's shape, not just the creation endpoint's.
- `docs/adr/010-generic-seed-strategy.md` describes a different, older mechanism (the `generic-standard` catalog fallback for unrecognised *motorcycles*) that still exists and is unrelated to this ADR's flat default-template mechanism for tractor/bike — the two are deliberately distinct: one is "no catalog match, fall back to a catalog entry anyway", the other is "no catalog at all for this type, use a flat template instead."
