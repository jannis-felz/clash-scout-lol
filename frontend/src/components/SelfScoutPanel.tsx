import { Shield } from 'lucide-react';
import React from 'react';
import { getChampionIconUrl } from '../api';
import { useI18n } from '../i18n';
import { SelfScoutTarget } from '../types';

interface SelfScoutPanelProps {
  targets: SelfScoutTarget[];
  ddragonVersion: string;
}

const SHORT_ROLE: Record<string, string> = {
  TOP: 'TOP',
  JUNGLE: 'JGL',
  MIDDLE: 'MID',
  BOTTOM: 'BOT',
  UTILITY: 'SUP',
};

export const SelfScoutPanel: React.FC<SelfScoutPanelProps> = ({
  targets,
  ddragonVersion,
}) => {
  const { t } = useI18n();

  return (
    <div className="rounded-xl border border-[#C8AA6E]/30 bg-[#0A1428]/90 p-3.5">
      <div className="mb-3 flex flex-col gap-0.5">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[#C8AA6E]" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#F0E6D2]">
            {t('selfScoutTitle')}
          </h3>
        </div>
        <p className="text-[11px] text-[#A09B8C]">{t('selfScoutSubtitle')}</p>
      </div>

      {targets.length === 0 ? (
        <p className="rounded-lg border border-[#1E3554] bg-[#060E1E]/70 px-3 py-2.5 text-xs text-[#A09B8C]">
          {t('selfScoutNoThreats')}
        </p>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {targets.map((target) => {
            const roleLabel = target.targetRole
              ? SHORT_ROLE[target.targetRole] ?? target.targetRole
              : '';

            return (
              <div
                key={`${target.targetPlayer}-${target.championId}`}
                className="flex flex-col justify-between gap-2.5 rounded-lg border border-[#1E3554] bg-[#060E1E]/85 p-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <img
                    src={getChampionIconUrl(ddragonVersion, target.championKey)}
                    alt={target.championName}
                    className="h-10 w-10 shrink-0 rounded border border-[#E84057]/60 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-xs font-bold text-[#F0E6D2]">
                        {target.championName}
                      </span>
                      <span className="shrink-0 rounded border border-[#C8AA6E]/40 bg-[#C8AA6E]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#C8AA6E]">
                        {target.reason}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[#0AC8B9]">
                      {target.targetPlayer}
                      {roleLabel ? ` · ${roleLabel}` : ''}
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-[#A09B8C]">
                      {target.detail}
                    </div>
                  </div>
                </div>

                {target.backupChampions.length > 0 && (
                  <div className="border-t border-[#1E3554]/80 pt-2">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#0AC8B9]">
                      {t('selfScoutBackupsLabel')}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {target.backupChampions.map((backup) => (
                        <div
                          key={backup.championId}
                          className="flex items-center gap-1.5 rounded border border-[#1E3554] bg-[#0A1428] px-2 py-1"
                        >
                          <img
                            src={getChampionIconUrl(ddragonVersion, backup.championKey)}
                            alt={backup.championName}
                            className="h-4 w-4 rounded-sm object-cover"
                          />
                          <span className="text-[11px] font-medium text-[#F0E6D2]">
                            {backup.championName}
                          </span>
                          <span className="text-[10px] text-[#A09B8C]">
                            {backup.games}G · {backup.winrate}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
