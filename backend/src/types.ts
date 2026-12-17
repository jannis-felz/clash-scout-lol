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

export type WarnBadgeType =
  | 'OTP'
  | 'HOTSTREAK'
  | 'OFF_ROLE'
  | 'CLASH_POCKET_PICK';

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

export interface TeamScoutingResult {
  teamId: string;
  teamName: string;
  shortName: string;
  region: PlatformRegion;
  players: PlayerScoutingData[];
  banSuggestions: BanSuggestion[];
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
