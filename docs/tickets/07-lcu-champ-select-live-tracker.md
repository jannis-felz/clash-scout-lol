# 07 — Live Champ-Select-Session & Ban-Tracker (LCU)

## Kontext
Sobald die Champ Select startet, wechselt man bisher zwischen League Client und ClashScout hin und her, um zu prüfen, welche der geplanten Bans (P1–P5) bereits gebannt wurden. Über die lokale LCU API (`/lol-gameflow/v1/session` + `/lol-champ-select/v1/session`) kann ClashScout die Champ Select **rein lesend** (100% Riot-ToS-konform, kein API-Key-Limit) live verfolgen und bereits gebannte Champions im `BanPlanner` automatisch abhaken.

## What to build
- [ ] **Types (`backend/src/types.ts`, `frontend/src/types.ts`):**
  - `ChampSelectSlot`: `{ cellId, championId, championPickIntent, assignedPosition, completed }`.
  - `ChampSelectState`: `{ active: boolean, phase: 'PLANNING' | 'BAN_PICK' | 'FINALIZATION' | 'NONE', timeLeftMs: number, myTeamBans: number[], theirTeamBans: number[], myTeamPicks: ChampSelectSlot[], theirTeamPicks: ChampSelectSlot[], updatedAt: number }`.
- [ ] **LCU Watcher (`backend/src/lcuWatcher.ts`):**
  - Polling auf adaptives Intervall umstellen: `1500ms` während `gameflowPhase === 'ChampSelect'`, sonst `5000ms`.
  - Während `ChampSelect` `GET /lol-champ-select/v1/session` abfragen, über reine Funktion `normalizeChampSelectSession(raw)` in `ChampSelectState` umwandeln und bei Änderungen (Hash-Vergleich) an `handleChampSelectUpdate()` übergeben.
  - Sobald der Client Champ Select verlässt, `{ active: false, ... }` emittieren.
- [ ] **Backend Routes & SSE (`backend/src/routes.ts`):**
  - `GET /api/lcu/champ-select` hinzufügen und beim SSE-Connect sowie bei Änderungen das Event `champ_select_updated` senden.
- [ ] **Frontend UI (`frontend/src/App.tsx`, `frontend/src/components/BanPlanner.tsx`, `frontend/src/api.ts`):**
  - `App.tsx` abonniert `champ_select_updated` per `EventSource` und gibt `champSelect` an `TeamDashboard` → `BanPlanner` weiter.
  - Im `BanPlanner.tsx` werden Champions aus P1–P5 und den Auto-Ban-Vorschlägen, die in `myTeamBans` oder `theirTeamBans` auftauchen, live visuell abgehakt/durchgestrichen (Badge `GEBANNT`), plus kompakter Live-Phase/Timer-Indikator.
- [ ] **i18n (`frontend/src/i18n/de.ts`, `frontend/src/i18n/en.ts`):**
  - Labels für Live-Champ-Select-Phase und `GEBANNT`-Status in beiden Sprachen ergänzen.
- [ ] **Tests (`backend/tests/unit.test.js`, `backend/tests/api.test.js`):**
  - Unit-Test für `normalizeChampSelectSession` (Bans, Picks, Hovers, Phase, Timer).
  - API-Test für `GET /api/lcu/champ-select` (Standardzustand `active: false`).

## Betroffene Dateien
- `backend/src/types.ts`
- `backend/src/lcuWatcher.ts`
- `backend/src/routes.ts`
- `frontend/src/types.ts`
- `frontend/src/api.ts`
- `frontend/src/App.tsx`
- `frontend/src/components/TeamDashboard.tsx`
- `frontend/src/components/BanPlanner.tsx`
- `frontend/src/i18n/de.ts`
- `frontend/src/i18n/en.ts`
- `backend/tests/unit.test.js`
- `backend/tests/api.test.js`

## Acceptance criteria
- [ ] Der LCU-Watcher bleibt strikt **read-only** (nur `GET`-Requests auf LCU, keinerlei automatische Picks/Bans).
- [ ] Sobald ein geplanter Ban im League Client eingeloggt wird, wird er innerhalb von ~1,5 Sekunden im `BanPlanner` als gebannt markiert.
- [ ] Nach Verlassen der Champ Select wird der Live-Status sauber auf `active: false` zurückgesetzt.
- [ ] `npm test` läuft in `backend/`, `frontend/` und `desktop/` ohne Fehler durch.

## Blocked by
None — can start immediately
