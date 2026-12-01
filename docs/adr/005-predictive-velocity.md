# ADR-005 — Sliding window velocity for predictive mileage alerts

## Context

Pitlog needs to predict when a service interval will be due, not just report the current gap. Given a target mileage and a current odometer reading, a static alert ("X km remaining") is less useful than a dynamic one ("due in ~47 days at your current pace"). This requires estimating how fast the user rides.

## Decision

Compute a **sliding window velocity** (km/day) from the last N km entries stored in `usageHistory`.

```text
velocity     = (latest_km - oldest_km_in_window) / days_in_window
eta_days     = (target_km - current_km) / velocity
```

The alert displays whichever deadline comes first: the km-based ETA or the calendar-based deadline (`target_date`).

### Window size

Default window: last **10 entries**. This balances responsiveness to recent riding patterns against noise from isolated trips.

## Why not the alternatives

**Fixed average** (total km / total days since acquisition) — too slow to reflect seasonal changes (winter storage, summer tour).

**Last two entries only** — too noisy; a single long trip skews the velocity significantly.

**External data (GPS, connected OBD)** — out of scope for Phase 1, possible Phase 2 enhancement.

## Consequences

- Every km entry saved to `usageHistory` with its timestamp
- Velocity recalculated on each board load via `GET /api/v1/user-equipment/:id/velocity`
- UI shows estimated days remaining alongside the km gap badge
- Returns `null` (no time estimate shown) if fewer than 2 entries exist in the window
- Future: staleness guard (no entry in > 30 days) and adaptive window size
