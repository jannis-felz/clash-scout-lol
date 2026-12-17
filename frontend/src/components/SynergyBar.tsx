import { Swords } from 'lucide-react';
import React from 'react';
import { useI18n } from '../i18n';
import { TeamSynergyPair } from '../types';

interface SynergyBarProps {
  synergyPairs: TeamSynergyPair[];
}

const SHORT_ROLE: Record<string, string> = {
  TOP: 'TOP',
  JUNGLE: 'JGL',
  MIDDLE: 'MID',
  BOTTOM: 'BOT',
  UTILITY: 'SUP',
};

export const SynergyBar: React.FC<SynergyBarProps> = ({ synergyPairs }) => {
  const { t } = useI18n();

  if (synergyPairs.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#C8AA6E]/30 bg-[#0A1428]/90 px-3.5 py-2.5">
      <div className="flex items-center gap-1.5 pr-1 text-xs font-bold uppercase tracking-wider text-[#C8AA6E]">
        <Swords className="h-3.5 w-3.5 text-[#0AC8B9]" />
        <span>{t('synergyTitle')}</span>
      </div>

      {synergyPairs.map((pair) => {
        const roleA = SHORT_ROLE[pair.roleA] ?? pair.roleA;
        const roleB = SHORT_ROLE[pair.roleB] ?? pair.roleB;

        return (
          <div
            key={`${pair.playerA}-${pair.playerB}`}
            className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#1E3554] bg-[#060E1E]/85 px-2.5 py-1 text-[11px]"
          >
            <span className="rounded bg-[#C8AA6E]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#C8AA6E]">
              {roleA} + {roleB}
            </span>
            <span className="font-medium text-[#F0E6D2]">
              {pair.playerA} &amp; {pair.playerB}
            </span>
            <span className="text-[#A09B8C]">
              · {pair.sharedGames} {t('synergySharedGames')}
            </span>
            <span
              className={`font-semibold ${
                pair.winrate >= 55
                  ? 'text-[#0AC8B9]'
                  : pair.winrate < 45
                    ? 'text-[#E84057]'
                    : 'text-[#F0E6D2]'
              }`}
            >
              {pair.winrate}% WR
            </span>
          </div>
        );
      })}
    </div>
  );
};
