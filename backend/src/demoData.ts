import { buildSelfScoutTargets } from './teamAnalysis';
import {
  BanSuggestion,
  BracketState,
  BracketTeam,
  ChampionMasterySummary,
  ClashMatchDetail,
  ClashPosition,
  MatchParticipantDetail,
  MatchTeamSummary,
  PlayerScoutingData,
  RecentChampionStat,
  TeamEarlyTendencies,
  TeamScoutingResult,
  TeamSynergyPair,
  WarnBadge,
} from './types';

function makeStat(
  championId: number,
  championName: string,
  championKey: string,
  games: number,
  wins: number,
  avgKills: number,
  avgDeaths: number,
  avgAssists: number
): RecentChampionStat {
  const winrate = games > 0 ? Math.round((wins / games) * 100) : 0;
  const kda =
    avgDeaths > 0
      ? Number(((avgKills + avgAssists) / avgDeaths).toFixed(2))
      : Number((avgKills + avgAssists).toFixed(2));
  return {
    championId,
    championName,
    championKey,
    games,
    wins,
    winrate,
    avgKills,
    avgDeaths,
    avgAssists,
    kda,
  };
}

function makeMastery(
  championId: number,
  championName: string,
  championKey: string,
  championLevel: number,
  championPoints: number
): ChampionMasterySummary {
  return { championId, championName, championKey, championLevel, championPoints };
}

interface DemoPlayerSeed {
  gameName: string;
  tagLine: string;
  position: ClashPosition;
  role: string;
  tier: string;
  rank: string;
  lp: number;
  wins: number;
  losses: number;
  hotStreak?: boolean;
  mainSoloRole?: ClashPosition;
  badges: WarnBadge[];
  mastery: ChampionMasterySummary[];
  ranked: RecentChampionStat[];
  clashChamps: Array<{
    championId: number;
    championName: string;
    championKey: string;
    win: boolean;
    kills: number;
    deaths: number;
    assists: number;
    cs: number;
    items: number[];
  }>;
}

const POSITION_TEMPLATES: Array<{
  pos: ClashPosition;
  champId: number;
  champName: string;
  champKey: string;
  s1: [number, string];
  s2: [number, string];
  rune: [number, string, string];
  sec: [number, string, string];
  items: number[];
}> = [
  {
    pos: 'TOP',
    champId: 266,
    champName: 'Aatrox',
    champKey: 'Aatrox',
    s1: [4, 'SummonerFlash.png'],
    s2: [12, 'SummonerTeleport.png'],
    rune: [8010, 'Conqueror', 'perk-images/Styles/Precision/Conqueror/Conqueror.png'],
    sec: [8400, 'Resolve', 'perk-images/Styles/7204_Resolve.png'],
    items: [6692, 3071, 6333, 3053, 3047, 3026, 3340],
  },
  {
    pos: 'JUNGLE',
    champId: 254,
    champName: 'Vi',
    champKey: 'Vi',
    s1: [4, 'SummonerFlash.png'],
    s2: [11, 'SummonerSmite.png'],
    rune: [8010, 'Conqueror', 'perk-images/Styles/Precision/Conqueror/Conqueror.png'],
    sec: [8300, 'Inspiration', 'perk-images/Styles/7203_Whimsy.png'],
    items: [6610, 3071, 3053, 3026, 3111, 1028, 3364],
  },
  {
    pos: 'MIDDLE',
    champId: 61,
    champName: 'Orianna',
    champKey: 'Orianna',
    s1: [4, 'SummonerFlash.png'],
    s2: [12, 'SummonerTeleport.png'],
    rune: [8230, 'Phase Rush', 'perk-images/Styles/Sorcery/PhaseRush/PhaseRush.png'],
    sec: [8300, 'Inspiration', 'perk-images/Styles/7203_Whimsy.png'],
    items: [6655, 3040, 3089, 3135, 3157, 3020, 3363],
  },
  {
    pos: 'BOTTOM',
    champId: 222,
    champName: 'Jinx',
    champKey: 'Jinx',
    s1: [4, 'SummonerFlash.png'],
    s2: [7, 'SummonerHeal.png'],
    rune: [8008, 'Lethal Tempo', 'perk-images/Styles/Precision/LethalTempo/LethalTempoTemp.png'],
    sec: [8300, 'Inspiration', 'perk-images/Styles/7203_Whimsy.png'],
    items: [3031, 3085, 3036, 3094, 3006, 3072, 3363],
  },
  {
    pos: 'UTILITY',
    champId: 412,
    champName: 'Thresh',
    champKey: 'Thresh',
    s1: [4, 'SummonerFlash.png'],
    s2: [14, 'SummonerDot.png'],
    rune: [8439, 'Aftershock', 'perk-images/Styles/Resolve/VeteranAftershock/VeteranAftershock.png'],
    sec: [8300, 'Inspiration', 'perk-images/Styles/7203_Whimsy.png'],
    items: [3870, 3190, 3109, 3050, 3117, 2055, 3364],
  },
];

