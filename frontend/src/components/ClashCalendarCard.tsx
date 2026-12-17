import { Calendar, Clock } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { ClashTournamentInfo } from '../types';

interface ClashCalendarCardProps {
  tournaments: ClashTournamentInfo[];
  hasApiKey: boolean;
  loading?: boolean;
}

function formatTournamentName(tournament: ClashTournamentInfo): string {
  const primary = tournament.nameKey
    ? tournament.nameKey.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : `Clash #${tournament.id}`;
  const secondary = tournament.nameKeySecondary
    ? tournament.nameKeySecondary.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : '';
  return secondary ? `${primary} · ${secondary}` : primary;
}

function formatCountdown(diffMs: number): string {
  if (diffMs <= 60_000) return '<1m';
  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export const ClashCalendarCard: React.FC<ClashCalendarCardProps> = ({
  tournaments,
  hasApiKey,
  loading = false,
}) => {
  const { t, lang } = useI18n();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const updateNow = () => {
      if (!document.hidden) setNowMs(Date.now());
    };
    const timer = setInterval(updateNow, 30_000);
    document.addEventListener('visibilitychange', updateNow);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', updateNow);
    };
  }, []);

  const formatLocalDateTime = (ts: number): string => {
    return new Date(ts).toLocaleString(lang === 'de' ? 'de-DE' : 'en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <section className="hextech-panel rounded-xl p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-[#C8AA6E]" />
          <h2 className="text-sm font-bold tracking-wide text-[#F0E6D2]">
            {t('clashCalendarTitle')}
          </h2>
        </div>
      </div>

      {!hasApiKey ? (
        <p className="text-xs text-[#A09B8C]">{t('clashCalendarNoKey')}</p>
      ) : loading && tournaments.length === 0 ? (
        <div className="space-y-2">
          <div className="h-12 animate-pulse rounded-lg border border-[#1E3554] bg-[#091428]/70" />
          <div className="h-12 animate-pulse rounded-lg border border-[#1E3554] bg-[#091428]/70" />
        </div>
      ) : tournaments.length === 0 ? (
        <p className="text-xs text-[#A09B8C]">{t('clashCalendarEmpty')}</p>
      ) : (
        <div className="space-y-3">
          {tournaments.map((tournament) => {
            const upcomingSchedules = tournament.schedule.filter(
              (s) => s.startTime >= nowMs - 2 * 60 * 60 * 1000
            );
            const schedulesToRender =
              upcomingSchedules.length > 0 ? upcomingSchedules : tournament.schedule;

            return (
              <div
                key={tournament.id}
                className="rounded-lg border border-[#1E3554] bg-[#0A1428]/90 p-3"
              >
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#C8AA6E]">
                  {formatTournamentName(tournament)}
                </div>

                <div className="space-y-2">
                  {schedulesToRender.map((sched) => {
                    const isLockInOpen =
                      !sched.cancelled &&
                      nowMs >= sched.registrationTime &&
                      nowMs < sched.startTime;
                    const isUpcoming = !sched.cancelled && sched.startTime > nowMs;

                    return (
                      <div
                        key={sched.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#1E3554]/80 bg-[#091428] px-2.5 py-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#CDFAFA]">
                          <span>
                            <span className="mr-1.5 text-[#A09B8C]">
                              {t('clashLockInLabel')}:
                            </span>
                            <span className="font-medium">
                              {formatLocalDateTime(sched.registrationTime)}
                            </span>
                          </span>
                          <span>
                            <span className="mr-1.5 text-[#A09B8C]">
                              {t('clashStartLabel')}:
                            </span>
                            <span className="font-semibold text-[#F0E6D2]">
                              {formatLocalDateTime(sched.startTime)}
                            </span>
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {sched.cancelled ? (
                            <span className="rounded border border-red-500/40 bg-red-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-red-300">
                              {t('clashCancelled')}
                            </span>
                          ) : isLockInOpen ? (
                            <span className="inline-flex items-center gap-1 rounded border border-[#0AC8B9]/50 bg-[#0AC8B9]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#0AC8B9]">
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#0AC8B9]" />
                              {t('clashLockInOpen')}
                            </span>
                          ) : isUpcoming ? (
                            <span className="inline-flex items-center gap-1 rounded border border-[#C8AA6E]/40 bg-[#C8AA6E]/10 px-2 py-0.5 text-[10px] font-semibold text-[#C8AA6E]">
                              <Clock className="h-3 w-3" />
                              {t('clashStartsIn')} {formatCountdown(sched.startTime - nowMs)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
