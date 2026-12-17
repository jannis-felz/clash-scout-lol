import {
  BanSuggestion,
  CachedMatchSummary,
  ClashPosition,
  MatchParticipantDetail,
  PlayerScoutingData,
  SelfScoutBackupChampion,
  SelfScoutTarget,
  TeamSynergyPair,
} from './types';

function findPlayerByTarget(
  players: PlayerScoutingData[],
  targetPlayer: string
): PlayerScoutingData | undefined {
  const normalizedTarget = targetPlayer.trim().toLowerCase();
  return players.find(
    (p) => `${p.gameName}#${p.tagLine}`.toLowerCase() === normalizedTarget
  );
}

function collectBackupChampions(
  player: PlayerScoutingData | undefined,
  excludedChampionId: number
): SelfScoutBackupChampion[] {
  if (!player) return [];

  const backups: SelfScoutBackupChampion[] = [];
  const seen = new Set<number>([excludedChampionId]);

  const addBackup = (entry: SelfScoutBackupChampion) => {
    if (backups.length >= 2) return;
    if (seen.has(entry.championId)) return;
    seen.add(entry.championId);
    backups.push(entry);
  };

  for (const champ of player.recentChampions?.clash ?? []) {
    addBackup({
      championId: champ.championId,
      championName: champ.championName,
      championKey: champ.championKey,
      games: champ.games,
      winrate: champ.winrate,
    });
  }

  for (const champ of player.recentChampions?.ranked ?? []) {
    addBackup({
      championId: champ.championId,
      championName: champ.championName,
      championKey: champ.championKey,
      games: champ.games,
      winrate: champ.winrate,
    });
  }

  for (const mastery of player.topMastery ?? []) {
    addBackup({
      championId: mastery.championId,
      championName: mastery.championName,
      championKey: mastery.championKey,
      games: Math.max(1, Math.round(mastery.championPoints / 10000)),
      winrate: 50,
    });
  }

  return backups;
}

/**
 * Builds self-scout target-ban warnings from the top 5 ban suggestions,
 * pairing each threatened champion with up to 2 backup picks for that player.
 */
export function buildSelfScoutTargets(
  players: PlayerScoutingData[],
  banSuggestions: BanSuggestion[]
): SelfScoutTarget[] {
  return banSuggestions.slice(0, 5).map((suggestion) => {
    const player = findPlayerByTarget(players, suggestion.targetPlayer);
    const targetRole: ClashPosition | undefined =
      suggestion.targetRole ?? player?.position;

    return {
      targetPlayer: suggestion.targetPlayer,
      targetRole,
      championId: suggestion.championId,
      championName: suggestion.championName,
      championKey: suggestion.championKey,
      reason: suggestion.reason,
      detail: suggestion.detail,
      backupChampions: collectBackupChampions(player, suggestion.championId),
    };
  });
}

function matchParticipantForPlayer(
  player: PlayerScoutingData,
  participants: MatchParticipantDetail[]
): MatchParticipantDetail | undefined {
  const playerRiotId = `${player.gameName}#${player.tagLine}`.toLowerCase();

  return participants.find((part) => {
    if (player.puuid && part.puuid && part.puuid === player.puuid) {
      return true;
    }
    const partRiotId = `${part.riotIdGameName ?? ''}#${part.riotIdTagline ?? ''}`.toLowerCase();
    return partRiotId === playerRiotId;
  });
}

/**
 * Detects premade/synergy pairs among the scouted roster based on shared
 * same-team appearances across cached match summaries.
 */
export function detectTeamSynergies(
  players: PlayerScoutingData[],
  matches: CachedMatchSummary[],
  minSharedGames = 3
): TeamSynergyPair[] {
  if (players.length < 2 || matches.length === 0) {
    return [];
  }

  interface PairAccumulator {
    i: number;
    j: number;
    sharedGames: number;
    sharedWins: number;
    clashGames: number;
  }

  const pairStats = new Map<string, PairAccumulator>();

  for (const match of matches) {
    const matchedByIndex = players.map((player) =>
      matchParticipantForPlayer(player, match.participants ?? [])
    );

    for (let i = 0; i < players.length; i++) {
      const partA = matchedByIndex[i];
      if (!partA) continue;
      if (partA.teamId !== 100 && partA.teamId !== 200) continue;

      for (let j = i + 1; j < players.length; j++) {
        const partB = matchedByIndex[j];
        if (!partB) continue;
        // Only count matches where both players were on the exact same team.
        if (partA.teamId !== partB.teamId) continue;

        const key = `${i}:${j}`;
        let acc = pairStats.get(key);
        if (!acc) {
          acc = { i, j, sharedGames: 0, sharedWins: 0, clashGames: 0 };
          pairStats.set(key, acc);
        }

        acc.sharedGames += 1;
        const teamWon =
          match.teams?.find((t) => t.teamId === partA.teamId)?.win ?? partA.win;
        if (teamWon) {
          acc.sharedWins += 1;
        }
        if (match.queueId === 700) {
          acc.clashGames += 1;
        }
      }
    }
  }

  const pairs: TeamSynergyPair[] = [];
  for (const acc of pairStats.values()) {
    if (acc.sharedGames < minSharedGames) continue;

    const playerA = players[acc.i];
    const playerB = players[acc.j];
    const winrate = Math.round((acc.sharedWins / acc.sharedGames) * 100);

    pairs.push({
      playerA: `${playerA.gameName}#${playerA.tagLine}`,
      playerB: `${playerB.gameName}#${playerB.tagLine}`,
      roleA: playerA.position,
      roleB: playerB.position,
      sharedGames: acc.sharedGames,
      sharedWins: acc.sharedWins,
      winrate,
      clashGames: acc.clashGames,
    });
  }

  pairs.sort((a, b) => b.sharedGames - a.sharedGames || b.winrate - a.winrate);
  return pairs;
}
