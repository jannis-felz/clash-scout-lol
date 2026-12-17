# 03 — Self-Scouting („Was bannt der Gegner gegen uns?“)

## Kontext
Im Clash-Bracket wird auch das eigene Team (`team.isOwnTeam === true`) angezeigt und beim Anklicken über `scoutTeam()` gescoutet — dafür sind **0 zusätzliche Riot-API-Calls** nötig. Statt dort denselben „Ban-Planer gegen Gegner“-Kontext zu zeigen, kann ClashScout automatisch berechnen, welche Champions Gegner gegen **euch** am wahrscheinlichsten bannen (OTPs, hohe Clash-Winrates, hohe Mastery) und jedem betroffenen Spieler direkt 2 Backup-Champions empfehlen.

## What to build
- [ ] **Types (`backend/src/types.ts`, `frontend/src/types.ts`):**
  - `SelfScoutTarget` definieren: `{ targetPlayer, targetRole, threatenedChampion: { championId, championName, championKey }, reason, detail, backupChampions: Array<{ championId, championName, championKey, games, winrate }> }`.
  - Optionales Feld `selfScoutTargets?: SelfScoutTarget[]` auf `TeamScoutingResult` (oder dedizierte Berechnung in `scoutingService.ts`).
- [ ] **Backend Logik (`backend/src/scoutingService.ts`, `backend/src/demoData.ts`):**
  - Funktion `buildSelfScoutTargets(players, banSuggestions)` implementieren: ordnet den Top-5-Ban-Gefahren jeweils bis zu 2 geeignete Backup-Champions desselben Spielers (aus `recentChampions.clash` / `recentChampions.ranked` / `topMastery`, ohne den gebannten Champion) zu.
  - In `scoutTeam()` (wenn `team.isOwnTeam`) und `getDemoTeamScouting()` befüllen.
- [ ] **Frontend UI (`frontend/src/components/TeamDashboard.tsx`):**
  - Wenn `team.isOwnTeam === true`, oberhalb der Spielerkarten ein kompaktes **„Self-Scout: Erwartete Gegner-Bans“**-Panel anzeigen (zeigt bedrohte Picks inkl. Grund + empfohlene Backup-Picks mit Champion-Icons).
  - Bestehende Team-/Spielernotizen bleiben weiterhin nutzbar (z. B. für eigene Draft-Absprachen).
- [ ] **i18n (`frontend/src/i18n/de.ts`, `frontend/src/i18n/en.ts`):**
  - Übersetzungen für Self-Scout-Header, Bedrohungsgründe und Backup-Empfehlungen ergänzen.
- [ ] **Tests (`backend/tests/unit.test.js`):**
  - Deterministischer Unit-Test für `buildSelfScoutTargets`: prüft, dass OTP/Clash-Picks priorisiert werden und die vorgeschlagenen Backups nicht den gebannten Champion selbst enthalten.

## Betroffene Dateien
- `backend/src/types.ts`
- `backend/src/scoutingService.ts`
- `backend/src/demoData.ts`
- `frontend/src/types.ts`
- `frontend/src/components/TeamDashboard.tsx`
- `frontend/src/i18n/de.ts`
- `frontend/src/i18n/en.ts`
- `backend/tests/unit.test.js`

## Acceptance criteria
- [ ] Für das eigene Team (`isOwnTeam`) werden 0 zusätzliche Riot-API-Requests ausgelöst.
- [ ] Jeder gefährdete Pick zeigt bis zu 2 sinnvolle Backup-Champions des jeweiligen Spielers an.
- [ ] Für gegnerische Teams (`!isOwnTeam`) bleibt die normale `BanPlanner`-Ansicht unverändert.
- [ ] `npm test` läuft in `backend/`, `frontend/` und `desktop/` ohne Fehler durch.

## Blocked by
None — can start immediately
