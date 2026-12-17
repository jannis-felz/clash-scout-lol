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

## Download & Install (Windows)

- **1-Click Installer (Latest Automated Build):** [ClashScout-Setup.exe](https://github.com/jannis-felz/clash-scout-lol/releases/latest/download/ClashScout-Setup.exe) — no ZIP extraction and no admin rights required.
  - Installs cleanly per-user into `%LOCALAPPDATA%\Programs\ClashScout`, creates Start Menu & Desktop shortcuts (searchable via **Windows Search**), and registers an uninstaller in **Windows Settings → Installed Apps**.
  - **Automatic Updates:** ClashScout checks for new GitHub Releases in the background (or via **Check for Updates** in the System Tray) and updates automatically.
  - **Autostart:** Optional **Start with Windows** toggle in the System Tray right-click menu (starts minimized to the tray).
  - **SmartScreen note:** Because the installer is not code-signed, Windows Defender SmartScreen may show a warning on first run — click **More info** → **Run anyway** (*Weitere Informationen → Trotzdem ausführen*).

## Build Windows Installer Locally (Windows)

1. Double-click **`build-desktop.bat`** (or run `./build-desktop.sh` in WSL).
   - Uses local Node.js if installed, or automatically uses the `electronuserland/builder:wine` build image once to package the installer.
2. Run **`release\ClashScout-Setup.exe`** to install ClashScout!
   - No Docker, no terminal, no browser tab needed — launch **ClashScout** directly from the Windows Start Menu or Search Bar.

---

## Schnellstart (Deutsch)

1. Entweder direkt **`ClashScout-Setup.exe`** aus den [GitHub Releases](https://github.com/jannis-felz/clash-scout-lol/releases/latest) herunterladen und ausführen, oder **`build-desktop.bat`** per Doppelklick ausführen (baut lokal `release\ClashScout-Setup.exe`).
2. Nach der Installation lässt sich **ClashScout** wie jede normale Windows-App über das **Startmenü** oder die **Windows-Suchleiste** starten:
   - Läuft als echte Windows-App (ohne Browser und ohne Docker-Container) und aktualisiert sich automatisch über GitHub Releases.
   - Synchronisiert League of Legends & Clash automatisch im Hintergrundprozess.
   - Beim Schließen des Fensters läuft die App im **Windows-System-Tray** weiter (Rechtsklick fürs Menü: **Start with Windows**, **Check for Updates**, **Quit ClashScout**).
