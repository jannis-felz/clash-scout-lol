# 10 — Match-Timeline: Laning-Stärke (GD@15) & Objective-Profil

## Kontext
Aufbauend auf dem Timeline-Cache und `timelineAnalyzer.ts` aus Ticket 09 lassen sich mit **0 zusätzlichen API-Calls** zwei extrem aussagekräftige Clash-Metriken aus den bereits gecachten Timelines extrahieren:
1. **Laning-Stärke pro Spieler:** Durchschnittlicher **Gold Diff @15 (`GD@15`)** und **CS Diff @15 (`CSD@15`)** gegen den direkten Lane-Gegner (zeigt sofort, welche gegnerische Lane dominiert und welche über Jungle-Ganks ausgenutzt werden kann).
2. **Team-Objective-Profil:** Spielt das Gegnerteam im Early Game eher auf **Voidgrubs / Rift Herald** (Top-Side-Fokus) oder auf **frühe Drachen** (Bot-Side-Fokus)?

## What to build
- [ ] **Types (`backend/src/types.ts`, `frontend/src/types.ts`):**
  - `PlayerLaningStats`: `{ gamesAnalyzed: number, avgGd15: number, avgCsd15: number }` (optional auf `PlayerScoutingData` als `laningStats?: PlayerLaningStats`).
  - `TeamEarlyTendencies` (aus Ticket 09) erweitern um `avgVoidgrubs: number`, `avgEarlyDragons: number`, `objectiveFocus: 'GRUBS_HERALD' | 'DRAGON' | 'BALANCED'`.
- [ ] **Backend Analyse (`backend/src/timelineAnalyzer.ts`, `backend/src/scoutingService.ts`, `backend/src/demoData.ts`):**
  - In `timelineAnalyzer.ts` Frame bei Minute 15 (`timestamp ~ 900_000` ms) auslesen (Remakes / Spiele < 15 Min sauber überspringen) und pro Spieler `totalGold` sowie `minionsKilled + jungleMinionsKilled` mit dem direkten Positions-Gegner (`teamPosition`) vergleichen.
  - `ELITE_MONSTER_KILL`-Events bis Minute 16 (`HORDE` / `RIFTHERALD` vs. `DRAGON`) pro Team auswerten und `objectiveFocus` ableiten.
  - Ergebnisse in `scoutingService.ts` und Demo-Werte in `demoData.ts` einspeisen.
- [ ] **Frontend UI (`frontend/src/components/PlayerCard.tsx`, `frontend/src/components/TeamDashboard.tsx`):**
  - Kompaktes Laning-Chip in `PlayerCard.tsx` (z. B. `GD@15: +620 · CSD@15: +11` grün bei positivem Wert, rot bei negativem Wert).
  - Objective-Focus-Badge in der Early-Game-Leiste des `TeamDashboard.tsx` (z. B. `Grubs/Herald Focus` vs. `Dragon Focus`).
- [ ] **i18n (`frontend/src/i18n/de.ts`, `frontend/src/i18n/en.ts`):**
  - Labels für `GD@15`, `CSD@15` und Objective-Fokus in beiden Sprachen ergänzen.
- [ ] **Tests (`backend/tests/unit.test.js`):**
  - Unit-Tests für 15-Minuten-Frame-Extraktion, korrektes Überspringen von Spielen < 15 Min und Objective-Fokus-Klassifizierung.

## Betroffene Dateien
- `backend/src/types.ts`
- `backend/src/timelineAnalyzer.ts`
- `backend/src/scoutingService.ts`
- `backend/src/demoData.ts`
- `frontend/src/types.ts`
- `frontend/src/components/PlayerCard.tsx`
- `frontend/src/components/TeamDashboard.tsx`
- `frontend/src/i18n/de.ts`
- `frontend/src/i18n/en.ts`
- `backend/tests/unit.test.js`

## Acceptance criteria
- [ ] Es werden 0 zusätzliche Riot-API-Calls erzeugt (nutzt ausschließlich `timelineCache` aus Ticket 09).
- [ ] Spiele kürzer als 15 Minuten (z. B. Remakes) verzerren weder `avgGd15` noch `avgCsd15`.
- [ ] Jede `PlayerCard` zeigt bei vorhandenen Timeline-Daten `GD@15` & `CSD@15` klar farbcodiert an; `TeamDashboard` zeigt das Objective-Profil des Teams.
- [ ] `npm test` läuft in `backend/`, `frontend/` und `desktop/` ohne Fehler durch.

## Blocked by
- [09 — Match-Timeline: Jungle-Pathing & Level-1-Invades](09-match-timeline-jungle-invade.md)
