import fs from 'fs';
import path from 'path';

export interface ChampionMeta {
  id: number;
  key: string; // e.g. "MonkeyKing", "Aatrox"
  name: string; // e.g. "Wukong", "Aatrox"
}

export interface SpellMeta {
  id: number;
  name: string;
  image: string; // e.g. "SummonerFlash.png"
}

export interface RuneMeta {
  id: number;
  name: string;
  icon: string; // e.g. "perk-images/Styles/Precision/Conqueror/Conqueror.png"
}

const FALLBACK_VERSION = '15.1.1';
const CACHE_MS = 12 * 60 * 60 * 1000;

const FALLBACK_SPELLS: Record<number, SpellMeta> = {
  1: { id: 1, name: 'Cleanse', image: 'SummonerBoost.png' },
  3: { id: 3, name: 'Exhaust', image: 'SummonerExhaust.png' },
  4: { id: 4, name: 'Flash', image: 'SummonerFlash.png' },
  6: { id: 6, name: 'Ghost', image: 'SummonerHaste.png' },
  7: { id: 7, name: 'Heal', image: 'SummonerHeal.png' },
  11: { id: 11, name: 'Smite', image: 'SummonerSmite.png' },
  12: { id: 12, name: 'Teleport', image: 'SummonerTeleport.png' },
  14: { id: 14, name: 'Ignite', image: 'SummonerDot.png' },
  21: { id: 21, name: 'Barrier', image: 'SummonerBarrier.png' },
  32: { id: 32, name: 'Mark', image: 'SummonerSnowball.png' },
};

const FALLBACK_RUNES: Record<number, RuneMeta> = {
  8000: { id: 8000, name: 'Precision', icon: 'perk-images/Styles/7201_Precision.png' },
  8100: { id: 8100, name: 'Domination', icon: 'perk-images/Styles/7200_Domination.png' },
  8200: { id: 8200, name: 'Sorcery', icon: 'perk-images/Styles/7202_Sorcery.png' },
  8300: { id: 8300, name: 'Inspiration', icon: 'perk-images/Styles/7203_Whimsy.png' },
  8400: { id: 8400, name: 'Resolve', icon: 'perk-images/Styles/7204_Resolve.png' },
  8005: { id: 8005, name: 'Press the Attack', icon: 'perk-images/Styles/Precision/PressTheAttack/PressTheAttack.png' },
  8008: { id: 8008, name: 'Lethal Tempo', icon: 'perk-images/Styles/Precision/LethalTempo/LethalTempoTemp.png' },
  8010: { id: 8010, name: 'Conqueror', icon: 'perk-images/Styles/Precision/Conqueror/Conqueror.png' },
  8021: { id: 8021, name: 'Fleet Footwork', icon: 'perk-images/Styles/Precision/FleetFootwork/FleetFootwork.png' },
  8112: { id: 8112, name: 'Electrocute', icon: 'perk-images/Styles/Domination/Electrocute/Electrocute.png' },
  8214: { id: 8214, name: 'Summon Aery', icon: 'perk-images/Styles/Sorcery/SummonAery/SummonAery.png' },
  8229: { id: 8229, name: 'Arcane Comet', icon: 'perk-images/Styles/Sorcery/ArcaneComet/ArcaneComet.png' },
  8230: { id: 8230, name: 'Phase Rush', icon: 'perk-images/Styles/Sorcery/PhaseRush/PhaseRush.png' },
  8351: { id: 8351, name: 'Glacial Augment', icon: 'perk-images/Styles/Inspiration/GlacialAugment/GlacialAugment.png' },
  8437: { id: 8437, name: 'Grasp of the Undying', icon: 'perk-images/Styles/Resolve/GraspOfTheUndying/GraspOfTheUndying.png' },
  8439: { id: 8439, name: 'Aftershock', icon: 'perk-images/Styles/Resolve/VeteranAftershock/VeteranAftershock.png' },
};

let cachedVersion = FALLBACK_VERSION;
let lastLoadedAt = 0;
let byId = new Map<number, ChampionMeta>();
let byNameLower = new Map<string, ChampionMeta>();
let allChampions: ChampionMeta[] = [];
let spellsById = new Map<number, SpellMeta>();
let runesById = new Map<number, RuneMeta>();
let cacheFilePath = '';
let inFlightLoad: Promise<void> | null = null;

interface PersistedDDragonCache {
  version: string;
  savedAt: number;
  champions: ChampionMeta[];
  spells: SpellMeta[];
  runes: RuneMeta[];
}

function applyChampionList(list: ChampionMeta[]): void {
  const nextById = new Map<number, ChampionMeta>();
  const nextByName = new Map<string, ChampionMeta>();
  for (const meta of list) {
    nextById.set(meta.id, meta);
    nextByName.set(meta.name.toLowerCase(), meta);
    nextByName.set(meta.key.toLowerCase(), meta);
  }
  byId = nextById;
  byNameLower = nextByName;
  allChampions = list;
}

