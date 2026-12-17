import { TranslationKeys } from './en';

export const de: Record<TranslationKeys, string> = {
  appName: 'ClashScout',
  appSubtitle: 'Clash Bracket & Scouting Suite',
  tabLive: 'Live Clash',
  tabManual: 'Manuelle Suche',
  tabDemo: 'Test-Ansicht (5v5)',
  lcuConnected: 'LCU Verbunden',
  lcuInClash: 'Im Clash-Bracket',
  lcuWaiting: 'Warte auf LoL-Client',
  downloadConnector: 'ClashScout.exe',
  settings: 'Einstellungen',
  language: 'Sprache',

  // Empty / Banner states
  noApiKeyWarning:
    'Noch kein Riot API-Key hinterlegt. Für Live-Stats wird ein Riot API-Key benötigt (das Demo-Bracket funktioniert ohne Key).',
  openSettings: 'Einstellungen öffnen',
  noLiveBracketTitle: 'Noch kein Live-Clash-Bracket synchronisiert',
  noLiveBracketDesc:
    'Starte League of Legends, öffne euer Clash-Bracket und führe ClashScout.exe auf deinem Windows-PC aus. Oder nutze jederzeit die Test-Ansicht / manuelle Suche.',
  tryDemoBtn: 'Demo-Bracket öffnen',
  goManualBtn: 'Manuelle Team-Suche',

  // Bracket
  bracketTitle: 'Turnier-Bracket',
  quarterfinals: 'Viertelfinale',
  semifinals: 'Halbfinale',
  finals: 'Finale',
  yourTeam: 'EUER TEAM',
  nextOpponent: 'NÄCHSTER GEGNER',
  tierLabel: 'Tier',
  tbd: 'Offen',
  allTeamsQuickSelect: 'Alle 8 Teams',

  // Team Dashboard
  opggMulti: 'op.gg Multi-Search',
  uggMulti: 'u.gg Multi-Search',
  refreshStats: 'Stats aktualisieren',
  copyDiscord: 'Für Discord kopieren',
  copiedToast: 'Kopiert!',
  scoutingLoading: 'Scoute Spieler über Riot API...',
  queueFilterAll: 'Alle Queues',
  queueFilterRanked: 'Ranked',
  queueFilterClash: 'Clash',
  teamNotesLabel: 'Team-Strategie & Draft-Notizen',
  teamNotesPlaceholder: 'Win-Conditions, Early-Invades, Flex-Picks...',

  // Ban Planner
  banPlannerTitle: 'Ban-Planer (P1 – P5)',
  suggestedBansTitle: 'Auto-Ban-Vorschläge',
  addBanPlaceholder: 'Champion zum Ban-Plan hinzufügen...',
  noBansYet: 'Klicke bei einem Champion auf "+ Ban" oder nutze die Vorschläge unten.',
  applyTopBans: 'Top 3 übernehmen',
  clearBans: 'Leeren',

  // Player Card
  copyRiotId: 'Riot ID kopieren',
  soloQ: 'SoloQ',
  flexQ: 'Flex',
  unranked: 'Unranked',
  topMastery: 'Top Mastery',
  recentPool: 'Letzte Champions',
  last5ClashGames: 'Letzte 5 Clash-Games',
  noClashGamesFound: 'Keine Clash-Games für diesen Spieler gefunden.',
  noGamesInQueue: 'Keine aktuellen Spiele in dieser Queue.',
  victory: 'Sieg',
  defeat: 'Niederlage',
  winShort: 'S',
  lossShort: 'N',
  expandMatchHint: 'Klicken für volle Match-Details',
  collapseMatch: 'Details schließen',
  blueTeam: 'Blue Team',
  redTeam: 'Red Team',
  damageLabel: 'Schaden',
  visionLabel: 'Vision',
  csLabel: 'CS',
  goldLabel: 'Gold',
  itemsLabel: 'Items',
  kpLabel: 'KP',
  testSourceLcu: 'Live API · LCU-Profil + 9 echte Spieler aus deinen Matches',
  testSourceLadder: 'Live API · Elo-Ladder (9 echte Spieler in deiner Bracket)',
  testSourceOffline: 'Offline-Fallback (Riot API-Key in Settings für Live-Daten)',
  regenerateTestPlayers: '9 neue Bracket-Spieler',
  gamesShort: 'Sp.',
  wrShort: 'WR',
  kdaShort: 'KDA',
  addBanBtn: '+ Ban',
  playerNotePlaceholder: 'Spieler-Notiz (z. B. campt Top, aggressives Lvl 2)...',
  badgeOtp: 'OTP',
  badgeHotstreak: 'Hotstreak',
  badgeOffRole: 'Off-Role',
  badgeClashPick: 'Pocket Pick',

  // Manual Lookup
  manualTitle: 'Manuelle Team- & Clash-Suche',
  manualDesc:
    'Gib 1 bis 5 Riot IDs (Name#Tag) zeilenweise ein – oder füge direkt den LoL-Lobby-Chattext ein.',
  manualPlaceholder: 'Beispiel:\nKledEnjoyer99#EUW\nViegoReset#420\nViktorLaser#EUW',
  expandClashToggle: 'Aktives Clash-Team automatisch laden (wenn 1 Spieler eingegeben wird)',
  regionLabel: 'Region',
  scoutManualBtn: 'Team scouten',
  manualScouting: 'Löse auf & scoute...',

  // Settings Modal
  settingsTitle: 'ClashScout Einstellungen',
  riotApiKeyLabel: 'Riot API-Key',
  riotApiKeyHint:
    'Wird lokal in SQLite gespeichert (überschreibt .env). Ideal zum schnellen Erneuern von 24h-Dev-Keys.',
  apiKeySourceUi: 'Aktive Quelle: Web-UI-Einstellungen',
  apiKeySourceEnv: 'Aktive Quelle: .env Umgebungsvariable',
  apiKeySourceNone: 'Kein API-Key gesetzt',
  testKeyBtn: 'Key testen',
  testingKey: 'Teste...',
  saveSettingsBtn: 'Einstellungen speichern',
  defaultRegionLabel: 'Standard-Serverregion',
  cacheTtlLabel: 'Spieler-Cache-Dauer (Minuten)',
  clearCacheBtn: 'Spieler- & Match-Cache leeren',
  cacheCleared: 'Cache geleert',
  connectorSectionTitle: 'Windows All-in-One Launcher (ClashScout.exe)',
  connectorSectionDesc:
    'Abhängigkeitsfreier Windows-Launcher: Startet Docker Desktop & den ClashScout-Container, öffnet die Webapp im Browser und synchronisiert deinen LoL-Client + das Clash-Bracket automatisch.',
  connectorStep1: '1. Lade ClashScout.exe über den Button unten herunter.',
  connectorStep2: '2. Starte ClashScout.exe per Doppelklick — Docker, Container und Browser starten automatisch.',
  connectorStep3: '3. Lass das Fenster während League of Legends offen, damit Clash live synchronisiert wird.',
  downloadExeBtn: 'ClashScout.exe herunterladen',
  desktopModeTitle: 'Desktop-Hintergrundprozess aktiv',
  desktopModeDesc:
    'ClashScout läuft nativ unter Windows. League Client & Clash-Brackets werden automatisch im Hintergrund synchronisiert – ganz ohne Docker.',
  desktopModeTrayHint:
    'Beim Schließen des Fensters läuft ClashScout im Windows-System-Tray weiter. Zum vollständigen Beenden das Tray-Icon nutzen.',
  closeBtn: 'Schließen',

  // Ticket 01: API Key Expiry Banner
  apiKeyExpiredWarning:
    'Dein Riot API-Key ist abgelaufen oder ungültig (401/403). Live-Scouting pausiert, bis du einen neuen Key hinterlegst.',
  openRiotPortal: 'Riot Portal öffnen',
  enterNewKey: 'Neuen Key eintragen',

  // Ticket 02: Discord Webhook
  discordWebhookLabel: 'Discord Webhook URL (1-Klick-Post)',
  discordWebhookHint:
    'Optionale Channel-Webhook-URL (lokal gespeichert). Sendet Scouting-Reports & Ban-Pläne direkt in Discord.',
  discordWebhookPlaceholder: 'https://discord.com/api/webhooks/...',
  discordWebhookConfigured: 'Webhook konfiguriert',
  discordWebhookNotSet: 'Kein Webhook gesetzt',
  postDiscordBtn: 'In Discord posten',
  postingDiscord: 'Sende...',
  postedDiscordToast: 'Gesendet!',
  discordPostError: 'Discord-Versand fehlgeschlagen',
  configureWebhookHint: 'Zuerst Discord Webhook in den Einstellungen hinterlegen',

  // Ticket 03: Self-Scouting
  selfScoutTitle: 'Self-Scout: Erwartete Gegner-Bans gegen euch',
  selfScoutSubtitle: 'Wahrscheinlichste Target-Bans anhand eures Team-Profils & passende Backup-Picks',
  selfScoutBackupsLabel: 'Backups',
  selfScoutNoThreats: 'Keine auffälligen Target-Bans für euer Roster erkannt.',

  // Ticket 04: Premade & Synergy Detection
  synergyTitle: 'Eingespielte Duos',
  synergySharedGames: 'gemeinsam',
  badgeDuo: 'DUO',

  // Ticket 05: Clash Calendar
  clashCalendarTitle: 'Nächste Clash-Termine',
  clashCalendarEmpty: 'Aktuell sind keine kommenden Clash-Turniere angekündigt.',
  clashCalendarNoKey: 'Hinterlege einen Riot API-Key in den Einstellungen, um kommende Clash-Termine zu sehen.',
  clashLockInLabel: 'Lock-in',
  clashStartLabel: 'Start',
  clashCancelled: 'Abgesagt',
  clashLockInOpen: 'Lock-in offen',
  clashStartsIn: 'Startet in',

  // Ticket 06: Bracket Live Game Tracker
  liveMatchBadge: 'LIVE',
  liveMatchPicksTitle: 'Live-Picks',
  liveMatchBansTitle: 'Bans',
  liveMatchMinutes: 'Min',

  // Ticket 07: Live Champ Select Ban Tracker
  champSelectLiveLabel: 'Live Champ Select',
  champSelectBannedTag: 'GEBANNT',
  champSelectPhasePlanning: 'Planung',
  champSelectPhaseBanPick: 'Ban / Pick',
  champSelectPhaseFinal: 'Finalisierung',

  // Ticket 09: Timeline Early Tendencies
  badgeEarlyInvade: 'Lvl-1-Invade',
  badgeJglPathTop: 'Top-Start',
  badgeJglPathBot: 'Bot-Start',
  badgeCampsLane: 'Gank-Fokus',
  earlyTendenciesTitle: 'Early-Game-Tendenzen',
  earlyJglStartTop: 'Top-Side-Start',
  earlyJglStartBot: 'Bot-Side-Start',
  earlyInvadeRate: 'Lvl-1-Invades',
  earlyGankFocus: 'Gank-Fokus',

  // Ticket 08: Live Phase-2 Smart Bans & Flex Warnings
  liveDraftTitle: 'Live-Draft-Assistent (Phase-2 Smart Bans)',
  liveDraftRemainingRoles: 'Offene Gegner-Rollen',
  liveDraftPhase2Bans: 'Phase-2-Ban-Empfehlungen',
  liveDraftEnemyPicks: 'Gegner-Picks & Hovers',
  liveDraftFlexWarn: 'FLEX',
  liveDraftComfortWarn: 'COMFORT',
  liveDraftNoPhase2Bans: 'Alle Top-Target-Bans sind bereits gebannt oder gepickt.',
  liveDraftSimulateBtn: 'Draft simulieren',
  liveDraftStopSimBtn: 'Sim beenden',
  liveDraftSimBadge: 'SIMULIERT',

  // Ticket 10: Timeline GD@15 & Objective Focus
  laningGd15: 'GD@15',
  laningCsd15: 'CSD@15',
  objectiveFocusGrubs: 'Grubs-/Herald-Fokus',
  objectiveFocusDragon: 'Drachen-Fokus',
  objectiveFocusBalanced: 'Ausgeglichene Objectives',

  // About Modal
  about: 'Über',
  aboutTitle: 'Über ClashScout',
  aboutVersionLabel: 'App-Version',
  aboutPatchLabel: 'Data Dragon Patch',
  aboutModeLabel: 'Modus',
  aboutModeDesktop: 'Windows Desktop-App',
  aboutModeWeb: 'Web / Browser',
  aboutAutoUpdateInfo:
    'Prüft automatisch 5 Sek. nach Start sowie alle 4 Stunden im Hintergrund auf neue GitHub-Releases. Geladene Updates werden beim Neustart oder Beenden über das Tray installiert.',
  aboutCheckUpdatesBtn: 'Nach Updates suchen',
  aboutCheckingUpdates: 'Prüfe...',
  aboutOpenReleases: 'GitHub Releases',
  quitApp: 'Beenden',
  quitAppTooltip: 'ClashScout vollständig beenden (installiert auch geladene Updates)',
};