const ENEMY_FALLBACK_CHAMPS = [
  { id: 122, name: 'Darius', key: 'Darius' },
  { id: 64, name: 'Lee Sin', key: 'LeeSin' },
  { id: 134, name: 'Syndra', key: 'Syndra' },
  { id: 145, name: "Kai'Sa", key: 'Kaisa' },
  { id: 111, name: 'Nautilus', key: 'Nautilus' },
];

function buildOfflineClashMatches(seed: DemoPlayerSeed): ClashMatchDetail[] {
  const now = Date.now();
  return seed.clashChamps.slice(0, 5).map((cm, idx) => {
    const duration = 1620 + idx * 145;
    const mins = duration / 60;
    const blueWin = cm.win;

    const blueParticipants: MatchParticipantDetail[] = POSITION_TEMPLATES.map((tpl, pIdx) => {
      const isTarget = tpl.pos === seed.position;
      const kills = isTarget ? cm.kills : 4 + ((pIdx + idx) % 5);
      const deaths = isTarget ? cm.deaths : 2 + ((pIdx + idx) % 4);
      const assists = isTarget ? cm.assists : 6 + ((pIdx + idx) % 7);
      const cs = isTarget ? cm.cs : tpl.pos === 'UTILITY' ? 32 : 185 + pIdx * 14;
      const dmg = isTarget ? 21400 + idx * 1900 : tpl.pos === 'UTILITY' ? 7800 : 17500 + pIdx * 2100;

      return {
        puuid: isTarget ? `demo-puuid-${seed.gameName}` : `demo-ally-${idx}-${pIdx}`,
        riotIdGameName: isTarget ? seed.gameName : `ClashMate${pIdx + 1}`,
        riotIdTagline: isTarget ? seed.tagLine : 'EUW',
        teamId: 100,
        teamPosition: tpl.pos,
        championId: isTarget ? cm.championId : tpl.champId,
        championName: isTarget ? cm.championName : tpl.champName,
        championKey: isTarget ? cm.championKey : tpl.champKey,
        champLevel: tpl.pos === 'UTILITY' ? 14 : 17,
        win: blueWin,
        kills,
        deaths,
        assists,
        cs,
        csPerMin: Number((cs / mins).toFixed(1)),
        goldEarned: tpl.pos === 'UTILITY' ? 8900 : 12400 + kills * 350,
        totalDamageDealtToChampions: dmg,
        visionScore: tpl.pos === 'UTILITY' ? 68 : 22 + pIdx * 3,
        wardsPlaced: tpl.pos === 'UTILITY' ? 28 : 9,
        controlWards: tpl.pos === 'UTILITY' ? 6 : 2,
        items: isTarget ? cm.items : tpl.items,
        summoner1Id: tpl.s1[0],
        summoner2Id: tpl.s2[0],
        summoner1Image: tpl.s1[1],
        summoner2Image: tpl.s2[1],
        keystoneId: tpl.rune[0],
        keystoneIcon: tpl.rune[2],
        keystoneName: tpl.rune[1],
        secondaryStyleId: tpl.sec[0],
        secondaryStyleIcon: tpl.sec[2],
        secondaryStyleName: tpl.sec[1],
        killParticipation: 58 + ((pIdx * 7) % 24),
      };
    });

    const redParticipants: MatchParticipantDetail[] = POSITION_TEMPLATES.map((tpl, pIdx) => {
      const ec = ENEMY_FALLBACK_CHAMPS[pIdx];
      const kills = 3 + ((pIdx + idx) % 6);
      const deaths = 4 + ((pIdx + idx) % 4);
      const assists = 5 + ((pIdx + idx) % 6);
      const cs = tpl.pos === 'UTILITY' ? 29 : 176 + pIdx * 12;
      const dmg = tpl.pos === 'UTILITY' ? 7200 : 16200 + pIdx * 1900;

      return {
        puuid: `demo-enemy-${idx}-${pIdx}`,
        riotIdGameName: `Opponent${pIdx + 1}`,
        riotIdTagline: 'EUW',
        teamId: 200,
        teamPosition: tpl.pos,
        championId: ec.id,
        championName: ec.name,
        championKey: ec.key,
        champLevel: tpl.pos === 'UTILITY' ? 13 : 16,
        win: !blueWin,
        kills,
        deaths,
        assists,
        cs,
        csPerMin: Number((cs / mins).toFixed(1)),
        goldEarned: tpl.pos === 'UTILITY' ? 8300 : 11400 + kills * 320,
        totalDamageDealtToChampions: dmg,
        visionScore: tpl.pos === 'UTILITY' ? 61 : 20 + pIdx * 2,
        wardsPlaced: tpl.pos === 'UTILITY' ? 25 : 8,
        controlWards: tpl.pos === 'UTILITY' ? 5 : 2,
        items: tpl.items,
        summoner1Id: tpl.s1[0],
        summoner2Id: tpl.s2[0],
        summoner1Image: tpl.s1[1],
        summoner2Image: tpl.s2[1],
        keystoneId: tpl.rune[0],
        keystoneIcon: tpl.rune[2],
        keystoneName: tpl.rune[1],
        secondaryStyleId: tpl.sec[0],
        secondaryStyleIcon: tpl.sec[2],
        secondaryStyleName: tpl.sec[1],
        killParticipation: 52 + ((pIdx * 6) % 25),
      };
    });

    const blueKills = blueParticipants.reduce((s, p) => s + p.kills, 0);
    const redKills = redParticipants.reduce((s, p) => s + p.kills, 0);
    const blueGold = blueParticipants.reduce((s, p) => s + p.goldEarned, 0);
    const redGold = redParticipants.reduce((s, p) => s + p.goldEarned, 0);
    const maxDamage = Math.max(
      ...blueParticipants.map((p) => p.totalDamageDealtToChampions),
      ...redParticipants.map((p) => p.totalDamageDealtToChampions),
      1
    );

    const blueTeam: MatchTeamSummary = {
      teamId: 100,
      win: blueWin,
      kills: blueKills,
      gold: blueGold,
      baronKills: blueWin ? 1 : 0,
      dragonKills: blueWin ? 3 : 1,
      towerKills: blueWin ? 8 : 3,
      heraldKills: 1,
      participants: blueParticipants,
    };

    const redTeam: MatchTeamSummary = {
      teamId: 200,
      win: !blueWin,
      kills: redKills,
      gold: redGold,
      baronKills: blueWin ? 0 : 1,
      dragonKills: blueWin ? 1 : 3,
      towerKills: blueWin ? 3 : 8,
      heraldKills: 0,
      participants: redParticipants,
    };

    const player =
      blueParticipants.find((p) => p.teamPosition === seed.position) || blueParticipants[0];

    return {
      matchId: `EUW1_DEMO_CLASH_${seed.gameName}_${idx + 1}`,
      queueId: 700,
      gameCreation: now - (idx + 1) * 7 * 24 * 3600 * 1000,
      gameDuration: duration,
      player,
      blueTeam,
      redTeam,
      maxDamage,
    };
  });
}

