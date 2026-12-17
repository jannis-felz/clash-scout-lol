import { Crown, Swords, Trophy } from 'lucide-react';
import React from 'react';
import { useI18n } from '../i18n';
import { BracketMatch, BracketState, BracketTeam } from '../types';

interface BracketViewProps {
  bracket: BracketState;
  selectedTeamId: string | null;
  onSelectTeam: (team: BracketTeam) => void;
}

export const BracketView: React.FC<BracketViewProps> = React.memo(({
  bracket,
  selectedTeamId,
  onSelectTeam,
}) => {
  const { t } = useI18n();

  const teamMap = new Map<string, BracketTeam>();
  for (const tm of bracket.teams) {
    teamMap.set(tm.teamId, tm);
  }

  const rounds = Array.from(
    new Set(bracket.matches.filter((m) => !m.loserBracket).map((m) => m.round))
  ).sort((a, b) => a - b);

  const getRoundLabel = (round: number) => {
    if (round === 1) return t('quarterfinals');
    if (round === 2) return t('semifinals');
    return t('finals');
  };

  const renderTeamSlot = (teamId: string, match: BracketMatch) => {
    const team = teamMap.get(teamId);
    if (!team) {
      return (
        <div className="flex items-center justify-between rounded border border-[#1E3554]/60 bg-[#091428]/60 px-2.5 py-1.5 text-xs text-[#5B5A56]">
          <span>{t('tbd')}</span>
        </div>
      );
    }

    const isSelected = selectedTeamId === team.teamId;
    const isWinner = match.winnerId === team.teamId;

    return (
      <button
        type="button"
        onClick={() => onSelectTeam(team)}
        className={`flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-left text-xs transition ${
          isSelected
            ? 'border-[#C8AA6E] bg-[#C8AA6E]/20 text-[#F0E6D2]'
            : team.isNextOpponent
            ? 'border-[#C8AA6E]/60 bg-[#C8AA6E]/10 text-[#F0E6D2] hover:bg-[#C8AA6E]/20'
            : team.isOwnTeam
            ? 'border-[#0AC8B9]/60 bg-[#0AC8B9]/10 text-[#F0E6D2] hover:bg-[#0AC8B9]/20'
            : 'border-[#1E3554] bg-[#0F1B2E] text-[#CDFAFA] hover:border-[#C8AA6E]/40'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="rounded bg-[#091428] px-1 py-0.5 font-mono text-[10px] font-bold text-[#C8AA6E]">
            {team.shortName || '---'}
          </span>
          <span className="truncate font-semibold">{team.name}</span>
        </div>
        <div className="ml-2 flex shrink-0 items-center gap-1">
          {team.isOwnTeam && (
            <span className="rounded bg-[#0AC8B9]/20 px-1 py-0.5 text-[9px] font-bold text-[#0AC8B9]">
              YOU
            </span>
          )}
          {team.isNextOpponent && (
            <span className="rounded bg-[#C8AA6E] px-1 py-0.5 text-[9px] font-bold text-[#091428]">
              NEXT
            </span>
          )}
          {isWinner && <Crown className="h-3 w-3 text-[#C8AA6E]" />}
        </div>
      </button>
    );
  };

  return (
    <section className="hextech-panel rounded-xl p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#C8AA6E]" />
          <h2 className="text-sm font-bold tracking-wide text-[#F0E6D2]">
            {bracket.tournamentName || t('bracketTitle')}
          </h2>
          <span className="rounded border border-[#1E3554] bg-[#091428] px-2 py-0.5 text-[10px] uppercase text-[#A09B8C]">
            {bracket.region.toUpperCase()}
          </span>
        </div>

        {/* Quick 8-team pill bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          {bracket.teams.map((tm) => {
            const active = selectedTeamId === tm.teamId;
            return (
              <button
                key={tm.teamId}
                type="button"
                onClick={() => onSelectTeam(tm)}
                className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'border-[#C8AA6E] bg-[#C8AA6E] text-[#091428]'
                    : tm.isNextOpponent
                    ? 'border-[#C8AA6E]/60 bg-[#C8AA6E]/15 text-[#F0E6D2] hover:bg-[#C8AA6E]/25'
                    : tm.isOwnTeam
                    ? 'border-[#0AC8B9]/60 bg-[#0AC8B9]/15 text-[#0AC8B9] hover:bg-[#0AC8B9]/25'
                    : 'border-[#1E3554] bg-[#091428] text-[#A09B8C] hover:border-[#C8AA6E]/40 hover:text-[#F0E6D2]'
                }`}
              >
                <span>[{tm.shortName || 'TM'}]</span>
                <span className="hidden xl:inline">{tm.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bracket Columns */}
      {rounds.length > 0 && (
        <div
          className={`grid grid-cols-1 gap-3 ${
            rounds.length === 1 ? 'md:grid-cols-1 max-w-md' : 'md:grid-cols-3'
          }`}
        >
          {rounds.map((r) => {
            const roundMatches = bracket.matches.filter(
              (m) => !m.loserBracket && m.round === r
            );
            return (
              <div key={r} className="space-y-2">
                {rounds.length > 1 && (
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C8AA6E]">
                    <Swords className="h-3 w-3" />
                    {getRoundLabel(r)}
                  </div>
                )}
                <div className="space-y-2">
                  {roundMatches.map((m) => (
                    <div
                      key={m.matchId}
                      className="space-y-1 rounded-lg border border-[#1E3554] bg-[#0A1428]/90 p-2"
                    >
                      {renderTeamSlot(m.team1Id, m)}
                      {renderTeamSlot(m.team2Id, m)}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
});
