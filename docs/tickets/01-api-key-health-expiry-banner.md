# 01 — API-Key-Ablaufwarnung (401/403) & Health-Banner

## Kontext
Riot Development API-Keys laufen alle 24 Stunden ab. Aktuell merkt der Nutzer erst beim Klicken auf ein Team durch eine generische Fehlermeldung, dass der Key ungültig geworden ist. Durch gezieltes Tracking von `401`/`403`-Fehlern in `riotClient.ts` und Auslieferung über `/api/health` + SSE kann die UI sofort eine klare Warnleiste mit 1-Klick-Link ins Riot Developer Portal anzeigen.

## What to build
- [ ] **Types (`backend/src/types.ts`, `frontend/src/types.ts`):**
  - `ApiKeyHealthStatus = 'ok' | 'expired' | 'missing'` definieren und in `HealthResponse` sowie `AppSettings` (optional `apiKeyErrorMessage?: string`) ergänzen.
- [ ] **Backend Tracking (`backend/src/riotClient.ts`):**
  - Letzten Auth-Status (`apiKeyStatus`, `apiKeyErrorMessage`, `lastAuthErrorAt`) tracken.
  - Bei `401` oder `403` in `riotFetch` Status auf `'expired'` setzen und Callback/Event auslösen; bei jeder erfolgreichen Riot-API-Antwort (2xx) sowie bei `updateSettings({ riotApiKey })` oder erfolgreichem `testApiKey()` wieder auf `'ok'` zurücksetzen.
- [ ] **Backend Routes & SSE (`backend/src/routes.ts`, `backend/src/db.ts`):**
  - `GET /api/health` um `apiKeyStatus` und `apiKeyErrorMessage` erweitern (`'missing'` wenn kein Key gesetzt).
  - Neues SSE-Event `api_key_status` bei Statuswechsel über `broadcastSse` senden.
- [ ] **Frontend UI (`frontend/src/App.tsx`, `frontend/src/api.ts`):**
  - `fetchHealth` und SSE-Listener in `App.tsx` um `api_key_status` erweitern.
  - Wenn `apiKeyStatus === 'expired'`, auffällige rote/bernsteinfarbene Warnleiste unter dem Header anzeigen mit:
    - Hinweis, dass der Riot API-Key abgelaufen/ungültig ist (401/403).
    - 1-Klick-Button **„Riot Developer Portal öffnen“** (`https://developer.riotgames.com/`).
    - Button **„Neuen Key eintragen“** (öffnet `SettingsModal`).
- [ ] **i18n (`frontend/src/i18n/de.ts`, `frontend/src/i18n/en.ts`):**
  - Übersetzungskeys für abgelaufenen Key, Portal-Link-Button und Settings-Button in beiden Sprachen synchron pflegen.
- [ ] **Tests (`backend/tests/unit.test.js`, `backend/tests/api.test.js`):**
  - Unit-Test für Statuswechsel `ok` → `expired` (401/403) → `ok` (Reset nach erfolgreichem Request / Settings-Update).
  - API-Test für `GET /api/health` (`apiKeyStatus: 'missing'` ohne Key).

## Betroffene Dateien
- `backend/src/types.ts`
- `backend/src/riotClient.ts`
- `backend/src/db.ts`
- `backend/src/routes.ts`
- `frontend/src/types.ts`
- `frontend/src/api.ts`
- `frontend/src/App.tsx`
- `frontend/src/i18n/de.ts`
- `frontend/src/i18n/en.ts`
- `backend/tests/unit.test.js`
- `backend/tests/api.test.js`

## Acceptance criteria
- [ ] Bei einem `401` oder `403` von der Riot API wechselt `GET /api/health` sofort auf `apiKeyStatus: 'expired'` und sendet das SSE-Event `api_key_status`.
- [ ] Nach Hinterlegen eines neuen gültigen Keys in den Settings oder erfolgreichem `POST /api/settings/test-key` verschwindet das Banner sofort ohne App-Neustart.
- [ ] Der Link öffnet unter Windows/Electron im Standard-Browser (`shell.openExternal` via bestehendem `setWindowOpenHandler`).
- [ ] `npm test` läuft in `backend/`, `frontend/` und `desktop/` ohne Fehler durch.

## Blocked by
None — can start immediately