export function initDDragonCache(dataDir?: string): void {
  if (!dataDir) return;
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    cacheFilePath = path.join(dataDir, 'ddragon-cache.json');
    if (!fs.existsSync(cacheFilePath)) return;

    const raw = fs.readFileSync(cacheFilePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedDDragonCache>;
    if (
      !parsed ||
      typeof parsed.version !== 'string' ||
      typeof parsed.savedAt !== 'number' ||
      Date.now() - parsed.savedAt >= CACHE_MS ||
      !Array.isArray(parsed.champions) ||
      parsed.champions.length === 0
    ) {
      return;
    }

    cachedVersion = parsed.version;
    applyChampionList(parsed.champions);
    if (Array.isArray(parsed.spells)) {
      const nextSpells = new Map<number, SpellMeta>();
      for (const s of parsed.spells) nextSpells.set(s.id, s);
      spellsById = nextSpells;
    }
    if (Array.isArray(parsed.runes)) {
      const nextRunes = new Map<number, RuneMeta>();
      for (const r of parsed.runes) nextRunes.set(r.id, r);
      runesById = nextRunes;
    }
    lastLoadedAt = parsed.savedAt;
  } catch {
    // Ignore corrupt DDragon cache and fall back to network fetch
  }
}

export async function ensureDDragonLoaded(): Promise<void> {
  if (allChampions.length > 0 && Date.now() - lastLoadedAt < CACHE_MS) {
    return;
  }
  if (inFlightLoad) {
    return inFlightLoad;
  }
  inFlightLoad = loadDDragonFromNetwork().finally(() => {
    inFlightLoad = null;
  });
  return inFlightLoad;
}

async function loadDDragonFromNetwork(): Promise<void> {
  try {
    const verResp = await fetch('https://ddragon.leagueoflegends.com/api/versions.json', {
      signal: AbortSignal.timeout(6000),
    });
    if (verResp.ok) {
      const versions = (await verResp.json()) as string[];
      if (Array.isArray(versions) && versions.length > 0) {
        cachedVersion = versions[0];
      }
    }

    const [champResp, spellResp, runeResp] = await Promise.all([
      fetch(`https://ddragon.leagueoflegends.com/cdn/${cachedVersion}/data/en_US/champion.json`, {
        signal: AbortSignal.timeout(8000),
      }),
      fetch(`https://ddragon.leagueoflegends.com/cdn/${cachedVersion}/data/en_US/summoner.json`, {
        signal: AbortSignal.timeout(8000),
      }).catch(() => null),
      fetch(`https://ddragon.leagueoflegends.com/cdn/${cachedVersion}/data/en_US/runesReforged.json`, {
        signal: AbortSignal.timeout(8000),
      }).catch(() => null),
    ]);

    if (champResp.ok) {
      const json = (await champResp.json()) as {
        data: Record<string, { key: string; id: string; name: string }>;
      };
      const list: ChampionMeta[] = [];

      for (const entry of Object.values(json.data || {})) {
        const numId = parseInt(entry.key, 10);
        if (Number.isNaN(numId)) continue;
        const meta: ChampionMeta = {
          id: numId,
          key: entry.id,
          name: entry.name,
        };
        list.push(meta);
      }

      list.sort((a, b) => a.name.localeCompare(b.name));
      applyChampionList(list);
    }

    if (spellResp && spellResp.ok) {
      const spellJson = (await spellResp.json()) as {
        data: Record<string, { key: string; name: string; image: { full: string } }>;
      };
      const nextSpells = new Map<number, SpellMeta>();
      for (const s of Object.values(spellJson.data || {})) {
        const numId = parseInt(s.key, 10);
        if (Number.isNaN(numId)) continue;
        nextSpells.set(numId, {
          id: numId,
          name: s.name,
          image: s.image?.full || 'SummonerFlash.png',
        });
      }
      spellsById = nextSpells;
    }

    if (runeResp && runeResp.ok) {
      const styles = (await runeResp.json()) as Array<{
        id: number;
        name: string;
        icon: string;
        slots: Array<{ runes: Array<{ id: number; name: string; icon: string }> }>;
      }>;
      const nextRunes = new Map<number, RuneMeta>();
      for (const style of styles || []) {
        nextRunes.set(style.id, { id: style.id, name: style.name, icon: style.icon });
        for (const slot of style.slots || []) {
          for (const r of slot.runes || []) {
            nextRunes.set(r.id, { id: r.id, name: r.name, icon: r.icon });
          }
        }
      }
      runesById = nextRunes;
    }

    lastLoadedAt = Date.now();
    if (cacheFilePath && allChampions.length > 0) {
      const payload: PersistedDDragonCache = {
        version: cachedVersion,
        savedAt: lastLoadedAt,
        champions: allChampions,
        spells: Array.from(spellsById.values()),
        runes: Array.from(runesById.values()),
      };
      void fs.promises
        .writeFile(cacheFilePath, JSON.stringify(payload), 'utf-8')
        .catch(() => {});
    }
  } catch {
    // Keep existing or fallback gracefully when offline
  }
}

export function getDDragonVersion(): string {
  return cachedVersion;
}

export function getChampionById(id: number): ChampionMeta {
  const found = byId.get(id);
  if (found) return found;
  return {
    id,
    key: 'Aatrox',
    name: `Champion #${id}`,
  };
}

export function getChampionByName(nameOrKey: string): ChampionMeta | undefined {
  return byNameLower.get(nameOrKey.trim().toLowerCase());
}

export function getAllChampions(): ChampionMeta[] {
  return allChampions;
}

export function getSpellById(id: number): SpellMeta {
  return (
    spellsById.get(id) ||
    FALLBACK_SPELLS[id] || {
      id,
      name: 'Summoner Spell',
      image: 'SummonerFlash.png',
    }
  );
}

export function getRuneById(id: number): RuneMeta {
  return (
    runesById.get(id) ||
    FALLBACK_RUNES[id] || {
      id,
      name: 'Rune',
      icon: 'perk-images/Styles/7201_Precision.png',
    }
  );
}
