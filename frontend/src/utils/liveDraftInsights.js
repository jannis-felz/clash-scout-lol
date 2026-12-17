const STANDARD_ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];

function addPlayerChampsToMap(player, champMetaById) {
  const lists = [
    player.recentChampions?.all || [],
    player.recentChampions?.ranked || [],
    player.recentChampions?.clash || [],
    player.topMastery || [],
  ];
  for (const list of lists) {
    for (const c of list) {
      if (c && typeof c.championId === 'number' && !champMetaById.has(c.championId)) {
        champMetaById.set(c.championId, {
          id: c.championId,
          name: c.championName || `Champ ${c.championId}`,
          key: c.championKey || 'Aatrox',
        });
      }
    }
  }
}

function getPlayerGamesOnChamp(player, championId) {
  const allEntry = (player.recentChampions?.all || []).find((c) => c.championId === championId);
  if (allEntry) return allEntry.games || 0;
  const rankedEntry = (player.recentChampions?.ranked || []).find((c) => c.championId === championId);
  const clashEntry = (player.recentChampions?.clash || []).find((c) => c.championId === championId);
  return Math.max(rankedEntry?.games || 0, clashEntry?.games || 0);
}

function playerPlaysChampion(player, championId) {
  return (
    (player.recentChampions?.clash || []).some((c) => c.championId === championId) ||
    (player.recentChampions?.ranked || []).some((c) => c.championId === championId) ||
    (player.recentChampions?.all || []).some((c) => c.championId === championId) ||
    (player.topMastery || []).some((m) => m.championId === championId)
  );
}

function isComfortForPlayer(player, championId, championName) {
  if (getPlayerGamesOnChamp(player, championId) >= 3) {
    return true;
  }
  const topTwoMastery = (player.topMastery || []).slice(0, 2);
  if (topTwoMastery.some((m) => m.championId === championId)) {
    return true;
  }
  const lowerName = (championName || '').toLowerCase();
  return (player.badges || []).some(
    (b) =>
      (b.type === 'OTP' || b.type === 'CLASH_POCKET_PICK') &&
      lowerName &&
      (b.detail || '').toLowerCase().includes(lowerName)
  );
}

/**
 * Pure helper computing remaining open enemy roles, Phase-2 smart ban
 * recommendations, and comfort/flex warnings for picked/hovered enemy champions.
 */
export function computeLiveDraftInsights(champSelect, scouting, allChampions = []) {
  if (!champSelect || !scouting) {
    return {
      remainingRoles: [...STANDARD_ROLES],
      pickedEnemyChampions: [],
      phase2BanRecommendations: [],
    };
  }

  const unavailableIds = new Set();
  for (const id of champSelect.myTeamBans || []) {
    if (id > 0) unavailableIds.add(id);
  }
  for (const id of champSelect.theirTeamBans || []) {
    if (id > 0) unavailableIds.add(id);
  }
  for (const slot of champSelect.myTeamPicks || []) {
    if (slot.championId > 0) unavailableIds.add(slot.championId);
  }
  for (const slot of champSelect.theirTeamPicks || []) {
    if (slot.championId > 0) unavailableIds.add(slot.championId);
  }

  const champMetaById = new Map();
  for (const c of allChampions || []) {
    if (c && typeof c.id === 'number') {
      champMetaById.set(c.id, c);
    }
  }
  for (const p of scouting.players || []) {
    addPlayerChampsToMap(p, champMetaById);
  }

  const filledRoles = new Set();
  const pickedEnemyChampions = [];
  const seenEnemyChampIds = new Set();

  for (const slot of champSelect.theirTeamPicks || []) {
    const effectiveId = slot.championId > 0 ? slot.championId : slot.championPickIntent;
    if (!effectiveId || effectiveId <= 0 || seenEnemyChampIds.has(effectiveId)) continue;
    seenEnemyChampIds.add(effectiveId);

    const meta = champMetaById.get(effectiveId);
    const championName = meta?.name || `Champ #${effectiveId}`;
    const championKey = meta?.key || 'Aatrox';

    const matched = (scouting.players || []).filter((p) =>
      playerPlaysChampion(p, effectiveId)
    );
    const matchedNames = matched.map((p) => `${p.gameName}#${p.tagLine}`);
    const isFlexWarning = matched.length >= 2;
    const isComfortPick = matched.some((p) =>
      isComfortForPlayer(p, effectiveId, championName)
    );

    let detail = '';
    if (matched.length > 0) {
      const topMatch = matched
        .slice()
        .sort((a, b) => getPlayerGamesOnChamp(b, effectiveId) - getPlayerGamesOnChamp(a, effectiveId))[0];
      const games = getPlayerGamesOnChamp(topMatch, effectiveId);
      detail = games > 0 ? `${topMatch.gameName} (${games}G)` : topMatch.gameName;
    }

    pickedEnemyChampions.push({
      championId: effectiveId,
      championName,
      championKey,
      completed: slot.championId > 0,
      matchedPlayers: matchedNames,
      isComfortPick,
      isFlexWarning,
      detail,
    });

    if (slot.championId > 0) {
      if (STANDARD_ROLES.includes(slot.assignedPosition)) {
        filledRoles.add(slot.assignedPosition);
      } else if (matched.length === 1 && STANDARD_ROLES.includes(matched[0].position)) {
        filledRoles.add(matched[0].position);
      } else if (matched.length > 0) {
        const unfilledMatch = matched.find(
          (p) => STANDARD_ROLES.includes(p.position) && !filledRoles.has(p.position)
        );
        if (unfilledMatch) {
          filledRoles.add(unfilledMatch.position);
        }
      }
    }
  }

  const remainingRoles = STANDARD_ROLES.filter((r) => !filledRoles.has(r));
  const remainingSet = new Set(remainingRoles);

  const recommended = [];
  const addedChampIds = new Set();

  const sortedSuggestions = (scouting.banSuggestions || [])
    .filter((s) => !unavailableIds.has(s.championId))
    .slice()
    .sort((a, b) => {
      const aOpen = a.targetRole && remainingSet.has(a.targetRole) ? 1 : 0;
      const bOpen = b.targetRole && remainingSet.has(b.targetRole) ? 1 : 0;
      if (aOpen !== bOpen) return bOpen - aOpen;
      return b.score - a.score;
    });

  for (const s of sortedSuggestions) {
    if (recommended.length >= 5) break;
    if (addedChampIds.has(s.championId)) continue;
    addedChampIds.add(s.championId);
    recommended.push(s);
  }

  // Supplement from unbanned comfort picks of players in still-open roles
  if (recommended.length < 5) {
    for (const p of scouting.players || []) {
      if (!remainingSet.has(p.position)) continue;
      const pool = [
        ...(p.recentChampions?.clash || []),
        ...(p.recentChampions?.ranked || []),
      ];
      for (const c of pool) {
        if (recommended.length >= 5) break;
        if (unavailableIds.has(c.championId) || addedChampIds.has(c.championId)) continue;
        addedChampIds.add(c.championId);
        recommended.push({
          championId: c.championId,
          championName: c.championName,
          championKey: c.championKey,
          targetPlayer: `${p.gameName}#${p.tagLine}`,
          targetRole: p.position,
          reason: 'HIGH_WR',
          score: 65 + (c.winrate || 50) * 0.1,
          detail: `${c.games}G ${c.winrate}% WR`,
        });
      }
      if (recommended.length >= 5) break;
    }
  }

  return {
    remainingRoles,
    pickedEnemyChampions,
    phase2BanRecommendations: recommended,
  };
}
