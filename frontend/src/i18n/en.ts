export const en = {
  appName: 'ClashScout',
  appSubtitle: 'Clash Bracket & Scouting Suite',
  tabLive: 'Live Clash',
  tabManual: 'Manual Lookup',
  tabDemo: 'Test Match (5v5)',
  lcuConnected: 'LCU Connected',
  lcuInClash: 'In Clash Bracket',
  lcuWaiting: 'Waiting for LoL Client',
  downloadConnector: 'ClashScout.exe',
  settings: 'Settings',
  language: 'Language',

  // Empty / Banner states
  noApiKeyWarning:
    'No Riot API key configured yet. Live scouting stats require a Riot API key (Demo Bracket works without one).',
  openSettings: 'Open Settings',
  noLiveBracketTitle: 'No Live Clash Bracket Synced Yet',
  noLiveBracketDesc:
    'Start League of Legends, enter your Clash tournament bracket, and run ClashScout.exe on your Windows PC. Or switch to Test Match / Manual Lookup anytime.',
  tryDemoBtn: 'Open Demo Bracket',
  goManualBtn: 'Manual Team Lookup',

  // Bracket
  bracketTitle: 'Tournament Bracket',
  quarterfinals: 'Quarterfinals',
  semifinals: 'Semifinals',
  finals: 'Finals',
  yourTeam: 'YOUR TEAM',
  nextOpponent: 'NEXT OPPONENT',
  tierLabel: 'Tier',
  tbd: 'TBD',
  allTeamsQuickSelect: 'All 8 Teams',

  // Team Dashboard
  opggMulti: 'op.gg Multi-Search',
  uggMulti: 'u.gg Multi-Search',
  refreshStats: 'Refresh Stats',
  copyDiscord: 'Copy for Discord',
  copiedToast: 'Copied!',
  scoutingLoading: 'Scouting players via Riot API...',
  queueFilterAll: 'All Queues',
  queueFilterRanked: 'Ranked',
  queueFilterClash: 'Clash',
  teamNotesLabel: 'Team Strategy & Draft Notes',
  teamNotesPlaceholder: 'Win conditions, early invade patterns, flex picks...',

  // Ban Planner
  banPlannerTitle: 'Ban Planner (P1 – P5)',
  suggestedBansTitle: 'Auto-Suggested Bans',
  addBanPlaceholder: 'Add champion to ban plan...',
  noBansYet: 'Click "+ Ban" on any champion or use Auto-Suggested Bans below.',
  applyTopBans: 'Auto-Fill Top 3',
  clearBans: 'Clear',

  // Player Card
  copyRiotId: 'Copy Riot ID',
  soloQ: 'SoloQ',
  flexQ: 'Flex',
  unranked: 'Unranked',
  topMastery: 'Top Mastery',
  recentPool: 'Recent Champions',
  last5ClashGames: 'Last 5 Clash Games',
  noClashGamesFound: 'No Clash games found for this player.',
  noGamesInQueue: 'No recent games in this queue.',
  victory: 'Victory',
  defeat: 'Defeat',
  winShort: 'W',
  lossShort: 'L',
  expandMatchHint: 'Click for full match details',
  collapseMatch: 'Close Details',
  blueTeam: 'Blue Team',
  redTeam: 'Red Team',
  damageLabel: 'Damage',
  visionLabel: 'Vision',
  csLabel: 'CS',
  goldLabel: 'Gold',
  itemsLabel: 'Items',
  kpLabel: 'KP',
  testSourceLcu: 'Live API · LCU Profile + Your Recent Bracket Players',
  testSourceLadder: 'Live API · LCU/Default Elo Ladder (9 Real Players)',
  testSourceOffline: 'Offline Fallback (add Riot API key in Settings for live data)',
  regenerateTestPlayers: 'New 9 Bracket Players',
  gamesShort: 'G',
  wrShort: 'WR',
  kdaShort: 'KDA',
  addBanBtn: '+ Ban',
  playerNotePlaceholder: 'Player note (e.g. camps top, aggressive lvl 2)...',
  badgeOtp: 'OTP',
  badgeHotstreak: 'Hotstreak',
  badgeOffRole: 'Off-Role',
  badgeClashPick: 'Pocket Pick',

  // Manual Lookup
  manualTitle: 'Manual Team & Clash Lookup',
  manualDesc:
    'Enter 1 to 5 Riot IDs (Name#Tag), one per line — or paste League lobby join messages directly.',
  manualPlaceholder: 'Example:\nKledEnjoyer99#EUW\nViegoReset#420\nViktorLaser#EUW',
  expandClashToggle: 'Auto-expand active Clash team (when 1 player is entered)',
  regionLabel: 'Region',
  scoutManualBtn: 'Scout Team',
  manualScouting: 'Resolving & Scouting...',

  // Settings Modal
  settingsTitle: 'ClashScout Settings',
  riotApiKeyLabel: 'Riot API Key',
  riotApiKeyHint:
    'Saved locally in SQLite (overrides .env). Great for refreshing 24h Dev Keys before Clash.',
  apiKeySourceUi: 'Active source: Web UI Settings',
  apiKeySourceEnv: 'Active source: .env Environment Variable',
  apiKeySourceNone: 'No API key set',
  testKeyBtn: 'Test Key',
  testingKey: 'Testing...',
  saveSettingsBtn: 'Save Settings',
  defaultRegionLabel: 'Default Server Region',
  cacheTtlLabel: 'Player Cache TTL (minutes)',
  clearCacheBtn: 'Clear Player & Match Cache',
  cacheCleared: 'Cache cleared',
  connectorSectionTitle: 'Windows All-in-One Launcher (ClashScout.exe)',
  connectorSectionDesc:
    'Zero-dependency Windows launcher that starts Docker Desktop & the ClashScout container, opens the webapp in your browser, and syncs your League Client + Clash bracket automatically.',
  connectorStep1: '1. Download ClashScout.exe using the button below.',
  connectorStep2: '2. Double-click ClashScout.exe — it starts Docker, the container, and opens your browser.',
  connectorStep3: '3. Keep the console window open while League of Legends is running to sync Clash live.',
  downloadExeBtn: 'Download ClashScout.exe',
  desktopModeTitle: 'Desktop Background Process Active',
  desktopModeDesc:
    'ClashScout is running natively on Windows. League Client & Clash brackets sync automatically in the background without Docker.',
  desktopModeTrayHint:
    'Closing this window minimizes ClashScout to the Windows System Tray. Use the tray icon to quit completely.',
  closeBtn: 'Close',

  // Ticket 01: API Key Expiry Banner
  apiKeyExpiredWarning:
    'Your Riot API key appears expired or invalid (401/403). Live scouting is paused until you refresh it.',
  openRiotPortal: 'Open Riot Portal',
  enterNewKey: 'Enter New Key',

  // Ticket 02: Discord Webhook
  discordWebhookLabel: 'Discord Webhook URL (1-Click Post)',
  discordWebhookHint:
    'Optional channel webhook URL (stored locally). Sends scouting reports & ban plans directly to Discord.',
  discordWebhookPlaceholder: 'https://discord.com/api/webhooks/...',
  discordWebhookConfigured: 'Webhook configured',
  discordWebhookNotSet: 'No webhook set',
  postDiscordBtn: 'Post to Discord',
  postingDiscord: 'Posting...',
  postedDiscordToast: 'Posted!',
  discordPostError: 'Discord post failed',
  configureWebhookHint: 'Set Discord Webhook in Settings first',

  // Ticket 03: Self-Scouting
  selfScoutTitle: 'Self-Scout: Expected Enemy Bans Against You',
  selfScoutSubtitle: 'Most likely target bans based on your team profile & suggested backup picks',
  selfScoutBackupsLabel: 'Backups',
  selfScoutNoThreats: 'No standout target bans detected for your roster.',

  // Ticket 04: Premade & Synergy Detection
  synergyTitle: 'Premade Synergies',
  synergySharedGames: 'shared',
  badgeDuo: 'DUO',

  // Ticket 05: Clash Calendar
  clashCalendarTitle: 'Upcoming Clash Tournaments',
  clashCalendarEmpty: 'No upcoming Clash tournaments scheduled right now.',
  clashCalendarNoKey: 'Add a Riot API key in Settings to view upcoming Clash tournament dates.',
  clashLockInLabel: 'Lock-in',
  clashStartLabel: 'Start',
  clashCancelled: 'Cancelled',
  clashLockInOpen: 'Lock-in Open',
  clashStartsIn: 'Starts in',

  // Ticket 06: Bracket Live Game Tracker
  liveMatchBadge: 'LIVE',
  liveMatchPicksTitle: 'Live Picks',
  liveMatchBansTitle: 'Bans',
  liveMatchMinutes: 'min',

  // Ticket 07: Live Champ Select Ban Tracker
  champSelectLiveLabel: 'Live Champ Select',
  champSelectBannedTag: 'BANNED',
  champSelectPhasePlanning: 'Planning',
  champSelectPhaseBanPick: 'Ban / Pick',
  champSelectPhaseFinal: 'Finalization',

  // Ticket 09: Timeline Early Tendencies
  badgeEarlyInvade: 'Lvl 1 Invade',
  badgeJglPathTop: 'Top Start',
  badgeJglPathBot: 'Bot Start',
  badgeCampsLane: 'Gank Focus',
  earlyTendenciesTitle: 'Early-Game Tendencies',
  earlyJglStartTop: 'Top-Side Start',
  earlyJglStartBot: 'Bot-Side Start',
  earlyInvadeRate: 'Lvl 1 Invades',
  earlyGankFocus: 'Gank Focus',

  // Ticket 08: Live Phase-2 Smart Bans & Flex Warnings
  liveDraftTitle: 'Live Draft Assistant (Phase-2 Smart Bans)',
  liveDraftRemainingRoles: 'Open Enemy Roles',
  liveDraftPhase2Bans: 'Phase-2 Ban Recommendations',
  liveDraftEnemyPicks: 'Enemy Picks & Hovers',
  liveDraftFlexWarn: 'FLEX',
  liveDraftComfortWarn: 'COMFORT',
  liveDraftNoPhase2Bans: 'All top target bans are already banned or picked.',
  liveDraftSimulateBtn: 'Simulate Draft',
  liveDraftStopSimBtn: 'Stop Sim',
  liveDraftSimBadge: 'SIMULATED',

  // Ticket 10: Timeline GD@15 & Objective Focus
  laningGd15: 'GD@15',
  laningCsd15: 'CSD@15',
  objectiveFocusGrubs: 'Grubs / Herald Focus',
  objectiveFocusDragon: 'Early Dragon Focus',
  objectiveFocusBalanced: 'Balanced Objectives',

  // About Modal
  about: 'About',
  aboutTitle: 'About ClashScout',
  aboutVersionLabel: 'App Version',
  aboutPatchLabel: 'Data Dragon Patch',
  aboutModeLabel: 'Mode',
  aboutModeDesktop: 'Windows Desktop App',
  aboutModeWeb: 'Web / Browser',
  aboutAutoUpdateInfo:
    'Automatically checks GitHub Releases 5s after startup and every 4 hours in the background. Downloaded updates install when you restart or quit from the tray.',
  aboutCheckUpdatesBtn: 'Check for Updates',
  aboutCheckingUpdates: 'Checking...',
  aboutOpenReleases: 'GitHub Releases',
  quitApp: 'Quit',
  quitAppTooltip: 'Quit ClashScout completely (also installs pending updates)',
};

export type TranslationKeys = keyof typeof en;