function buildDemoPlayer(seed: DemoPlayerSeed): PlayerScoutingData {
  const totalGames = seed.wins + seed.losses;
  const wr = totalGames > 0 ? Math.round((seed.wins / totalGames) * 100) : 50;
  const clashMatches = buildOfflineClashMatches(seed);

  // Aggregate Clash stats from the 5 matches
  const clashMap = new Map<number, RecentChampionStat>();
  for (const m of clashMatches) {
    const p = m.player;
    const prev = clashMap.get(p.championId);
    if (prev) {
      const g = prev.games + 1;
      const w = prev.wins + (p.win ? 1 : 0);
      prev.games = g;
      prev.wins = w;
      prev.winrate = Math.round((w / g) * 100);
    } else {
      clashMap.set(p.championId, makeStat(p.championId, p.championName, p.championKey, 1, p.win ? 1 : 0, p.kills, p.deaths, p.assists));
    }
  }
  const clashStats = Array.from(clashMap.values());
  const all = [...seed.ranked];

  return {
    schemaVersion: 3,
    gameName: seed.gameName,
    tagLine: seed.tagLine,
    position: seed.position,
    role: seed.role,
    profileIconId: 4568,
    summonerLevel: 245,
    soloRank: {
      queueType: 'RANKED_SOLO_5x5',
      tier: seed.tier,
      rank: seed.rank,
      leaguePoints: seed.lp,
      wins: seed.wins,
      losses: seed.losses,
      winrate: wr,
      hotStreak: Boolean(seed.hotStreak),
    },
    flexRank: {
      queueType: 'RANKED_FLEX_SR',
      tier: seed.tier === 'DIAMOND' ? 'EMERALD' : 'PLATINUM',
      rank: 'II',
      leaguePoints: 42,
      wins: 24,
      losses: 18,
      winrate: 57,
      hotStreak: false,
    },
    mainSoloRole: seed.mainSoloRole || seed.position,
    topMastery: seed.mastery,
    recentChampions: {
      all,
      ranked: seed.ranked,
      clash: clashStats,
    },
    clashMatches,
    gamesAnalyzed: {
      all: all.reduce((acc, c) => acc + c.games, 0),
      ranked: seed.ranked.reduce((acc, c) => acc + c.games, 0),
      clash: clashMatches.length,
    },
    badges: seed.badges,
    fetchedAt: Date.now(),
  };
}

