# 02 — Discord Webhook 1-Click-Post

## Kontext
Aktuell gibt es in `TeamDashboard.tsx` einen „Für Discord kopieren“-Button, der Markdown in die Zwischenablage kopiert. Mit einem optional konfigurierbaren **Discord Webhook** kann der komplette Scouting-Report inklusive Ban-Plan (P1–P5), Team-Notizen und op.gg/u.gg-Multi-Search-Links per 1-Klick direkt als sauber formatiertes Embed in den Team-Discord-Channel gepostet werden (serverseitig gesendet, um Browser-CORS zu umgehen).

## What to build
- [ ] **Types (`backend/src/types.ts`, `frontend/src/types.ts`):**
  - `AppSettings` um `hasDiscordWebhook: boolean` und `discordWebhookMasked: string` erweitern (rohe Webhook-URL niemals im `GET /api/settings` zurückgeben).
- [ ] **Settings & Persistenz (`backend/src/db.ts`):**
  - `discord_webhook_url` in `store.settings` speichern, mit `maskWebhookUrl()` maskieren und beim Speichern auf gültiges Discord-Webhook-Format (`https://discord.com/api/webhooks/...` oder `https://discordapp.com/api/webhooks/...`) validieren (leerer String löscht den Webhook).
- [ ] **Backend Endpoint (`backend/src/routes.ts`):**
  - `POST /api/discord/webhook` implementieren: baut aus `team`, `scouting`, `draft` (Bans + Team-Note) und `region` ein Discord-Embed-Payload (max. 25 Fields, Längenlimits einhalten) und sendet es per `fetch` an die gespeicherte Webhook-URL.
  - Sinnvolle HTTP-Fehlercodes liefern: `400` falls kein Webhook konfiguriert oder Payload ungültig, `502` falls Discord einen Fehler zurückgibt.
- [ ] **Frontend UI (`frontend/src/components/SettingsModal.tsx`, `frontend/src/components/TeamDashboard.tsx`, `frontend/src/api.ts`):**
  - Eingabefeld für Discord Webhook URL im `SettingsModal` (analog zum Riot API-Key maskiert/toggelbar).
  - Neuer Button **„In Discord posten“** neben „Für Discord kopieren“ in `TeamDashboard.tsx` (deaktiviert/Hinweis wenn kein Webhook konfiguriert, Loading-Spinner + Erfolgs-/Fehler-Feedback).
- [ ] **i18n (`frontend/src/i18n/de.ts`, `frontend/src/i18n/en.ts`):**
  - Alle neuen Labels/Hinweise/Fehlermeldungen in `de.ts` und `en.ts` ergänzen.
- [ ] **Tests (`backend/tests/unit.test.js`, `backend/tests/api.test.js`):**
  - Unit-Test für Webhook-URL-Validierung, Maskierung und Embed-Builder-Funktion.
  - API-Test: `POST /api/discord/webhook` ohne konfigurierten Webhook gibt `400`, ungültige URL in `PUT /api/settings` wird abgelehnt.

## Betroffene Dateien
- `backend/src/types.ts`
- `backend/src/db.ts`
- `backend/src/routes.ts`
- `frontend/src/types.ts`
- `frontend/src/api.ts`
- `frontend/src/components/SettingsModal.tsx`
- `frontend/src/components/TeamDashboard.tsx`
- `frontend/src/i18n/de.ts`
- `frontend/src/i18n/en.ts`
- `backend/tests/unit.test.js`
- `backend/tests/api.test.js`

## Acceptance criteria
- [ ] Die Webhook-URL wird niemals im Klartext über `GET /api/settings` ausgeliefert.
- [ ] Ungültige URLs (z. B. `http://evil.com/...`) werden beim Speichern abgelehnt.
- [ ] Ein Klick auf „In Discord posten“ sendet ein lesbares Embed mit Teamname, 5 Spielern (Rolle, Rang, Top-Champions, Warn-Badges), Ban-Plan P1–P5 und Multi-Search-Links.
- [ ] `npm test` läuft in `backend/`, `frontend/` und `desktop/` ohne Fehler durch.

## Blocked by
None — can start immediately
