# Pitlog

> Motorcycle maintenance logbook — kanban board, community catalog.

[![CI](https://github.com/LouisBis/pitlog/actions/workflows/ci.yml/badge.svg)](https://github.com/LouisBis/pitlog/actions/workflows/ci.yml)
[![Deploy](https://github.com/LouisBis/pitlog/actions/workflows/deploy.yml/badge.svg)](https://github.com/LouisBis/pitlog/actions/workflows/deploy.yml)
[![Live demo](https://img.shields.io/badge/Live_demo-GitHub_Pages-222?logo=github&logoColor=white)](https://louisbis.github.io/pitlog/)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)

## Concept

Pitlog is a kanban-board app for motorcycle maintenance tracking, usable on desktop and mobile. Tickets are color-coded by urgency based on mileage and time, regenerate automatically when completed, and predict when your next service is due based on your riding velocity.

Service intervals and torque specs for recognised models are stored in versioned JSON files under `catalog/` — no hardcoded data in the database.

## Modules

### **Module 1 — Maintenance Kanban (core)**

- Multi-equipment garage — add motorcycles, tractors, bikes, or any other equipment with a value-based or value-less maintenance axis (km, hours, or none)
- **Community catalog**: recognised models auto-seed tickets from service intervals defined in versioned JSON files (`catalog/<brand>/<model-year>.json`); unrecognised models fall back to a `generic-standard` catalog template
- Board with columns: `To do` / `Part ordered` / `In progress` / `Done`
- Tickets color-coded by urgency: 🔴 ≤ 200 km or ≤ 14 days / 🟠 ≤ 500 km or ≤ 30 days / 🟢 otherwise
- Predictive mileage: estimates due dates based on your riding velocity (sliding window km/day)
- Auto-regeneration: completing a ticket creates the next one automatically
- Drag & drop between columns
- **Reference page** (`/board/:id/reference`): catalog intervals and torque specs for the current motorcycle
- **Contextual torque hints**: relevant torque values shown inline on ticket cards
- **Ticket photos**: attach a photo to a done ticket (e.g. a worn part, a receipt) — viewable, replaceable, deletable

### **Module 2 — Maintenance history** (`/board/:id/history`)

- Chronological list of done tickets with parts used and attached photos

## Data model

```mermaid
erDiagram
    equipment {
        int id PK
        text brand
        text model
        int year
        text equipment_type
        bool is_custom
        text catalog_slug
    }
    custom_intervals {
        int id PK
        int equipment_id FK
        text operation
        int interval_value
        int interval_days
    }
    user_equipment {
        int id PK
        int equipment_id FK
        int current_value
        text unit
        int acquired_at
    }
    usage_history {
        int id PK
        int user_equipment_id FK
        int value
        int recorded_at
    }
    interval_overrides {
        int id PK
        int user_equipment_id FK
        text catalog_slug
        text interval_slug
        int custom_value
        int custom_days
    }
    tickets {
        int id PK
        int user_equipment_id FK
        text catalog_slug
        text interval_slug
        int custom_interval_id FK
        text operation
        text status
        int target_value
        int target_date
        int done_value
        int done_at
        text photo_base64
    }
    ticket_parts {
        int id PK
        int ticket_id FK
        text name
        text brand
        text reference
        int quantity
        text url
    }

    equipment ||--o{ custom_intervals : "defines custom"
    equipment ||--o{ user_equipment : "referenced by"
    user_equipment ||--o{ usage_history : "tracks"
    user_equipment ||--o{ tickets : "has"
    user_equipment ||--o{ interval_overrides : "overrides"
    custom_intervals |o--o{ tickets : "tracks"
    tickets ||--o{ ticket_parts : "has"
```

Catalog intervals and torque specs are stored in `catalog/<brand>/<slug>.json` and loaded at runtime — they are not written to the database.

## Architecture

The client and server are fully decoupled — the React SPA communicates with the Express API over REST, and can run standalone via MSW for the GitHub Pages demo.

A few deliberate choices worth noting:

- **SQLite over PostgreSQL** — single-user app, zero ops overhead, file-based persistence via a Docker volume. [ADR-002](docs/adr/002-sqlite-vs-postgres.md)
- **TanStack Query** — owns server state, cache invalidation, and optimistic updates (drag & drop). No separate UI state store needed. [ADR-003](docs/adr/003-state-management.md)
- **Sliding window velocity** — value/day (km or hours, depending on the equipment's unit) is computed over the last 10 usage entries, not lifetime average. Recent usage predicts near-term due dates better. [ADR-005](docs/adr/005-predictive-velocity.md)
- **Versioned JSON catalog** — service intervals and torque specs live in `catalog/` as plain JSON files, versioned with the code. Adding a new model is a PR, not a database migration. The server loads them at startup via `CATALOG_PATH`; user overrides are stored in `interval_overrides`.
- **MSW for the demo** — no backend on GitHub Pages. MSW intercepts fetch calls at the service worker level and returns realistic stateful mock data. [docs/adr/](docs/adr/)

Full decision log: [docs/adr/](docs/adr/) (ADR-001 to ADR-013)

## Stack

| Layer           | Tool                              |
| --------------- | --------------------------------- |
| Frontend        | React 19 + TypeScript, Vite       |
| State           | TanStack Query                    |
| i18n            | react-i18next                     |
| Drag & drop     | dnd-kit                           |
| Backend         | Express 5 + Node.js               |
| Database        | SQLite + Drizzle ORM              |
| Logging         | loglevel (client) + Pino (server) |
| Mocks           | MSW                               |
| Dev environment | Docker                            |

## Structure

```text
pitlog/
  catalog/    # Versioned JSON catalog (intervals + torque specs per model)
    honda/
    kawasaki/
    suzuki/
    yamaha/
    generic/
  client/     # React + TypeScript
  server/     # Express + Node.js
  docs/
    adr/      # Architecture Decision Records (ADR-001 to ADR-013)
```

## Getting started

**Requirements**: Docker + Docker Compose.

```bash
git clone https://github.com/LouisBis/pitlog.git
cd pitlog
./dev.sh
```

The script opens an interactive menu. To start the full stack:

```text
1) Start   →  docker compose up -d
```

| URL | Service |
| --- | ------- |
| [localhost:5173](http://localhost:5173) | React client |
| [localhost:3001](http://localhost:3001) | Express API |
| [localhost:3001/health](http://localhost:3001/health) | Health check |

To run server tests, use option `7` from the menu.

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md) for planned features (PDF export, push notifications, LLM diagnostics, multi-user).

## Contributing

Catalog contributions (new motorcycles, interval corrections, torque specs) are the most impactful way to help. See [CONTRIBUTING.md](CONTRIBUTING.md) for the catalog schema and PR process.

---

Pitlog — "Journal de bord de tes révisions"
