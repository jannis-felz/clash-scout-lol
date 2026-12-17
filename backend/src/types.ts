export type PlatformRegion =
  | 'euw1'
  | 'eun1'
  | 'na1'
  | 'kr'
  | 'tr1'
  | 'br1'
  | 'la1'
  | 'la2'
  | 'oc1'
  | 'jp1'
  | 'ru';

export type ClashPosition =
  | 'TOP'
  | 'JUNGLE'
  | 'MIDDLE'
  | 'BOTTOM'
  | 'UTILITY'
  | 'FILL'
  | 'UNSELECTED';

export type ApiKeyHealthStatus = 'ok' | 'expired' | 'missing';

export type WarnBadgeType =
  | 'OTP'
  | 'HOTSTREAK'
  | 'OFF_ROLE'
  | 'CLASH_POCKET_PICK'
  | 'EARLY_INVADE'
  | 'JGL_PATH_TOP'
  | 'JGL_PATH_BOT'
  | 'CAMPS_LANE';

export interface WarnBadge {
  type: WarnBadgeType;
  detail: string;
}

export interface RankInfo {
  queueType: 'RANKED_SOLO_5x5' | 'RANKED_FLEX_SR';
  tier: string;
  rank: string;
  leaguePoints: number;
  wins: number;
  losses: number;
  winrate: number;
  hotStreak: boolean;
}

export interface ChampionMasterySummary {
  championId: number;
  championName: string;
  championKey: string;
  championLevel: number;
  championPoints: number;
}

export interface RecentChampionStat {
  championId: number;
  championName: string;
  championKey: string;
  games: number;
  wins: number;
  winrate: number;
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  kda: number;
  primaryRole?: ClashPosition | null;
  roles?: Partial<Record<ClashPosition, number>>;
}

export interface MatchParticipantDetail {
  puuid: string;
  riotIdGameName: string;
  riotIdTagline: string;
  teamId: 100 | 200;
  teamPosition: ClashPosition;
  championId: number;
  championName: string;
  championKey: string;
  champLevel: number;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  csPerMin: number;
  goldEarned: number;
  totalDamageDealtToChampions: number;
  visionScore: number;
  wardsPlaced: number;
  controlWards: number;
  items: number[];
  summoner1Id: number;
  summoner2Id: number;
  summoner1Image: string;
  summoner2Image: string;
  keystoneId: number;
  keystoneIcon: string;
  keystoneName: string;
  secondaryStyleId: number;
  secondaryStyleIcon: string;
  secondaryStyleName: string;
  killParticipation: number;
}

export interface MatchTeamSummary {
  teamId: 100 | 200;
  win: boolean;
  kills: number;
  gold: number;
  baronKills: number;
  dragonKills: number;
  towerKills: number;
  heraldKills: number;
  participants: MatchParticipantDetail[];
}

export interface ClashMatchDetail {
  matchId: string;
  queueId: number;
  gameCreation: number;
  gameDuration: number;
  player: MatchParticipantDetail;
  blueTeam: MatchTeamSummary;
  redTeam: MatchTeamSummary;
  maxDamage: number;
}

export type ObjectiveFocus = 'GRUBS_HERALD' | 'DRAGON' | 'BALANCED';

export interface PlayerLaningStats {
  gamesAnalyzed: number;
  avgGd15: number;
  avgCsd15: number;
}

export interface PlayerScoutingData {
  schemaVersion?: number;
  gameName: string;
  tagLine: string;
  position: ClashPosition;
  role: string;
  puuid?: string;
  profileIconId?: number;
  summonerLevel?: number;
  soloRank?: RankInfo | null;
  flexRank?: RankInfo | null;
  mainSoloRole?: ClashPosition | null;
  topMastery: ChampionMasterySummary[];
  recentChampions: {
    all: RecentChampionStat[];
    ranked: RecentChampionStat[];
    clash: RecentChampionStat[];
  };
  clashMatches: ClashMatchDetail[];
  gamesAnalyzed: {
    all: number;
    ranked: number;
    clash: number;
  };
  badges: WarnBadge[];
  laningStats?: PlayerLaningStats;
  recentMatchIds?: string[];
  error?: string;
  fetchedAt: number;
}

export interface TeamMemberInput {
  gameName: string;
  tagLine: string;
  position: ClashPosition;
  role: string;
  summonerId?: string;
}

export interface BracketTeam {
  teamId: string;
  name: string;
  shortName: string;
  iconId: number;
  tier: number;
  isOwnTeam: boolean;
  isNextOpponent: boolean;
  members: TeamMemberInput[];
}

export interface BracketMatch {
  matchId: string;
  round: number;
  team1Id: string;
  team2Id: string;
  winnerId?: string;
  status: string;
  loserBracket?: boolean;
}

export interface BracketState {
  bracketId: string;
  tournamentId: string;
  tournamentName: string;
  region: PlatformRegion;
  myTeamId?: string;
  nextOpponentTeamId?: string;
  currentSummoner?: string;
  testSource?: 'lcu_matches' | 'live_ladder' | 'offline_fallback';
  teams: BracketTeam[];
  matches: BracketMatch[];
  updatedAt: number;
}

