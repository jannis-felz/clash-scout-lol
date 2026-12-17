# 08 — Smart Phase-2-Bans & Remaining-Pool-Analyse

## Kontext
Im Clash-Draft gibt es zwischen Pick-Phase 1 (3 Picks) und Ban-Phase 2 (2 letzte Bans) nur wenige Sekunden Zeit. Wenn der Gegner z. B. bereits Top, Jungle und ADC gepickt hat, sind **alle** gegnerischen Mid/Support-Bans aus der Vorbereitung plötzlich Gold wert — während Top/Jgl/ADC-Bans verschwendet wären. Durch Kombination der Live-Champ-Select-Daten (Ticket 07) mit dem Scouting-Ergebnis des Gegners berechnet ClashScout genau diese **Phase-2-Smart-Bans** und warnt live bei Comfort-/OTP-/Flex-Picks.

## What to build
- [ ] **Types (`frontend/src/types.ts` oder `shared`):**
  - `LiveDraftInsights`: `{ remainingRoles: ClashPosition[], pickedEnemyChampions: Array<{ championId, championName, matchedPlayer?: string, badge?: string, isFlexWarning: boolean }>, phase2BanRecommendations: BanSuggestion[] }`.
- [ ] **Pure Draft-Logik (`frontend/src/utils/liveDraftInsights.ts`):**
  - Reine Funktion `computeLiveDraftInsights(champSelect, scouting, allChampions)`:
    - Entfernt alle bereits gebannten und gepickten Champions (`myTeamBans`, `theirTeamBans`, `myTeamPicks`, `theirTeamPicks`) aus den Kandidaten.
    - Erkennt anhand der gegnerischen Picks (`theirTeamPicks`) und der Spieler-Championpools, welche gegnerischen Rollen (`TOP`, `JUNGLE`, `MIDDLE`, `BOTTOM`, `UTILITY`) vermutlich schon besetzt sind und welche Rollen noch **offen** (`remainingRoles`) sind.
    - Filtert und rankt `phase2BanRecommendations` bevorzugt auf die noch **offenen gegnerischen Rollen**.
    - Markiert gepickte/gehoverte Gegner-Champions mit Comfort-/OTP-/Flex-Warnung, wenn mehrere Gegner den Champion spielen.
- [ ] **Frontend UI (`frontend/src/components/LiveDraftAssistant.tsx`, `frontend/src/components/TeamDashboard.tsx`):**
  - Kompakte, einklappbare `LiveDraftAssistant`-Leiste oberhalb des `TeamDashboard` (automatisch sichtbar wenn `champSelect.active === true`, plus ein optionaler **„Draft simulieren“**-Toggle in der Test-Ansicht 5v5, um das Feature außerhalb von Clash testen zu können).
  - Zeigt: Offene Gegner-Rollen, Top-Phase-2-Ban-Empfehlungen (mit „+ Ban“-Button) und Warnungen zu aktuellen Gegner-Picks.
- [ ] **i18n (`frontend/src/i18n/de.ts`, `frontend/src/i18n/en.ts`):**
  - Alle Labels für Phase-2-Bans, offene Rollen, Flex-Warnung und Draft-Simulator in `de.ts` & `en.ts` ergänzen.
- [ ] **Tests (`frontend/tests/liveDraft.test.mjs`):**
  - Unit-Tests für `computeLiveDraftInsights`:
    - Bereits gebannte/gepickte Champions tauchen nie als Empfehlung auf.
    - Wenn Top/Jungle/ADC bereits gepickt sind, priorisieren Phase-2-Bans Mid/Support.
    - Flex-Pick-Warnung greift, wenn ein Pick im Pool von ≥ 2 Gegnern liegt.

## Betroffene Dateien
- `frontend/src/types.ts`
- `frontend/src/utils/liveDraftInsights.ts`
- `frontend/src/components/LiveDraftAssistant.tsx`
- `frontend/src/components/TeamDashboard.tsx`
- `frontend/src/i18n/de.ts`
- `frontend/src/i18n/en.ts`
- `frontend/tests/liveDraft.test.mjs`

## Acceptance criteria
- [ ] Bereits gebannte oder gepickte Champions erscheinen niemals in den Phase-2-Ban-Empfehlungen.
- [ ] Phase-2-Bans fokussieren automatisch die noch ungepickten Rollen des Gegners.
- [ ] Über den Simulator in der Test-Ansicht (5v5) lässt sich der komplette Flow (Ban Phase 1 → Pick Phase 1 → Ban Phase 2) jederzeit ohne laufenden League Client testen.
- [ ] `npm test` läuft in `backend/`, `frontend/` und `desktop/` ohne Fehler durch.

## Blocked by
- [07 — Live Champ-Select-Session & Ban-Tracker (LCU)](07-lcu-champ-select-live-tracker.md)
