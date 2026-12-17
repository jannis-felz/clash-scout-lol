import { ChampionMeta, ChampSelectState, LiveDraftInsights, TeamScoutingResult } from '../types';

export function computeLiveDraftInsights(
  champSelect: ChampSelectState | null | undefined,
  scouting: TeamScoutingResult | null | undefined,
  allChampions?: ChampionMeta[]
): LiveDraftInsights;
