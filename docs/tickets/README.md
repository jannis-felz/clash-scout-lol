# ClashScout — Feature Tickets (`/to-tickets` Vertical Slices)

Alle Tickets sind als **vertikale Tracer-Bullet-Slices** (nach Matt Pocock) geschnitten: Jedes Ticket deckt End-to-End alle Schichten ab (**Types → Backend/API → Frontend UI → i18n DE/EN → `node:test`-Tests**), sodass es einzeln umgesetzt, getestet und gemerged werden kann.

---

## Abhängigkeitsgraph

```mermaid
flowchart LR
  T01["01: API-Key Ablaufwarnung"]
  T02["02: Discord Webhook Post"]
  T03["03: Self-Scouting (Eigenes Team)"]
  T04["04: Premade & Duo-Synergie"]
  T05["05: Clash-Turnierkalender"]
  T06["06: Bracket Live-Game-Tracker"]
  T07["07: LCU Champ-Select Live-Tracker"] --> T08["08: Smart Phase-2-Bans & Flex"]
  T09["09: Timeline Jungle-Pathing & Invades"] --> T10["10: Timeline GD@15 & Objectives"]
```

---

## Ticket-Übersicht

| # | Ticket | Bereich | Status | Blocked by |
|---|---|---|---|---|
| 01 | [01 — API-Key-Ablaufwarnung (401/403) & Health-Banner](01-api-key-health-expiry-banner.md) | App-Komfort | `[x]` | None |
| 02 | [02 — Discord Webhook 1-Click-Post](02-discord-webhook-post.md) | Team-Workflow | `[x]` | None |
| 03 | [03 — Self-Scouting („Was bannt der Gegner gegen uns?“)](03-self-scouting-own-team.md) | Synergie & Draft | `[x]` | None |
| 04 | [04 — Premade- & Duo-Synergie-Erkennung](04-premade-synergy-detection.md) | Synergie & Draft | `[x]` | None |
| 05 | [05 — Clash-Turnierkalender & Lock-in-Countdown](05-clash-tournament-calendar.md) | Clash API | `[x]` | None |
| 06 | [06 — Bracket Live-Game-Tracker (`spectator-v5`)](06-bracket-spectator-live-tracker.md) | Spectator API | `[x]` | None |
| 07 | [07 — Live Champ-Select-Session & Ban-Tracker (LCU)](07-lcu-champ-select-live-tracker.md) | Live Draft (LCU) | `[x]` | None |
| 08 | [08 — Smart Phase-2-Bans & Remaining-Pool-Analyse](08-live-phase2-smart-bans-flex.md) | Live Draft (LCU) | `[x]` | [07](07-lcu-champ-select-live-tracker.md) |
| 09 | [09 — Match-Timeline: Jungle-Pathing & Level-1-Invades](09-match-timeline-jungle-invade.md) | Deep Scouting | `[x]` | None |
| 10 | [10 — Match-Timeline: Laning-Stärke (GD@15) & Objective-Profil](10-match-timeline-gd15-objectives.md) | Deep Scouting | `[x]` | [09](09-match-timeline-jungle-invade.md) |

---

## Workflow pro Ticket
1. Ein Ticket ohne offene Blocker auswählen (`01`–`07`, `09` sind sofort parallel startbar).
2. Alle Punkte unter `## What to build` umsetzen.
3. Alle `## Acceptance criteria` inklusive `npm test` in `backend/`, `frontend/` und `desktop/` grün prüfen.
4. Ticket abhaken und committen.
