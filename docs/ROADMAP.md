# Pitlog — Roadmap

> Product impact first, technical complexity second.
> Features are independent — order can change.

---

## Equipment generalization — beyond motorcycles

Three chantiers, each its own spec → plan → implementation cycle. First one shipped; the other two are intentionally not started.

- ✅ **Equipment types & units** — `motorcycle`/`tractor`/`bike`/`other`, unit of measurement (km/hours/none), full rename off motorcycle-only vocabulary. The motorcycle catalog (brand/model JSON, torque specs) is untouched, reserved for `motorcycle` only. See [ADR-014](adr/014-equipment-generalization.md).
- ⬜ **Catalog category taxonomy for non-motorcycle types** — mostly moot per ADR-014's "why the catalog boundary" section: the catalog isn't being extended to new types, so there's no taxonomy left to generalize. Revisit only if that boundary decision changes.
- ⬜ **Kanban vs. list view** — is the kanban board the right visualization for every equipment type, or should a simpler list view exist alongside it for low-maintenance equipment (a bike's occasional chain lube doesn't need a part-ordered column)? To be brainstormed. Bundles in **light mode for the DS** (moved from the backlog below) — a UI-wide pass is the natural place to add the toggle, since the DS tokens are already structured for it.

---

## V2 — LLM Diagnostics

NLP chat for diagnostic assistance. Runs on the existing single-user architecture.

- Text input: "metallic noise on acceleration, engine warm"
- Motorcycle context injected automatically into the prompt (brand, model, km, recent history)
- Voice input via Web Speech API
- Ollama (llama3.2) response streamed from VPS
- Response displayed with suggested tickets to create ("Check the timing chain?")

**Stack:** Ollama on VPS, SSE streaming, dedicated chat component

---

## Backlog / ideas to qualify

- **Odometer milestones** — alert at 10k, 25k, 50k km (special badge, milestone in history)
- **Admin reminders** — MOT, insurance, tax disc (not just mechanical)
- **Public API** — for future integrations (OBD2 readers, dealer systems)
- **Cost tracking** — a cross-cutting cost concept on tickets, with spending graphs over time. Raised and deliberately deferred during the import/export history brainstorm — no cost field exists anywhere in the data model today. Needs its own brainstorm: how cost attaches to a ticket/part, how it aggregates for a graph, and separately whether invoice-scanning (OCR a receipt into a draft ticket) is in scope or a distinct idea — scanning creates tickets, which is a different kind of feature than recording a cost on one that already exists.
- **User-entered spec sheet for non-catalog equipment** — catalog motorcycles get a reference page for free (torque specs, intervals from service-manual data). Tractors, bikes, and `other` equipment have no catalog behind them (by design, see ADR-014) and so no equivalent place to jot down the facts you'd otherwise forget: wheel torque, oil grade, a derailleur's brand/model and gear ratio, etc. Would need user-entered, free-form key/value notes per equipment rather than catalog data.

---

## Out of scope

- Full E2E tests (Playwright) — to be added alongside features, not a separate milestone
- Multi-language i18n — the i18n architecture is in place, translated content is out of scope
- Monetisation — no subscription, no freemium planned
