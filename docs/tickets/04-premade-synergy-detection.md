# 04 — Premade- & Duo-Synergie-Erkennung

## Kontext
Beim Scouten eines Gegnerteams lädt `scoutingService.ts` bereits die `CachedMatchSummary`-Einträge aller 5 Spieler. Durch reinen In-Memory-Abgleich gemeinsamer `matchId`s lassen sich ohne **einen einzigen zusätzlichen API-Call** eingespielte Duos/Trios erkennen (z. B. *„Mid + Jungle · 9 gemeinsame Games · 78% WR“*). Das verrät sofort, über welche Lane/Kombination das Gegnerteam eingespielt ist.

## What to build
- [ ] **Types (`backend/src/types.ts`, `frontend/src/types.ts`):**
  - `TeamSynergyPair` definieren: `{ playerA: string; playerB: string; roleA: ClashPosition; roleB: ClashPosition; sharedGames: number; sharedWins: number; winrate: number; clashGames: number }`.
  - `synergyPairs?: TeamSynergyPair[]` zu `TeamScoutingResult` hinzufügen.
- [ ] **Backend Analyse (`backend/src/scoutingService.ts`, `backend/src/demoData.ts`):**
  - Reine Funktion `detectTeamSynergies(players, matchesByPuuid)` implementieren: zählt für jedes Spielerpaar gemeinsame Matches im selben Team (`participant.teamId`), berechnet `sharedGames`, `sharedWins`, `winrate`, `clashGames`, filtert z. B. auf `sharedGames >= 3` und sortiert nach `sharedGames` absteigend.
  - Ergebnis in `scoutTeam()` und als Demo-Daten in `getDemoTeamScouting()` einbinden.
- [ ] **Frontend UI (`frontend/src/components/TeamDashboard.tsx`, `frontend/src/components/PlayerCard.tsx`):**
  - Kompakte **„Eingespielte Duos / Synergien“**-Chip-Leiste im `TeamDashboard` anzeigen, sobald `synergyPairs.length > 0` (zeigt beide Namen/Rollen, gemeinsame Spiele, Winrate).
  - Dezentes `DUO`-Badge auf betroffenen `PlayerCard`s mit Tooltip (Partner + gemeinsame Games).
- [ ] **i18n (`frontend/src/i18n/de.ts`, `frontend/src/i18n/en.ts`):**
  - Keys für Synergie-Leiste und Duo-Tooltip in beiden Sprachen ergänzen.
- [ ] **Tests (`backend/tests/unit.test.js`):**
  - Unit-Test für `detectTeamSynergies`: erkennt gemeinsames Team-Match korrekt, ignoriert Spiele auf gegnerischen Seiten (`teamId 100` vs `200`) und filtert Paare unterhalb des Schwellwerts heraus.

## Betroffene Dateien
- `backend/src/types.ts`
- `backend/src/scoutingService.ts`
- `backend/src/demoData.ts`
- `frontend/src/types.ts`
- `frontend/src/components/TeamDashboard.tsx`
- `frontend/src/components/PlayerCard.tsx`
- `frontend/src/i18n/de.ts`
- `frontend/src/i18n/en.ts`
- `backend/tests/unit.test.js`

## Acceptance criteria
- [ ] Die Synergie-Erkennung erzeugt 0 zusätzliche Riot-API-Calls.
- [ ] Spieler, die in einem Match im *gegnerischen* Team gegeneinander gespielt haben, werden nicht als Duo gezählt.
- [ ] In der Test-Ansicht (5v5) werden Beispiel-Synergien sauber gerendert.
- [ ] `npm test` läuft in `backend/`, `frontend/` und `desktop/` ohne Fehler durch.

## Blocked by
None — can start immediately
