# ClashScout — Native LoL Clash Bracket & Scouting Desktop App

Standalone Windows desktop application (`ClashScout.exe`) with an embedded background process for League of Legends Clash scouting — **no Docker and no browser needed at runtime**.

## Features
- **Native Windows App + System Tray:** Runs as a real desktop window (`ClashScout.exe`) with an embedded local server and League Client watcher. Closing the window minimizes it to the Windows System Tray so it keeps syncing in the background.
- **Full Clash Bracket (Live via LCU):** Automatically detects your active Clash bracket, highlights **Your Team** and **Next Opponent**, and resolves all full Riot IDs (`GameName#Tag`) without typing a single name.
- **Last 5 Clash Games + u.gg Match Details:** In the Clash view, inspect every player's exact last 5 Clash matches and click any game to expand a full 10-player breakdown (items, runes, spells, damage bars, vision, CS/min, gold, objectives).
- **Role-Aware Ban Planner & Discord Export:** 5 priority ban slots (P1–P5), strictly in-role auto-suggested bans, team & player notes, and **1-Click Discord Export**.
- **1-Click External Links:** Opens individual profiles & 5-player Multi-Search on **op.gg** and **u.gg** in your default browser.
- **10-Player Real-Bracket Test View & Manual Lookup:** Test anytime outside Clash weekends with 9 real players from your bracket/Elo + your own LCU profile.

---

## Download (Windows)

- **1-Click Download (Latest Automated Build):** [ClashScout-win-x64.zip](https://github.com/jannis-felz/clash-scout-lol/releases/latest/download/ClashScout-win-x64.zip) — extract and double-click `ClashScout.exe`.

## Build Standalone `ClashScout.exe` Locally (Windows)

1. Double-click **`build-desktop.bat`** (or run `./build-desktop.sh` in WSL).
   - Uses local Node.js if installed, or automatically uses the `electronuserland/builder:wine` build image once to package the `.exe`.
2. Start **`release\ClashScout.exe`** anywhere on Windows!
   - No Docker, no terminal, no browser tab needed — just double-click `ClashScout.exe`.

---

## Schnellstart (Deutsch)

1. **`build-desktop.bat`** per Doppelklick ausführen (baut einmalig die eigenständige `release\ClashScout.exe`).
2. Ab sofort nur noch **`ClashScout.exe`** starten:
   - Öffnet sich als echte Windows-App (ohne Browser und ohne Docker-Container).
   - Synchronisiert League of Legends & Clash automatisch im Hintergrundprozess.
   - Beim Schließen des Fensters läuft die App im **Windows-System-Tray** weiter (Rechtsklick aufs Tray-Icon zum vollständigen Beenden).