const OFFLINE_TEST_TEAMS: Array<{
  teamId: string;
  name: string;
  shortName: string;
  iconId: number;
  tier: number;
  isOwnTeam: boolean;
  isNextOpponent: boolean;
  players: DemoPlayerSeed[];
}> = [
  {
    teamId: 'test-team-1',
    name: 'Your Squad (Test)',
    shortName: 'YOU',
    iconId: 23,
    tier: 2,
    isOwnTeam: true,
    isNextOpponent: false,
    players: [
      {
        gameName: 'HextechToplaner',
        tagLine: 'EUW',
        position: 'TOP',
        role: 'CAPTAIN',
        tier: 'EMERALD',
        rank: 'III',
        lp: 54,
        wins: 62,
        losses: 49,
        badges: [{ type: 'OTP', detail: 'Aatrox (62% of recent games, 410k mastery)' }],
        mastery: [
          makeMastery(266, 'Aatrox', 'Aatrox', 10, 412000),
          makeMastery(122, 'Darius', 'Darius', 7, 134000),
          makeMastery(887, 'Gwen', 'Gwen', 6, 89000),
        ],
        ranked: [
          makeStat(266, 'Aatrox', 'Aatrox', 11, 7, 7.2, 3.8, 5.4),
          makeStat(122, 'Darius', 'Darius', 4, 2, 6.5, 4.9, 4.1),
        ],
        clashChamps: [
          { championId: 266, championName: 'Aatrox', championKey: 'Aatrox', win: true, kills: 8, deaths: 2, assists: 7, cs: 234, items: [6692, 3071, 6333, 3053, 3047, 3026, 3340] },
          { championId: 266, championName: 'Aatrox', championKey: 'Aatrox', win: true, kills: 6, deaths: 3, assists: 9, cs: 218, items: [6692, 3071, 6333, 3053, 3047, 1028, 3340] },
          { championId: 887, championName: 'Gwen', championKey: 'Gwen', win: false, kills: 4, deaths: 5, assists: 4, cs: 205, items: [3115, 4633, 3089, 3157, 3047, 0, 3340] },
          { championId: 122, championName: 'Darius', championKey: 'Darius', win: true, kills: 9, deaths: 2, assists: 5, cs: 229, items: [3078, 3053, 3742, 3047, 3065, 0, 3340] },
          { championId: 266, championName: 'Aatrox', championKey: 'Aatrox', win: false, kills: 3, deaths: 4, assists: 6, cs: 196, items: [6692, 3071, 6333, 3047, 0, 0, 3340] },
        ],
      },
      {
        gameName: 'SmiteCheck',
        tagLine: 'DE1',
        position: 'JUNGLE',
        role: 'MEMBER',
        tier: 'PLATINUM',
        rank: 'I',
        lp: 78,
        wins: 48,
        losses: 37,
        hotStreak: true,
        badges: [{ type: 'HOTSTREAK', detail: '4-game ranked win streak' }],
        mastery: [
          makeMastery(64, 'Lee Sin', 'LeeSin', 9, 285000),
          makeMastery(254, 'Vi', 'Vi', 7, 142000),
          makeMastery(113, 'Sejuani', 'Sejuani', 6, 98000),
        ],
        ranked: [
          makeStat(254, 'Vi', 'Vi', 7, 5, 5.8, 3.9, 9.2),
          makeStat(64, 'Lee Sin', 'LeeSin', 6, 4, 6.4, 4.2, 7.8),
        ],
        clashChamps: [
          { championId: 113, championName: 'Sejuani', championKey: 'Sejuani', win: true, kills: 3, deaths: 2, assists: 15, cs: 168, items: [3084, 3075, 3068, 3047, 3190, 0, 3364] },
          { championId: 254, championName: 'Vi', championKey: 'Vi', win: true, kills: 6, deaths: 3, assists: 11, cs: 182, items: [6610, 3071, 3053, 3111, 3026, 0, 3364] },
          { championId: 64, championName: 'Lee Sin', championKey: 'LeeSin', win: false, kills: 5, deaths: 5, assists: 7, cs: 161, items: [6692, 3071, 3026, 3047, 0, 0, 3340] },
          { championId: 113, championName: 'Sejuani', championKey: 'Sejuani', win: true, kills: 2, deaths: 1, assists: 18, cs: 174, items: [3084, 3075, 3068, 3111, 0, 0, 3364] },
          { championId: 254, championName: 'Vi', championKey: 'Vi', win: true, kills: 7, deaths: 2, assists: 10, cs: 191, items: [6610, 3071, 3053, 3047, 0, 0, 3364] },
        ],
      },
      {
        gameName: 'MidDiffSoon',
        tagLine: 'EUW',
        position: 'MIDDLE',
        role: 'MEMBER',
        tier: 'DIAMOND',
        rank: 'IV',
        lp: 21,
        wins: 81,
        losses: 69,
        badges: [{ type: 'CLASH_POCKET_PICK', detail: 'Orianna (75% WR in Clash)' }],
        mastery: [
          makeMastery(61, 'Orianna', 'Orianna', 10, 340000),
          makeMastery(134, 'Syndra', 'Syndra', 8, 210000),
          makeMastery(777, 'Yone', 'Yone', 7, 115000),
        ],
        ranked: [
          makeStat(134, 'Syndra', 'Syndra', 8, 5, 7.4, 3.6, 6.9),
          makeStat(61, 'Orianna', 'Orianna', 6, 4, 5.9, 2.8, 9.4),
        ],
        clashChamps: [
          { championId: 61, championName: 'Orianna', championKey: 'Orianna', win: true, kills: 7, deaths: 1, assists: 12, cs: 258, items: [6655, 3040, 3089, 3135, 3157, 3020, 3363] },
          { championId: 134, championName: 'Syndra', championKey: 'Syndra', win: true, kills: 8, deaths: 2, assists: 9, cs: 244, items: [6655, 4645, 3089, 3135, 3020, 0, 3363] },
          { championId: 61, championName: 'Orianna', championKey: 'Orianna', win: false, kills: 4, deaths: 4, assists: 8, cs: 230, items: [6655, 3040, 3157, 3020, 0, 0, 3363] },
          { championId: 61, championName: 'Orianna', championKey: 'Orianna', win: true, kills: 6, deaths: 2, assists: 14, cs: 262, items: [6655, 3040, 3089, 3157, 3020, 0, 3363] },
          { championId: 777, championName: 'Yone', championKey: 'Yone', win: true, kills: 9, deaths: 3, assists: 6, cs: 241, items: [3153, 3031, 6673, 3006, 3026, 0, 3340] },
        ],
      },
      {
        gameName: 'KiteOrDie',
        tagLine: 'EUW',
        position: 'BOTTOM',
        role: 'MEMBER',
        tier: 'EMERALD',
        rank: 'IV',
        lp: 35,
        wins: 55,
        losses: 51,
        badges: [],
        mastery: [
          makeMastery(222, 'Jinx', 'Jinx', 9, 275000),
          makeMastery(145, "Kai'Sa", 'Kaisa', 8, 198000),
          makeMastery(81, 'Ezreal', 'Ezreal', 7, 160000),
        ],
        ranked: [
          makeStat(222, 'Jinx', 'Jinx', 7, 4, 8.1, 4.1, 6.8),
          makeStat(145, "Kai'Sa", 'Kaisa', 6, 3, 7.5, 4.6, 5.9),
        ],
        clashChamps: [
          { championId: 222, championName: 'Jinx', championKey: 'Jinx', win: true, kills: 10, deaths: 2, assists: 8, cs: 274, items: [3031, 3085, 3036, 3094, 3006, 3072, 3363] },
          { championId: 145, championName: "Kai'Sa", championKey: 'Kaisa', win: false, kills: 6, deaths: 5, assists: 5, cs: 240, items: [6672, 3124, 3115, 3006, 3157, 0, 3363] },
          { championId: 222, championName: 'Jinx', championKey: 'Jinx', win: true, kills: 8, deaths: 3, assists: 9, cs: 266, items: [3031, 3085, 3036, 3006, 0, 0, 3363] },
          { championId: 81, championName: 'Ezreal', championKey: 'Ezreal', win: true, kills: 7, deaths: 1, assists: 11, cs: 251, items: [3078, 3042, 6694, 3158, 3153, 0, 3363] },
          { championId: 222, championName: 'Jinx', championKey: 'Jinx', win: false, kills: 5, deaths: 4, assists: 6, cs: 229, items: [3031, 3085, 3006, 0, 0, 0, 3363] },
        ],
      },
      {
        gameName: 'VisionWard42',
        tagLine: 'DE1',
        position: 'UTILITY',
        role: 'MEMBER',
        tier: 'PLATINUM',
        rank: 'II',
        lp: 14,
        wins: 41,
        losses: 38,
        badges: [],
        mastery: [
          makeMastery(412, 'Thresh', 'Thresh', 10, 390000),
          makeMastery(111, 'Nautilus', 'Nautilus', 8, 175000),
          makeMastery(89, 'Leona', 'Leona', 7, 120000),
        ],
        ranked: [
          makeStat(412, 'Thresh', 'Thresh', 8, 5, 1.4, 4.3, 14.2),
          makeStat(111, 'Nautilus', 'Nautilus', 5, 3, 1.6, 5.1, 13.0),
        ],
        clashChamps: [
          { championId: 412, championName: 'Thresh', championKey: 'Thresh', win: true, kills: 1, deaths: 3, assists: 19, cs: 34, items: [3870, 3190, 3109, 3050, 3117, 2055, 3364] },
          { championId: 111, championName: 'Nautilus', championKey: 'Nautilus', win: true, kills: 2, deaths: 4, assists: 16, cs: 31, items: [3870, 3190, 3109, 3009, 2055, 0, 3364] },
          { championId: 89, championName: 'Leona', championKey: 'Leona', win: false, kills: 0, deaths: 6, assists: 11, cs: 28, items: [3870, 3190, 3047, 0, 0, 0, 3364] },
          { championId: 412, championName: 'Thresh', championKey: 'Thresh', win: true, kills: 2, deaths: 2, assists: 21, cs: 36, items: [3870, 3190, 3109, 3117, 2055, 0, 3364] },
          { championId: 111, championName: 'Nautilus', championKey: 'Nautilus', win: false, kills: 1, deaths: 5, assists: 12, cs: 29, items: [3870, 3190, 3047, 0, 0, 0, 3364] },
        ],
      },
    ],
  },
  {
    teamId: 'test-team-2',
    name: 'Bracket Rivals (Test)',
    shortName: 'OPP',
    iconId: 45,
    tier: 2,
    isOwnTeam: false,
    isNextOpponent: true,
    players: [
      {
        gameName: 'KledEnjoyer99',
        tagLine: 'EUW',
        position: 'TOP',
        role: 'CAPTAIN',
        tier: 'EMERALD',
        rank: 'II',
        lp: 67,
        wins: 94,
        losses: 71,
        hotStreak: true,
        badges: [
          { type: 'OTP', detail: 'Kled (72% of recent games, 680k mastery)' },
          { type: 'HOTSTREAK', detail: 'Hot streak in SoloQ (57% WR)' },
        ],
        mastery: [
          makeMastery(240, 'Kled', 'Kled', 12, 684000),
          makeMastery(58, 'Renekton', 'Renekton', 6, 74000),
          makeMastery(150, 'Gnar', 'Gnar', 5, 42000),
        ],
        ranked: [
          makeStat(240, 'Kled', 'Kled', 13, 10, 8.9, 4.2, 5.8),
          makeStat(58, 'Renekton', 'Renekton', 3, 1, 4.8, 5.1, 4.0),
        ],
        clashChamps: [
          { championId: 240, championName: 'Kled', championKey: 'Kled', win: true, kills: 11, deaths: 3, assists: 7, cs: 238, items: [6692, 3074, 3071, 3026, 3047, 0, 3340] },
          { championId: 240, championName: 'Kled', championKey: 'Kled', win: true, kills: 8, deaths: 2, assists: 6, cs: 221, items: [6692, 3074, 3071, 3047, 0, 0, 3340] },
          { championId: 58, championName: 'Renekton', championKey: 'Renekton', win: false, kills: 4, deaths: 5, assists: 3, cs: 198, items: [6692, 3071, 3053, 3047, 0, 0, 3340] },
          { championId: 240, championName: 'Kled', championKey: 'Kled', win: true, kills: 9, deaths: 4, assists: 8, cs: 229, items: [6692, 3074, 3071, 3026, 3047, 0, 3340] },
          { championId: 150, championName: 'Gnar', championKey: 'Gnar', win: false, kills: 3, deaths: 4, assists: 6, cs: 210, items: [3078, 3071, 3053, 3047, 0, 0, 3340] },
        ],
      },
      {
        gameName: 'ViegoReset',
        tagLine: '420',
        position: 'JUNGLE',
        role: 'MEMBER',
        tier: 'PLATINUM',
        rank: 'I',
        lp: 89,
        wins: 52,
        losses: 44,
        mainSoloRole: 'MIDDLE',
        badges: [{ type: 'OFF_ROLE', detail: 'Usually plays MIDDLE in SoloQ (assigned JUNGLE)' }],
        mastery: [
          makeMastery(234, 'Viego', 'Viego', 8, 192000),
          makeMastery(141, 'Kayn', 'Kayn', 7, 145000),
          makeMastery(777, 'Yone', 'Yone', 8, 220000),
        ],
        ranked: [
          makeStat(777, 'Yone', 'Yone', 9, 5, 7.1, 4.8, 5.2),
          makeStat(234, 'Viego', 'Viego', 5, 3, 6.2, 4.3, 6.9),
        ],
        clashChamps: [
          { championId: 234, championName: 'Viego', championKey: 'Viego', win: true, kills: 9, deaths: 3, assists: 8, cs: 194, items: [6672, 3078, 3153, 3026, 3111, 0, 3364] },
          { championId: 141, championName: 'Kayn', championKey: 'Kayn', win: false, kills: 5, deaths: 6, assists: 6, cs: 185, items: [6692, 3071, 6333, 3158, 0, 0, 3364] },
          { championId: 234, championName: 'Viego', championKey: 'Viego', win: true, kills: 7, deaths: 2, assists: 11, cs: 201, items: [6672, 3078, 3153, 3047, 0, 0, 3364] },
          { championId: 234, championName: 'Viego', championKey: 'Viego', win: false, kills: 4, deaths: 5, assists: 5, cs: 170, items: [6672, 3078, 3047, 0, 0, 0, 3364] },
          { championId: 141, championName: 'Kayn', championKey: 'Kayn', win: true, kills: 8, deaths: 3, assists: 9, cs: 198, items: [6692, 3071, 3053, 3158, 0, 0, 3364] },
        ],
      },
      {
        gameName: 'ViktorLaser',
        tagLine: 'EUW',
        position: 'MIDDLE',
        role: 'MEMBER',
        tier: 'DIAMOND',
        rank: 'IV',
        lp: 45,
        wins: 73,
        losses: 59,
        badges: [{ type: 'CLASH_POCKET_PICK', detail: 'Anivia (4 Clash games, 100% WR)' }],
        mastery: [
          makeMastery(112, 'Viktor', 'Viktor', 10, 315000),
          makeMastery(34, 'Anivia', 'Anivia', 9, 260000),
          makeMastery(103, 'Ahri', 'Ahri', 7, 130000),
        ],
        ranked: [
          makeStat(112, 'Viktor', 'Viktor', 10, 6, 6.9, 3.1, 7.8),
          makeStat(103, 'Ahri', 'Ahri', 5, 3, 6.1, 3.5, 8.2),
        ],
        clashChamps: [
          { championId: 34, championName: 'Anivia', championKey: 'Anivia', win: true, kills: 6, deaths: 1, assists: 13, cs: 264, items: [6657, 3040, 3089, 3157, 3020, 0, 3363] },
          { championId: 34, championName: 'Anivia', championKey: 'Anivia', win: true, kills: 5, deaths: 2, assists: 11, cs: 251, items: [6657, 3040, 3157, 3020, 0, 0, 3363] },
          { championId: 112, championName: 'Viktor', championKey: 'Viktor', win: false, kills: 4, deaths: 3, assists: 7, cs: 245, items: [6655, 3100, 3089, 3020, 0, 0, 3363] },
          { championId: 34, championName: 'Anivia', championKey: 'Anivia', win: true, kills: 7, deaths: 2, assists: 10, cs: 259, items: [6657, 3040, 3089, 3135, 3020, 0, 3363] },
          { championId: 103, championName: 'Ahri', championKey: 'Ahri', win: true, kills: 8, deaths: 2, assists: 12, cs: 238, items: [3118, 4645, 3089, 3157, 3020, 0, 3363] },
        ],
      },
      {
        gameName: 'CritHappens',
        tagLine: 'DE1',
        position: 'BOTTOM',
        role: 'MEMBER',
        tier: 'EMERALD',
        rank: 'III',
        lp: 12,
        wins: 47,
        losses: 43,
        badges: [],
        mastery: [
          makeMastery(202, 'Jhin', 'Jhin', 9, 290000),
          makeMastery(51, 'Caitlyn', 'Caitlyn', 8, 215000),
          makeMastery(22, 'Ashe', 'Ashe', 7, 140000),
        ],
        ranked: [
          makeStat(202, 'Jhin', 'Jhin', 8, 5, 7.8, 3.4, 8.1),
          makeStat(51, 'Caitlyn', 'Caitlyn', 6, 3, 6.9, 4.1, 6.0),
        ],
        clashChamps: [
          { championId: 202, championName: 'Jhin', championKey: 'Jhin', win: true, kills: 9, deaths: 2, assists: 11, cs: 268, items: [3094, 3031, 3036, 3009, 3026, 0, 3363] },
          { championId: 51, championName: 'Caitlyn', championKey: 'Caitlyn', win: false, kills: 5, deaths: 4, assists: 6, cs: 252, items: [3031, 3094, 3036, 3006, 0, 0, 3363] },
          { championId: 202, championName: 'Jhin', championKey: 'Jhin', win: true, kills: 8, deaths: 1, assists: 10, cs: 271, items: [3094, 3031, 3036, 3009, 0, 0, 3363] },
          { championId: 22, championName: 'Ashe', championKey: 'Ashe', win: true, kills: 6, deaths: 3, assists: 14, cs: 249, items: [6672, 3085, 3031, 3006, 0, 0, 3363] },
          { championId: 202, championName: 'Jhin', championKey: 'Jhin', win: false, kills: 4, deaths: 4, assists: 7, cs: 235, items: [3094, 3031, 3009, 0, 0, 0, 3363] },
        ],
      },
      {
        gameName: 'HookCityEUW',
        tagLine: 'EUW',
        position: 'UTILITY',
        role: 'MEMBER',
        tier: 'PLATINUM',
        rank: 'II',
        lp: 61,
        wins: 59,
        losses: 46,
        hotStreak: true,
        badges: [{ type: 'HOTSTREAK', detail: 'Hot streak in SoloQ' }],
        mastery: [
          makeMastery(53, 'Blitzcrank', 'Blitzcrank', 10, 355000),
          makeMastery(555, 'Pyke', 'Pyke', 8, 210000),
          makeMastery(412, 'Thresh', 'Thresh', 7, 165000),
        ],
        ranked: [
          makeStat(53, 'Blitzcrank', 'Blitzcrank', 7, 5, 1.9, 4.1, 13.8),
          makeStat(555, 'Pyke', 'Pyke', 6, 4, 4.8, 4.7, 10.6),
        ],
        clashChamps: [
          { championId: 53, championName: 'Blitzcrank', championKey: 'Blitzcrank', win: true, kills: 2, deaths: 3, assists: 17, cs: 31, items: [3870, 3190, 3109, 3117, 2055, 0, 3364] },
          { championId: 555, championName: 'Pyke', championKey: 'Pyke', win: true, kills: 6, deaths: 4, assists: 12, cs: 38, items: [3870, 3179, 3142, 3158, 0, 0, 3364] },
          { championId: 53, championName: 'Blitzcrank', championKey: 'Blitzcrank', win: false, kills: 1, deaths: 6, assists: 9, cs: 26, items: [3870, 3190, 3117, 0, 0, 0, 3364] },
          { championId: 412, championName: 'Thresh', championKey: 'Thresh', win: true, kills: 1, deaths: 2, assists: 20, cs: 33, items: [3870, 3190, 3109, 3117, 2055, 0, 3364] },
          { championId: 53, championName: 'Blitzcrank', championKey: 'Blitzcrank', win: true, kills: 3, deaths: 2, assists: 16, cs: 30, items: [3870, 3190, 3109, 3117, 0, 0, 3364] },
        ],
      },
    ],
  },
];

