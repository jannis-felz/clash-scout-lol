import { AlertCircle, ExternalLink, Gamepad2, RefreshCw, Search, ShieldAlert, Swords } from 'lucide-react';
import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchBracket,
  fetchChampSelect,
  fetchClashTournaments,
  fetchDDragonChampions,
  fetchHealth,
  fetchLiveBracketGames,
  fetchSettings,
  scoutTeamApi,
} from './api';
import { BracketView } from './components/BracketView';
import { ClashCalendarCard } from './components/ClashCalendarCard';
import { AppMode, Header } from './components/Header';
import { TeamDashboard } from './components/TeamDashboard';
import { useI18n } from './i18n';

const ManualLookupPanel = lazy(() =>
  import('./components/ManualLookupPanel').then((m) => ({ default: m.ManualLookupPanel }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const AboutModal = lazy(() =>
  import('./components/AboutModal').then((m) => ({ default: m.AboutModal }))
);
import {
  ApiKeyHealthStatus,
  AppSettings,
  BracketState,
  BracketTeam,
  ChampionMeta,
  ChampSelectState,
  ClashTournamentInfo,
  LcuStatus,
  LiveBracketGame,
  TeamScoutingResult,
} from './types';

export function App() {
  const { t } = useI18n();

  const [mode, setMode] = useState<AppMode>('live');
  const [lcuStatus, setLcuStatus] = useState<LcuStatus>({
    connected: false,
    inClash: false,
    lastSeenAt: 0,
  });
  const [settings, setSettings] = useState<AppSettings>({
    defaultRegion: 'euw1',
    cacheTtlMinutes: 15,
    hasApiKey: false,
    apiKeyMasked: '',
    apiKeySource: 'none',
    hasDiscordWebhook: false,
    discordWebhookMasked: '',
  });
  const [apiKeyStatus, setApiKeyStatus] = useState<ApiKeyHealthStatus>('ok');
  const [champSelect, setChampSelect] = useState<ChampSelectState | null>(null);
  const [tournaments, setTournaments] = useState<ClashTournamentInfo[]>([]);
  const [loadingTournaments, setLoadingTournaments] = useState(false);
  const [liveGames, setLiveGames] = useState<LiveBracketGame[]>([]);
  const [ddragonVersion, setDdragonVersion] = useState('15.1.1');
  const [appVersion, setAppVersion] = useState('1.1.0');
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    const w = window as unknown as { clashScoutDesktop?: { isDesktop?: boolean } };
    return Boolean(w.clashScoutDesktop?.isDesktop);
  });
  const [allChampions, setAllChampions] = useState<ChampionMeta[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [showAbout, setShowAbout] = useState(false);

  const [bracket, setBracket] = useState<BracketState | null>(null);
  const [selectedTeam, setSelectedTeam] = useState<BracketTeam | null>(null);
  const [scoutingByTeam, setScoutingByTeam] = useState<Record<string, TeamScoutingResult>>({});
  const scoutingByTeamRef = useRef(scoutingByTeam);
  scoutingByTeamRef.current = scoutingByTeam;
  const [loadingTeamId, setLoadingTeamId] = useState<string | null>(null);
  const [scoutError, setScoutError] = useState<string | null>(null);
  const [regeneratingTest, setRegeneratingTest] = useState(false);

  const loadTeamScouting = useCallback(
    async (team: BracketTeam, activeBracket: BracketState, forceRefresh = false) => {
      if (!forceRefresh && scoutingByTeamRef.current[team.teamId]) {
        return;
      }
      setLoadingTeamId(team.teamId);
      setScoutError(null);
      try {
        const res = await scoutTeamApi(team, activeBracket.region, forceRefresh);
        setScoutingByTeam((prev) => ({ ...prev, [team.teamId]: res }));
      } catch (err) {
        setScoutError(err instanceof Error ? err.message : 'Failed to scout team');
      } finally {
        setLoadingTeamId(null);
      }
    },
    []
  );

  const applyBracket = useCallback(
    (nextBracket: BracketState | null) => {
      setBracket(nextBracket);
      if (!nextBracket || nextBracket.teams.length === 0) {
        setSelectedTeam(null);
        return;
      }
      const preferred =
        nextBracket.teams.find((tm) => tm.teamId === nextBracket.nextOpponentTeamId) ||
        nextBracket.teams.find((tm) => tm.isNextOpponent) ||
        nextBracket.teams[0];
      setSelectedTeam(preferred);
      void loadTeamScouting(preferred, nextBracket, false);
    },
    [loadTeamScouting]
  );

  // Initial bootstrap: health, settings, ddragon champions
  useEffect(() => {
    void fetchHealth()
      .then((h) => {
        setDdragonVersion(h.ddragonVersion);
        if (h.appVersion) setAppVersion(h.appVersion);
        setLcuStatus(h.lcu);
        setIsDesktop(Boolean(h.isDesktop));
        if (h.apiKeyStatus) setApiKeyStatus(h.apiKeyStatus);
      })
      .catch(() => {});

    void fetchChampSelect()
      .then(setChampSelect)
      .catch(() => {});

    void fetchSettings()
      .then(setSettings)
      .catch(() => {});

    void fetchDDragonChampions()
      .then((d) => {
        setDdragonVersion(d.version);
        setAllChampions(d.champions);
      })
      .catch(() => {});
  }, []);

  // Load bracket when mode switches to live or demo
  useEffect(() => {
    if (mode === 'manual') return;
    let active = true;
    fetchBracket(mode)
      .then((res) => {
        if (!active) return;
        applyBracket(res.bracket);
      })
      .catch(() => {
        if (active) applyBracket(null);
      });
    return () => {
      active = false;
    };
  }, [mode, applyBracket]);

  // Load upcoming Clash tournaments for empty Live Clash state
  useEffect(() => {
    if (mode !== 'live' || bracket) return;
    let active = true;
    setLoadingTournaments(true);
    fetchClashTournaments(settings.defaultRegion)
      .then((res) => {
        if (active) setTournaments(res.tournaments || []);
      })
      .catch(() => {
        if (active) setTournaments([]);
      })
      .finally(() => {
        if (active) setLoadingTournaments(false);
      });
    return () => {
      active = false;
    };
  }, [mode, bracket, settings.defaultRegion, settings.hasApiKey]);

  // Poll spectator live games for other bracket matches every 45s (visibility-aware)
  useEffect(() => {
    if (mode !== 'live' || !bracket || !settings.hasApiKey) {
      setLiveGames([]);
      return;
    }
    let active = true;
    const loadLive = () => {
      if (document.hidden) return;
      fetchLiveBracketGames()
        .then((res) => {
          if (active) setLiveGames(res.liveGames || []);
        })
        .catch(() => {});
    };
    const onVisibilityChange = () => {
      if (!document.hidden) loadLive();
    };
    loadLive();
    const timer = window.setInterval(loadLive, 45_000);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [mode, bracket, settings.hasApiKey]);

  // Real-time SSE updates from LCU connector
  useEffect(() => {
    const es = new EventSource('/api/events');
    es.addEventListener('lcu_status', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as LcuStatus;
        setLcuStatus(data);
      } catch {
        // ignore parse errors
      }
    });
    es.addEventListener('api_key_status', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as { status: ApiKeyHealthStatus };
        if (data?.status) setApiKeyStatus(data.status);
      } catch {
        // ignore parse errors
      }
    });
    es.addEventListener('champ_select_updated', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as ChampSelectState;
        setChampSelect(data);
      } catch {
        // ignore parse errors
      }
    });
    es.addEventListener('bracket_updated', (ev) => {
      try {
        const nextBracket = JSON.parse((ev as MessageEvent).data) as BracketState;
        if (mode === 'live') {
          applyBracket(nextBracket);
        }
      } catch {
        // ignore parse errors
      }
    });
    return () => es.close();
  }, [mode, applyBracket]);

  const handleSelectTeam = (team: BracketTeam) => {
    setSelectedTeam(team);
    if (bracket) {
      void loadTeamScouting(team, bracket, false);
    }
  };

  const handleRegenerateTest = async () => {
    setRegeneratingTest(true);
    try {
      const res = await fetchBracket('demo', true);
      setScoutingByTeam((prev) => {
        const copy = { ...prev };
        delete copy['test-team-1'];
        delete copy['test-team-2'];
        return copy;
      });
      applyBracket(res.bracket);
    } finally {
      setRegeneratingTest(false);
    }
  };

  return (
    <div className="min-h-screen pb-10">
      <Header
        mode={mode}
        onModeChange={setMode}
        lcuStatus={lcuStatus}
        isDesktop={isDesktop}
        onOpenSettings={() => setShowSettings(true)}
        onOpenAbout={() => setShowAbout(true)}
      />

      <main className="mx-auto max-w-[1600px] space-y-5 px-4 pt-5">
        {/* Expired / Invalid Riot API Key Warning */}
        {settings.hasApiKey && apiKeyStatus === 'expired' && mode !== 'demo' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E84057]/60 bg-[#E84057]/15 px-4 py-2.5 text-xs text-[#F0E6D2]">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#E84057]" />
              <span>{t('apiKeyExpiredWarning')}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="https://developer.riotgames.com/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-[#E84057]/60 bg-[#091428] px-3 py-1 text-xs font-bold text-[#F0E6D2] hover:bg-[#E84057]/25"
              >
                {t('openRiotPortal')}
                <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="rounded-md bg-[#E84057] px-3 py-1 text-xs font-bold text-white hover:bg-[#F0E6D2] hover:text-[#091428]"
              >
                {t('enterNewKey')}
              </button>
            </div>
          </div>
        )}

        {/* Missing API Key Warning (shown for live/manual modes) */}
        {!settings.hasApiKey && mode !== 'demo' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F39C12]/50 bg-[#F39C12]/10 px-4 py-2.5 text-xs text-[#F0E6D2]">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#F39C12]" />
              <span>{t('noApiKeyWarning')}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="rounded-md bg-[#F39C12] px-3 py-1 text-xs font-bold text-[#091428] hover:bg-[#F0E6D2]"
            >
              {t('openSettings')}
            </button>
          </div>
        )}

        {mode === 'manual' ? (
          <Suspense fallback={null}>
            <ManualLookupPanel
              defaultRegion={settings.defaultRegion}
              ddragonVersion={ddragonVersion}
              allChampions={allChampions}
            />
          </Suspense>
        ) : bracket ? (
          <>
            {mode === 'demo' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-4 py-2 text-xs">
                <div className="flex items-center gap-2 text-[#CDFAFA]">
                  <Gamepad2 className="h-4 w-4 text-[#0AC8B9]" />
                  <span>
                    {bracket.testSource === 'lcu_matches'
                      ? t('testSourceLcu')
                      : bracket.testSource === 'live_ladder'
                      ? t('testSourceLadder')
                      : t('testSourceOffline')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleRegenerateTest}
                  disabled={regeneratingTest}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#0AC8B9]/60 bg-[#091428] px-3 py-1 text-xs font-semibold text-[#0AC8B9] hover:bg-[#0AC8B9]/20 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${regeneratingTest ? 'animate-spin' : ''}`} />
                  {t('regenerateTestPlayers')}
                </button>
              </div>
            )}
            <BracketView
              bracket={bracket}
              selectedTeamId={selectedTeam?.teamId || null}
              onSelectTeam={handleSelectTeam}
              liveGames={liveGames}
              ddragonVersion={ddragonVersion}
            />
            {selectedTeam && (
              <TeamDashboard
                team={selectedTeam}
                scouting={scoutingByTeam[selectedTeam.teamId] || null}
                loading={loadingTeamId === selectedTeam.teamId}
                error={scoutError}
                region={bracket.region || settings.defaultRegion}
                ddragonVersion={ddragonVersion}
                allChampions={allChampions}
                champSelect={champSelect}
                hasDiscordWebhook={settings.hasDiscordWebhook}
                onRefresh={() => loadTeamScouting(selectedTeam, bracket, true)}
              />
            )}
          </>
        ) : (
          /* Empty Live Clash State */
          <div className="hextech-panel mx-auto mt-10 max-w-2xl rounded-2xl p-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C8AA6E]/40 bg-[#C8AA6E]/10 text-[#C8AA6E]">
              <Swords className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-extrabold text-[#F0E6D2]">
              {t('noLiveBracketTitle')}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A09B8C]">
              {t('noLiveBracketDesc')}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setMode('demo')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0AC8B9] px-4 py-2 text-xs font-extrabold text-[#091428] hover:bg-[#F0E6D2]"
              >
                <Gamepad2 className="h-4 w-4" />
                {t('tryDemoBtn')}
              </button>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#C8AA6E] bg-[#C8AA6E]/15 px-4 py-2 text-xs font-bold text-[#C8AA6E] hover:bg-[#C8AA6E]/25"
              >
                <Search className="h-4 w-4" />
                {t('goManualBtn')}
              </button>
            </div>

            <div className="mt-6 text-left">
              <ClashCalendarCard
                tournaments={tournaments}
                hasApiKey={settings.hasApiKey}
                loading={loadingTournaments}
              />
            </div>
          </div>
        )}
      </main>

      {showSettings && (
        <Suspense fallback={null}>
          <SettingsModal
            settings={settings}
            isDesktop={isDesktop}
            onClose={() => setShowSettings(false)}
            onSaved={(next) => {
              setSettings(next);
              if (next.hasApiKey) setApiKeyStatus('ok');
            }}
          />
        </Suspense>
      )}

      {showAbout && (
        <Suspense fallback={null}>
          <AboutModal
            appVersion={appVersion}
            ddragonVersion={ddragonVersion}
            isDesktop={isDesktop}
            onClose={() => setShowAbout(false)}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
