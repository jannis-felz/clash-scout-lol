# 05 — Clash-Turnierkalender & Lock-in-Countdown

## Kontext
Der Endpoint `GET /lol/clash/v1/tournaments` wird in `riotClient.ts` aktuell nur für `testApiKey()` aufgerufen, aber nicht im Produktiv-UI genutzt. Auf dem leeren „Noch kein Live-Clash-Bracket synchronisiert“-Screen fehlt dadurch eine Übersicht, wann der nächste Clash stattfindet und wann die Lock-in-Phase startet.

## What to build
- [ ] **Types (`backend/src/types.ts`, `frontend/src/types.ts`):**
  - `ClashTournamentSchedule` & `ClashTournamentInfo` (`id`, `themeId`, `nameKey`, `nameKeySecondary`, `schedule: Array<{ id, registrationTime, startTime, cancelled }>`) definieren.
- [ ] **Backend Client & Cache (`backend/src/riotClient.ts`, `backend/src/routes.ts`):**
  - `getClashTournaments(region)` in `riotClient.ts` ergänzen.
  - `GET /api/clash/tournaments?region=...` in `routes.ts` mit 30-Minuten-In-Memory-Cache pro Region implementieren; wenn kein API-Key gesetzt ist, sauber `{ tournaments: [], hasApiKey: false }` zurückgeben (kein 500er).
- [ ] **Frontend UI (`frontend/src/api.ts`, `frontend/src/App.tsx`):**
  - API-Helper `fetchClashTournaments(region)` in `api.ts` anlegen.
  - Im leeren Live-Clash-State in `App.tsx` eine kompakte **„Nächste Clash-Termine“**-Karte anzeigen: zeigt anstehende Turniere (sortiert nach `startTime`), Lock-in-Fenster (lokale Uhrzeit), Status (`Anstehend` / `Lock-in offen` / `Abgesagt`) und einen Live-Countdown.
- [ ] **i18n (`frontend/src/i18n/de.ts`, `frontend/src/i18n/en.ts`):**
  - Übersetzungen für Turnierkalender, Lock-in-Zeit und Countdown in beiden Sprachen ergänzen.
- [ ] **Tests (`backend/tests/api.test.js`):**
  - API-Test für `GET /api/clash/tournaments`: liefert ohne API-Key HTTP `200` mit `{ tournaments: [], hasApiKey: false }`.

## Betroffene Dateien
- `backend/src/types.ts`
- `backend/src/riotClient.ts`
- `backend/src/routes.ts`
- `frontend/src/types.ts`
- `frontend/src/api.ts`
- `frontend/src/App.tsx`
- `frontend/src/i18n/de.ts`
- `frontend/src/i18n/en.ts`
- `backend/tests/api.test.js`

## Acceptance criteria
- [ ] Ohne API-Key crasht der Endpoint nicht, sondern liefert eine saubere leere Liste.
- [ ] Mit gültigem API-Key werden maximal alle 30 Minuten pro Region Turnierdaten von Riot geladen (Cache).
- [ ] Der leere Live-Screen zeigt kommende Clash-Termine übersichtlich mit lokaler Uhrzeit und Countdown an.
- [ ] `npm test` läuft in `backend/`, `frontend/` und `desktop/` ohne Fehler durch.

## Blocked by
None — can start immediately