export function getOfflineTestBracket(
  currentSummoner?: string,
  region: BracketState['region'] = 'euw1'
): BracketState {
  const teams: BracketTeam[] = OFFLINE_TEST_TEAMS.map((t, tIdx) => ({
    teamId: t.teamId,
    name: t.name,
    shortName: t.shortName,
    iconId: t.iconId,
    tier: t.tier,
    isOwnTeam: t.isOwnTeam,
    isNextOpponent: t.isNextOpponent,
    members: t.players.map((p, pIdx) => {
      if (tIdx === 0 && pIdx === 0 && currentSummoner && currentSummoner.includes('#')) {
        const idx = currentSummoner.lastIndexOf('#');
        return {
          gameName: currentSummoner.slice(0, idx),
          tagLine: currentSummoner.slice(idx + 1),
          position: p.position,
          role: p.role,
        };
      }
      return {
        gameName: p.gameName,
        tagLine: p.tagLine,
        position: p.position,
        role: p.role,
      };
    }),
  }));

  return {
    bracketId: 'test-bracket-10p',
    tournamentId: 'test-clash-5v5',
    tournamentName: 'Test Match (10 Players · 5v5)',
    region,
    myTeamId: 'test-team-1',
    nextOpponentTeamId: 'test-team-2',
    currentSummoner,
    testSource: 'offline_fallback',
    teams,
    matches: [
      {
        matchId: 'test-match-1',
        round: 1,
        team1Id: 'test-team-1',
        team2Id: 'test-team-2',
        status: 'UPCOMING',
      },
    ],
    updatedAt: Date.now(),
  };
}

