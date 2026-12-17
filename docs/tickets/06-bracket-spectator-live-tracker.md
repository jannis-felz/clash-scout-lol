# 06 — Bracket Live-Game-Tracker (`spectator-v5`)

## Kontext
Während man im Clash-Bracket auf den nächsten Gegner wartet (z. B. im Halbfinale oder bei Freilos), laufen die anderen Bracket-Matches bereits. Über Riots **`spectator-v5`**-Endpoint kann ClashScout live prüfen, welche Bracket-Matches gerade laufen, wie lange das Spiel schon dauert und **welche Champions dort gerade gepickt und gebannt wurden**.

## What to build
- [ ] **Types (`backend/src/types.ts`, `frontend/src/types.ts`):**
  - `LiveBracketGame` definieren: `{ matchId, bracketMatchId, gameLengthSec, gameStartTime, bannedChampionIds: number[], participants: Array<{ puuid, riotId, championId, teamId: 100 | 200 }> }`.
- [ ] **Backend Client (`backend/src/riotClient.ts`):**
  - `getActiveGameByPuuid(region, puuid)` für `GET /lol/spectator/v5/active-games/by-summoner/${encodeURIComponent(puuid)}` implementieren.
  - HTTP `404` explizit als `null` zurückgeben („Spieler ist aktuell nicht ingame“) und **nicht** als Fehler werten.
- [ ] **Backend Route & Cache (`backend/src/routes.ts`, `backend/src/scoutingService.ts`):**
  - `GET /api/bracket/live-games` implementieren (45-Sekunden-Cache pro Bracket): prüft für laufende/offene Bracket-Matches maximal **1 Spieler-PUUID pro Match** (Rate-Limit-schonend, PUUID via `getAccountByRiotId` aus bestehendem Cache).
  - Ohne API-Key oder ohne Live-Bracket sauber `{ liveGames: [] }` zurückgeben.
- [ ] **Frontend UI (`frontend/src/components/BracketView.tsx`, `frontend/src/api.ts`, `frontend/src/App.tsx`):**
  - In `BracketView.tsx` bei Matches mit aktivem Spectator-Game ein pulsierendes **`LIVE · XX Min`**-Badge anzeigen.
  - Klick/Toggle auf das Badge öffnet einen kompakten Live-Game-Drawer mit beiden Team-Comps (Champion-Icons) und den Bans dieses laufenden Matches.
- [ ] **i18n (`frontend/src/i18n/de.ts`, `frontend/src/i18n/en.ts`):**
  - Labels für `LIVE`, Spielzeit und Live-Comps/Bans in beiden Sprachen ergänzen.
- [ ] **Tests (`backend/tests/unit.test.js`, `backend/tests/api.test.js`):**
  - Unit-Test für `404 → null`-Handling und Spectator-DTO-Normalisierung.
  - API-Test für `GET /api/bracket/live-games` ohne API-Key / ohne Live-Bracket.

## Betroffene Dateien
- `backend/src/types.ts`
- `backend/src/riotClient.ts`
- `backend/src/scoutingService.ts`
- `backend/src/routes.ts`
- `frontend/src/types.ts`
- `frontend/src/api.ts`
- `frontend/src/App.tsx`
- `frontend/src/components/BracketView.tsx`
- `frontend/src/i18n/de.ts`
- `frontend/src/i18n/en.ts`
- `backend/tests/unit.test.js`
- `backend/tests/api.test.js`

## Acceptance criteria
- [ ] Ein `404` von `spectator-v5` (kein aktives Spiel) führt niemals zu einem Error-Banner oder Auth-Fehler.
- [ ] Pro offenem Bracket-Match wird maximal 1 PUUID pro 45s-Fenster abgefragt (Rate-Limit-sicher).
- [ ] Laufende Matches anderer Bracket-Teams zeigen im `BracketView` Spielzeit sowie gepickte & gebannte Champions an.
- [ ] `npm test` läuft in `backend/`, `frontend/` und `desktop/` ohne Fehler durch.

## Blocked by
None — can start immediately