export interface BanSuggestion {
  championId: number;
  championName: string;
  championKey: string;
  targetPlayer: string;
  targetRole?: ClashPosition;
  reason: 'OTP' | 'HIGH_WR' | 'CLASH_PICK' | 'HIGH_MASTERY';
  score: number;
  detail: string;
}

export interface SelfScoutBackupChampion {
  championId: number;
  championName: string;
  championKey: string;
  games: number;
  winrate: number;
}

export interface SelfScoutTarget {
  targetPlayer: string;
  targetRole?: ClashPosition;
  championId: number;
  championName: string;
  championKey: string;
  reason: BanSuggestion['reason'];
  detail: string;
  backupChampions: SelfScoutBackupChampion[];
}

export interface TeamSynergyPair {
  playerA: string;
  playerB: string;
  roleA: ClashPosition;
  roleB: ClashPosition;
  sharedGames: number;
  sharedWins: number;
  winrate: number;
  clashGames: number;
}

export interface TeamEarlyTendencies {
  analyzedMatches: number;
  jungleStartTopPct: number;
  jungleStartBotPct: number;
  invadeRatePct: number;
  preferredGankLane: ClashPosition | null;
  preferredGankSharePct: number;
  avgVoidgrubs?: number;
  avgEarlyDragons?: number;
  objectiveFocus?: ObjectiveFocus;
}

export interface TeamScoutingResult {
  teamId: string;
  teamName: string;
  shortName: string;
  region: PlatformRegion;
  players: PlayerScoutingData[];
  banSuggestions: BanSuggestion[];
  selfScoutTargets?: SelfScoutTarget[];
  synergyPairs?: TeamSynergyPair[];
  earlyTendencies?: TeamEarlyTendencies;
  fetchedAt: number;
}

export interface BanPlanEntry {
  priority: number;
  championName: string;
  championKey: string;
  targetPlayer?: string;
  reason?: string;
}

export interface TeamDraftState {
  teamId: string;
  bans: BanPlanEntry[];
  teamNote: string;
  playerNotes: Record<string, string>;
  updatedAt: number;
}

export interface AppSettings {
  defaultRegion: PlatformRegion;
  cacheTtlMinutes: number;
  hasApiKey: boolean;
  apiKeyMasked: string;
  apiKeySource: 'ui' | 'env' | 'none';
  hasDiscordWebhook: boolean;
  discordWebhookMasked: string;
}

export interface LcuStatus {
  connected: boolean;
  currentSummoner?: string;
  region?: PlatformRegion;
  inClash: boolean;
  lastSeenAt: number;
}

export interface CachedMatchSummary {
  schemaVersion: number;
  matchId: string;
  queueId: number;
  gameCreation: number;
  gameDuration: number;
  teams: Array<Omit<MatchTeamSummary, 'participants'>>;
  participants: MatchParticipantDetail[];
}

export interface ClashTournamentSchedule {
  id: number;
  registrationTime: number;
  startTime: number;
  cancelled: boolean;
}

export interface ClashTournamentInfo {
  id: number;
  themeId: number;
  nameKey: string;
  nameKeySecondary: string;
  schedule: ClashTournamentSchedule[];
}

export interface LiveBracketParticipant {
  puuid: string;
  riotId: string;
  championId: number;
  championName: string;
  championKey: string;
  teamId: 100 | 200;
}

export interface LiveBracketGame {
  gameId: number;
  bracketMatchId: string;
  team1Id: string;
  team2Id: string;
  gameLengthSec: number;
  gameStartTime: number;
  bannedChampionIds: number[];
  participants: LiveBracketParticipant[];
}

export interface ChampSelectSlot {
  cellId: number;
  championId: number;
  championPickIntent: number;
  assignedPosition: ClashPosition;
  completed: boolean;
}

export interface ChampSelectState {
  active: boolean;
  phase: 'PLANNING' | 'BAN_PICK' | 'FINALIZATION' | 'NONE';
  timeLeftMs: number;
  myTeamBans: number[];
  theirTeamBans: number[];
  myTeamPicks: ChampSelectSlot[];
  theirTeamPicks: ChampSelectSlot[];
  updatedAt: number;
}

export interface CachedTimelineSummary {
  schemaVersion: number;
  matchId: string;
  frameInterval: number;
  participants: Array<{ participantId: number; puuid: string }>;
  earlyFrames: Array<{
    timestamp: number;
    positions: Record<number, { x: number; y: number }>;
  }>;
  earlyEvents: Array<{
    type: 'CHAMPION_KILL' | 'WARD_PLACED';
    timestamp: number;
    killerId?: number;
    victimId?: number;
    assistingParticipantIds?: number[];
    creatorId?: number;
    position?: { x: number; y: number };
  }>;
  min15Frame?: Record<number, { totalGold: number; cs: number }>;
  earlyObjectives?: Array<{
    timestamp: number;
    monsterType: 'HORDE' | 'RIFTHERALD' | 'DRAGON';
    killerTeamId: 100 | 200;
    killerId?: number;
  }>;
}
