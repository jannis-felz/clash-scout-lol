# 09 — Match-Timeline: Jungle-Pathing & Level-1-Invades

## Kontext
Normale Match-Summarys zeigen nur Endstats (KDA, Damage, CS), aber nicht **wie** ein Team ins Spiel startet. Über Riots **`match-v5` Timeline**-Endpoint (`GET /lol/match/v5/matches/{matchId}/timeline`) lassen sich für die letzten 3–5 Clash- oder Ranked-Matches des Gegners wertvolle Early-Game-Muster erkennen: Wo startet der gegnerische Jungler (Top-Side vs. Bot-Side), macht das Team häufig Level-1-Invades, und welche Lane wird zwischen Minute 2–10 bevorzugt gegankt?

## What to build
- [ ] **Types (`backend/src/types.ts`, `frontend/src/types.ts`):**
  - `WarnBadgeType` um `'EARLY_INVADE' | 'JGL_PATH_TOP' | 'JGL_PATH_BOT' | 'CAMPS_LANE'` erweitern.
  - `TeamEarlyTendencies` definieren: `{ analyzedMatches, jungleStartTopPct, jungleStartBotPct, invadeRatePct, preferredGankLane: ClashPosition | null }`.
  - Optionales Feld `earlyTendencies?: TeamEarlyTendencies` auf `TeamScoutingResult`.
- [ ] **Backend Client & Cache (`backend/src/riotClient.ts`, `backend/src/db.ts`):**
  - `getMatchTimelineById(region, matchId)` für `/lol/match/v5/matches/${matchId}/timeline` hinzufügen.
  - `timelineCache` in `db.ts` anlegen (schema-versioniert, auf max. 150 Einträge begrenzt, damit `clashscout-store.json` klein bleibt).
- [ ] **Timeline Analyzer (`backend/src/timelineAnalyzer.ts`, `backend/src/scoutingService.ts`, `backend/src/demoData.ts`):**
  - Reine Analyse-Funktionen in `timelineAnalyzer.ts`:
    - **Jungle-Startseite:** Position des Junglers im Frame bei 1:30–2:30 (`x, y`-Koordinaten in Summoner's Rift: Top-Side vs. Bot-Side Quadrant).
    - **Level-1-Invade:** `CHAMPION_KILL` oder `WARD_PLACED` / tiefe Gegner-Jungle-Positionen der Teammitglieder vor `timestamp <= 95_000` ms.
    - **Gank-Fokus (Min 2–10):** `CHAMPION_KILL`-Events mit Jungler als Killer/Assister zwischen `120_000` und `600_000` ms nach Lane-Zone (`TOP`, `MIDDLE`, `BOTTOM`).
  - Budget-Cap in `scoutingService.ts`: pro Team-Scout maximal die neuesten **3–5** noch nicht gecachten Timelines abrufen (Rate-Limit-Schutz).
  - Realistische Beispiel-Daten in `demoData.ts` ergänzen.
- [ ] **Frontend UI (`frontend/src/components/PlayerCard.tsx`, `frontend/src/components/TeamDashboard.tsx`):**
  - Neue Badges (`EARLY_INVADE`, `JGL_PATH_TOP`/`BOT`, `CAMPS_LANE`) in `PlayerCard.tsx` rendern.
  - Kompakte „Early-Game-Tendenzen“-Pill-Leiste im `TeamDashboard.tsx` anzeigen (z. B. *„Jgl startet 80% Bot-Side · Invade-Quote 40% · Gankt bevorzugt Top“*).
- [ ] **i18n (`frontend/src/i18n/de.ts`, `frontend/src/i18n/en.ts`):**
  - Badge-Labels und Early-Game-Texte in `de.ts` und `en.ts` ergänzen.
- [ ] **Tests (`backend/tests/unit.test.js`):**
  - Unit-Tests für `timelineAnalyzer.ts` mit kompakten Fixture-Timeline-Frames (Top-Side-Start, Bot-Side-Start, Level-1-Invade, Top-Lane-Gank-Fokus).

## Betroffene Dateien
- `backend/src/types.ts`
- `backend/src/riotClient.ts`
- `backend/src/db.ts`
- `backend/src/timelineAnalyzer.ts` [NEW]
- `backend/src/scoutingService.ts`
- `backend/src/demoData.ts`
- `frontend/src/types.ts`
- `frontend/src/components/PlayerCard.tsx`
- `frontend/src/components/TeamDashboard.tsx`
- `frontend/src/i18n/de.ts`
- `frontend/src/i18n/en.ts`
- `backend/tests/unit.test.js`

## Acceptance criteria
- [ ] Bereits gecachte Timelines werden aus `timelineCache` gelesen und lösen keine erneuten API-Calls aus.
- [ ] Pro Team-Scout wird ein striktes Limit (max. 5 Timeline-Calls) eingehalten, um Dev-Key-Rate-Limits (100 Req / 2 Min) nicht zu sprengen.
- [ ] In der Test-Ansicht (5v5) sowie bei gescouteten Live-Teams werden Jungle-Startseite, Invade-Tendenz und Gank-Fokus sichtbar dargestellt.
- [ ] `npm test` läuft in `backend/`, `frontend/` und `desktop/` ohne Fehler durch.

## Blocked by
None — can start immediately