export function getDemoTeamScouting(
  teamId: string,
  teamOverride?: BracketTeam
): TeamScoutingResult | null {
  const found = OFFLINE_TEST_TEAMS.find((t) => t.teamId === teamId);
  if (!found) return null;

  const players = found.players.map((seed, idx) => {
    const memberOverride = teamOverride?.members?.[idx];
    if (memberOverride && memberOverride.gameName && memberOverride.tagLine) {
      return buildDemoPlayer({
        ...seed,
        gameName: memberOverride.gameName,
        tagLine: memberOverride.tagLine,
      });
    }
    return buildDemoPlayer(seed);
  });

  const banSuggestions: BanSuggestion[] = [];
  for (const p of players) {
    const isOtp = p.badges.some((b) => b.type === 'OTP');
    const clashTop = p.recentChampions.clash[0];
    const rankedTop = p.recentChampions.ranked[0];

    if (clashTop && clashTop.games >= 2 && clashTop.winrate >= 60) {
      banSuggestions.push({
        championId: clashTop.championId,
        championName: clashTop.championName,
        championKey: clashTop.championKey,
        targetPlayer: `${p.gameName}#${p.tagLine}`,
        targetRole: p.position,
        reason: 'CLASH_PICK',
        score: 92 + clashTop.winrate * 0.1,
        detail: `${clashTop.games} Clash games (${clashTop.winrate}% WR)`,
      });
    } else if (rankedTop) {
      banSuggestions.push({
        championId: rankedTop.championId,
        championName: rankedTop.championName,
        championKey: rankedTop.championKey,
        targetPlayer: `${p.gameName}#${p.tagLine}`,
        targetRole: p.position,
        reason: isOtp ? 'OTP' : 'HIGH_WR',
        score: (isOtp ? 95 : 70) + rankedTop.winrate * 0.15,
        detail: `${rankedTop.games}G ${rankedTop.winrate}% WR (${rankedTop.kda} KDA)`,
      });
    }
  }

  banSuggestions.sort((a, b) => b.score - a.score);
  const topBans = banSuggestions.slice(0, 6);

  const mid = players.find((p) => p.position === 'MIDDLE');
  const jgl = players.find((p) => p.position === 'JUNGLE');
  if (jgl && !jgl.badges.some((b) => b.type === 'JGL_PATH_BOT')) {
    jgl.badges.push({
      type: 'JGL_PATH_BOT',
      detail: 'Starts Bot-Side in 80% of analyzed games',
    });
  }

  const synergyPairs: TeamSynergyPair[] =
    mid && jgl
      ? [
          {
            playerA: `${jgl.gameName}#${jgl.tagLine}`,
            playerB: `${mid.gameName}#${mid.tagLine}`,
            roleA: 'JUNGLE',
            roleB: 'MIDDLE',
            sharedGames: 7,
            sharedWins: 5,
            winrate: 71,
            clashGames: 3,
          },
        ]
      : [];

  const sampleGd15 = [480, 210, 620, -190, 140];
  const sampleCsd15 = [9, 6, 12, -5, 2];
  players.forEach((pl, idx) => {
    if (!pl.laningStats) {
      pl.laningStats = {
        gamesAnalyzed: 5,
        avgGd15: sampleGd15[idx % sampleGd15.length],
        avgCsd15: sampleCsd15[idx % sampleCsd15.length],
      };
    }
  });

  const earlyTendencies: TeamEarlyTendencies = {
    analyzedMatches: 5,
    jungleStartTopPct: 20,
    jungleStartBotPct: 80,
    invadeRatePct: 40,
    preferredGankLane: 'TOP',
    preferredGankSharePct: 60,
    avgVoidgrubs: 2.4,
    avgEarlyDragons: 0.8,
    objectiveFocus: 'GRUBS_HERALD',
  };

  const selfScoutTargets = found.isOwnTeam
    ? buildSelfScoutTargets(players, topBans)
    : undefined;

  return {
    teamId: found.teamId,
    teamName: teamOverride?.name || found.name,
    shortName: teamOverride?.shortName || found.shortName,
    region: 'euw1',
    players,
    banSuggestions: topBans,
    selfScoutTargets,
    synergyPairs,
    earlyTendencies,
    fetchedAt: Date.now(),
  };
}
