# 🏍️ What's new

Equipment generalization — the garage is no longer motorcycle-only. Track tractors, bikes, or any other gear alongside your motorcycles, each with its own maintenance axis.

## ✨ Features

- **Any equipment, not just motorcycles** — add a tractor, a bike, or anything else to your garage, picking the equipment type up front.
- **Unit of measurement per equipment** — motorcycles and bikes track kilometers, tractors track engine hours, and a free-form "other" piece of equipment can opt out of any numeric tracking entirely (unit: none).
- **Default checklist for tractors and bikes** — a small built-in set of common operations seeds the board on creation, no catalog entry required. The existing motorcycle catalog is unchanged and still the reference for recognised bikes.
- **Unit-aware everywhere** — urgency badges, the odometer/hour-meter header control, ticket creation/edit forms, the history import preview, and the CSV export column all adapt to km, heures, or no unit at all.
- **No dead controls on unit-less equipment** — every km/hours-based input (odometer update, ticket target, recurrence interval) is hidden rather than shown and rejected; the server backs this up by rejecting any value-based target on equipment with no unit of measurement, consistently across every write path.

---
