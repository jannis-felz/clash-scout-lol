import { ExternalLink, Eye, Flame, Shield, Swords, X } from 'lucide-react';
import React from 'react';
import {
  buildOpGgProfileUrl,
  buildUGgProfileUrl,
  getChampionIconUrl,
  getItemIconUrl,
  getRuneIconUrl,
  getSpellIconUrl,
} from '../api';
import { useI18n } from '../i18n';
import {
  ClashMatchDetail,
  MatchParticipantDetail,
  MatchTeamSummary,
  PlatformRegion,
} from '../types';

interface ClashMatchDetailsProps {
  match: ClashMatchDetail;
  playerLabel: string;
  region: PlatformRegion;
  ddragonVersion: string;
  onClose: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s.toString().padStart(2, '0')}s`;
}

function formatRelativeDate(ts: number): string {
  if (!ts) return '';
  const diffDays = Math.floor((Date.now() - ts) / (24 * 3600 * 1000));
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return '1d ago';
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString();
}

export const ClashMatchDetails: React.FC<ClashMatchDetailsProps> = React.memo(({
  match,
  playerLabel,
  region,
  ddragonVersion,
  onClose,
}) => {
  const { t } = useI18n();

  const renderTeamBlock = (team: MatchTeamSummary, isBlue: boolean) => {
    const teamColor = isBlue ? 'text-[#60A5FA]' : 'text-[#E84057]';
    const borderColor = isBlue ? 'border-[#60A5FA]/35' : 'border-[#E84057]/35';

    return (
      <div className={`overflow-hidden rounded-xl border ${borderColor} bg-[#091428]/90`}>
        {/* Team Objectives Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3554] bg-[#0A1428] px-3 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span className={`font-extrabold ${teamColor}`}>
              {isBlue ? t('blueTeam') : t('redTeam')}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                team.win
                  ? 'bg-[#2ECC71]/20 text-[#2ECC71]'
                  : 'bg-[#E84057]/20 text-[#E84057]'
              }`}
            >
              {team.win ? t('victory') : t('defeat')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#A09B8C]">
            <span className="font-semibold text-[#F0E6D2]">
              {team.kills} Kills
            </span>
            <span>{(team.gold / 1000).toFixed(1)}k {t('goldLabel')}</span>
            <span className="inline-flex items-center gap-1" title="Towers">
              <Shield className="h-3 w-3 text-[#C8AA6E]" /> {team.towerKills}
            </span>
            <span className="inline-flex items-center gap-1" title="Dragons">
              <Flame className="h-3 w-3 text-[#F39C12]" /> {team.dragonKills}
            </span>
            <span title="Barons">Baron: {team.baronKills}</span>
            <span title="Heralds">Herald: {team.heraldKills}</span>
          </div>
        </div>

        {/* Participants Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#1E3554]/70 text-[10px] uppercase tracking-wider text-[#A09B8C]">
                <th className="px-3 py-1.5">Champion / Player</th>
                <th className="px-2 py-1.5">KDA</th>
                <th className="px-2 py-1.5 w-36">{t('damageLabel')}</th>
                <th className="px-2 py-1.5">{t('visionLabel')}</th>
                <th className="px-2 py-1.5">{t('csLabel')} / {t('goldLabel')}</th>
                <th className="px-3 py-1.5">{t('itemsLabel')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3554]/50">
              {team.participants.map((p: MatchParticipantDetail) => {
                const isTarget = p.puuid === match.player.puuid;
                const kda =
                  p.deaths > 0
                    ? ((p.kills + p.assists) / p.deaths).toFixed(2)
                    : (p.kills + p.assists).toFixed(2);
                const dmgPct = Math.max(
                  4,
                  Math.round((p.totalDamageDealtToChampions / Math.max(1, match.maxDamage)) * 100)
                );

                return (
                  <tr
                    key={`${p.puuid}-${p.championId}`}
                    className={
                      isTarget
                        ? 'bg-[#C8AA6E]/15'
                        : 'hover:bg-[#14253D]/40'
                    }
                  >
                    {/* Champion + Spells + Runes + Name */}
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <div className="relative shrink-0">
                          <img
                    loading="lazy"
                    decoding="async"
                            src={getChampionIconUrl(ddragonVersion, p.championKey)}
                            alt={p.championName}
                            className="h-9 w-9 rounded-md border border-[#C8AA6E]/40 object-cover"
                          />
                          <span className="absolute -bottom-1 -right-1 rounded bg-[#091428] px-1 text-[9px] font-bold text-[#F0E6D2] ring-1 ring-[#1E3554]">
                            {p.champLevel}
                          </span>
                        </div>

                        {/* Spells */}
                        <div className="flex flex-col gap-0.5 shrink-0">
                          <img
                    loading="lazy"
                    decoding="async"
                            src={getSpellIconUrl(ddragonVersion, p.summoner1Image)}
                            alt="S1"
                            className="h-4 w-4 rounded-sm border border-[#1E3554]"
                          />
                          <img
                    loading="lazy"
                    decoding="async"
                            src={getSpellIconUrl(ddragonVersion, p.summoner2Image)}
                            alt="S2"
                            className="h-4 w-4 rounded-sm border border-[#1E3554]"
                          />
                        </div>

                        {/* Runes */}
                        <div className="flex flex-col gap-0.5 shrink-0">
                          <img
                    loading="lazy"
                    decoding="async"
                            src={getRuneIconUrl(p.keystoneIcon)}
                            alt={p.keystoneName}
                            title={p.keystoneName}
                            className="h-4 w-4 rounded-full bg-[#091428]"
                          />
                          <img
                    loading="lazy"
                    decoding="async"
                            src={getRuneIconUrl(p.secondaryStyleIcon)}
                            alt={p.secondaryStyleName}
                            title={p.secondaryStyleName}
                            className="h-4 w-4 rounded-full bg-[#091428] p-0.5"
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span
                              className={`truncate font-bold ${
                                isTarget ? 'text-[#C8AA6E]' : 'text-[#F0E6D2]'
                              }`}
                            >
                              {p.riotIdGameName}
                              <span className="text-[10px] font-normal text-[#A09B8C]">
                                #{p.riotIdTagline}
                              </span>
                            </span>
                            <a
                              href={buildOpGgProfileUrl(region, p.riotIdGameName, p.riotIdTagline)}
                              target="_blank"
                              rel="noreferrer"
                              title="op.gg"
                              className="text-[#60A5FA] hover:text-[#F0E6D2]"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                            <a
                              href={buildUGgProfileUrl(region, p.riotIdGameName, p.riotIdTagline)}
                              target="_blank"
                              rel="noreferrer"
                              title="u.gg"
                              className="text-[#0AC8B9] hover:text-[#F0E6D2]"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                          <div className="text-[10px] text-[#A09B8C]">{p.championName}</div>
                        </div>
                      </div>
                    </td>

                    {/* KDA */}
                    <td className="px-2 py-2 whitespace-nowrap">
                      <div className="font-bold text-[#F0E6D2]">
                        {p.kills} / <span className="text-[#E84057]">{p.deaths}</span> / {p.assists}
                      </div>
                      <div className="text-[10px] text-[#A09B8C]">
                        {kda} KDA · {p.killParticipation}% {t('kpLabel')}
                      </div>
                    </td>

                    {/* Damage Bar */}
                    <td className="px-2 py-2">
                      <div className="text-[11px] font-semibold text-[#F0E6D2]">
                        {p.totalDamageDealtToChampions.toLocaleString()}
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#1E3554]">
                        <div
                          className={`h-full rounded-full ${
                            isBlue ? 'bg-[#60A5FA]' : 'bg-[#E84057]'
                          }`}
                          style={{ width: `${dmgPct}%` }}
                        />
                      </div>
                    </td>

                    {/* Vision */}
                    <td className="px-2 py-2 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 font-semibold text-[#F0E6D2]">
                        <Eye className="h-3 w-3 text-[#0AC8B9]" />
                        {p.visionScore}
                      </div>
                      <div className="text-[10px] text-[#A09B8C]">
                        {p.controlWards} Pink · {p.wardsPlaced}W
                      </div>
                    </td>

                    {/* CS & Gold */}
                    <td className="px-2 py-2 whitespace-nowrap">
                      <div className="font-semibold text-[#F0E6D2]">
                        {p.cs} <span className="text-[10px] text-[#A09B8C]">({p.csPerMin}/m)</span>
                      </div>
                      <div className="text-[10px] text-[#C8AA6E]">
                        {(p.goldEarned / 1000).toFixed(1)}k
                      </div>
                    </td>

                    {/* 7 Item Slots */}
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1">
                        {p.items.slice(0, 7).map((itemId, idx) =>
                          itemId > 0 ? (
                            <img
                    loading="lazy"
                    decoding="async"
                              key={idx}
                              src={getItemIconUrl(ddragonVersion, itemId)}
                              alt={`Item ${itemId}`}
                              className={`h-6 w-6 rounded border object-cover ${
                                idx === 6
                                  ? 'rounded-full border-[#C8AA6E]/50'
                                  : 'border-[#1E3554]'
                              }`}
                            />
                          ) : (
                            <div
                              key={idx}
                              className={`h-6 w-6 rounded border border-[#1E3554]/60 bg-[#0A1428] ${
                                idx === 6 ? 'rounded-full' : ''
                              }`}
                            />
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="hextech-panel-gold rounded-xl p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3554] pb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Swords className="h-4 w-4 text-[#C8AA6E]" />
          <span className="text-sm font-extrabold text-[#F0E6D2]">{playerLabel}</span>
          <span
            className={`rounded px-2 py-0.5 text-xs font-bold ${
              match.player.win
                ? 'bg-[#2ECC71]/20 text-[#2ECC71]'
                : 'bg-[#E84057]/20 text-[#E84057]'
            }`}
          >
            {match.player.win ? t('victory') : t('defeat')}
          </span>
          <span className="rounded border border-[#C8AA6E]/40 bg-[#C8AA6E]/10 px-2 py-0.5 text-[11px] font-semibold text-[#C8AA6E]">
            Clash · {match.player.championName}
          </span>
          <span className="text-xs text-[#A09B8C]">
            {formatDuration(match.gameDuration)} · {formatRelativeDate(match.gameCreation)}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 rounded-lg border border-[#1E3554] bg-[#091428] px-2.5 py-1 text-xs font-semibold text-[#A09B8C] hover:border-[#C8AA6E]/50 hover:text-[#F0E6D2]"
        >
          <X className="h-3.5 w-3.5" />
          {t('collapseMatch')}
        </button>
      </div>

      <div className="space-y-3">
        {renderTeamBlock(match.blueTeam, true)}
        {renderTeamBlock(match.redTeam, false)}
      </div>
    </div>
  );
});
