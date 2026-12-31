import {
  DEFAULT_SPEC_LEVELS,
  DEFAULT_STATION_FEE_PER_100,
  DEFAULT_TARGET_PROFIT_PERCENT,
  ENCHANTMENTS,
  MASTERY_LEVEL_CAP,
  RESOURCES,
  SPEC_LEVEL_CAP,
  SPEC_TIERS,
  TIERS,
  type Enchantment,
  type ResourceKey,
  type SpecLevels,
  type SpecTier,
  type Tier,
} from '../data/recipes';
import type { RefiningSettings, TierInput, TierInputs } from './calculations';

/** Chiave permanente: contiene solo masteryLevel e specLevels. */
export const MASTERIES_STORAGE_KEY = 'albion_refiner_masteries_v1';
/** Chiave di sessione: contiene prezzi, quantità gatherate e impostazioni. */
export const SESSION_STORAGE_KEY = 'albion_refiner_session_v1';
/** @deprecated Chiave legacy — migrata automaticamente al primo avvio. */
const LEGACY_STORAGE_KEY = 'albion-refining-calculator:v1';

/** Vista di analisi selezionata dall'utente. */
export type AnalysisTab = 'inventory' | 'market';

export interface AppSettings extends RefiningSettings {
  resource: ResourceKey;
  /** Vista attiva: inventario (raccolta) oppure market flipping (acquisto completo). */
  activeTab: AnalysisTab;
}

export type ResourceDataMap = Record<ResourceKey, Record<Enchantment, TierInputs>>;

export interface AppState {
  settings: AppSettings;
  data: ResourceDataMap;
}

export const DEFAULT_SETTINGS: AppSettings = {
  resource: 'hides',
  enchantment: 0,
  useCityBonus: true,
  useFocus: false,
  isPremium: true,
  dailyBonusPct: 0,
  stationFeePer100: DEFAULT_STATION_FEE_PER_100,
  masteryLevel: 0,
  specLevels: { ...DEFAULT_SPEC_LEVELS },
  // Le commissioni Setup Fee sono attive di default nella modalità mercato.
  buyOrderFee: true,
  sellOrderFee: true,
  targetProfitPercent: DEFAULT_TARGET_PROFIT_PERCENT,
  activeTab: 'inventory',
};

function createEmptyTierInputs(): TierInputs {
  return TIERS.reduce((inputs, tier) => {
    inputs[tier] = { rawPrice: 0, refinedPrice: 0, rawQuantity: 0 };
    return inputs;
  }, {} as TierInputs);
}

function createEmptyResourceData(): ResourceDataMap {
  return RESOURCES.reduce((data, resource) => {
    data[resource.key] = ENCHANTMENTS.reduce((byEnchantment, enchantment) => {
      byEnchantment[enchantment] = createEmptyTierInputs();
      return byEnchantment;
    }, {} as Record<Enchantment, TierInputs>);
    return data;
  }, {} as ResourceDataMap);
}

export function createInitialState(): AppState {
  return {
    settings: {
      ...DEFAULT_SETTINGS,
      specLevels: { ...DEFAULT_SETTINGS.specLevels },
    },
    data: createEmptyResourceData(),
  };
}

/** Restituisce i dati della tabella per la combinazione risorsa + incantamento attiva. */
export function getTierInputs(
  state: AppState,
  resource: ResourceKey,
  enchantment: Enchantment,
): TierInputs {
  return state.data[resource][enchantment];
}

/* -------------------------------------------------------------------------- */
/*                         Lettura e sanitizzazione                           */
/* -------------------------------------------------------------------------- */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isResourceKey(value: unknown): value is ResourceKey {
  return typeof value === 'string' && RESOURCES.some((resource) => resource.key === value);
}

function isEnchantment(value: unknown): value is Enchantment {
  return typeof value === 'number' && ENCHANTMENTS.includes(value as Enchantment);
}

function isAnalysisTab(value: unknown): value is AnalysisTab {
  return value === 'inventory' || value === 'market';
}

function readNonNegative(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, value);
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function readLevel(value: unknown, cap: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.min(cap, Math.max(0, Math.floor(value)));
}

function sanitizeSpecLevels(value: unknown): SpecLevels {
  const raw = isRecord(value) ? value : {};
  return SPEC_TIERS.reduce((levels, tier) => {
    levels[tier] = readLevel(raw[String(tier)], SPEC_LEVEL_CAP);
    return levels;
  }, {} as Record<SpecTier, number>);
}

function sanitizeSettings(value: unknown): AppSettings {
  const raw = isRecord(value) ? value : {};
  return {
    resource: isResourceKey(raw.resource) ? raw.resource : DEFAULT_SETTINGS.resource,
    enchantment: isEnchantment(raw.enchantment)
      ? raw.enchantment
      : DEFAULT_SETTINGS.enchantment,
    useCityBonus: readBoolean(raw.useCityBonus, DEFAULT_SETTINGS.useCityBonus),
    useFocus: readBoolean(raw.useFocus, DEFAULT_SETTINGS.useFocus),
    isPremium: readBoolean(raw.isPremium, DEFAULT_SETTINGS.isPremium),
    dailyBonusPct: readNonNegative(raw.dailyBonusPct, DEFAULT_SETTINGS.dailyBonusPct),
    stationFeePer100: readNonNegative(
      raw.stationFeePer100,
      DEFAULT_SETTINGS.stationFeePer100,
    ),
    // I campi mancanti negli stati salvati più vecchi tornano al livello 0.
    masteryLevel: readLevel(raw.masteryLevel, MASTERY_LEVEL_CAP),
    specLevels: sanitizeSpecLevels(raw.specLevels),
    // Nuove impostazioni di mercato: default sicuri per i salvataggi precedenti.
    buyOrderFee: readBoolean(raw.buyOrderFee, DEFAULT_SETTINGS.buyOrderFee),
    sellOrderFee: readBoolean(raw.sellOrderFee, DEFAULT_SETTINGS.sellOrderFee),
    targetProfitPercent: readNonNegative(
      raw.targetProfitPercent,
      DEFAULT_SETTINGS.targetProfitPercent,
    ),
    activeTab: isAnalysisTab(raw.activeTab) ? raw.activeTab : DEFAULT_SETTINGS.activeTab,
  };
}

function sanitizeTierInput(value: unknown): TierInput {
  const raw = isRecord(value) ? value : {};
  return {
    rawPrice: readNonNegative(raw.rawPrice, 0),
    refinedPrice: readNonNegative(raw.refinedPrice, 0),
    rawQuantity: Math.floor(readNonNegative(raw.rawQuantity, 0)),
  };
}

/* -------------------------------------------------------------------------- */
/*                                 Storage                                    */
/* -------------------------------------------------------------------------- */

/** Struttura salvata nella chiave permanente delle masterie. */
interface MasteriesSnapshot {
  masteryLevel: number;
  specLevels: SpecLevels;
}

/** Struttura salvata nella chiave di sessione (prezzi, quantità, impostazioni). */
interface SessionSnapshot {
  settings: Omit<AppSettings, 'masteryLevel' | 'specLevels'>;
  data: unknown;
}

function parseTierData(parsed: Record<string, unknown>): ResourceDataMap {
  const data = createEmptyResourceData();
  if (!isRecord(parsed.data)) return data;

  for (const resource of RESOURCES) {
    const rawResource = parsed.data[resource.key];
    if (!isRecord(rawResource)) continue;

    for (const enchantment of ENCHANTMENTS) {
      const rawTiers = rawResource[String(enchantment)];
      if (!isRecord(rawTiers)) continue;

      for (const tier of TIERS) {
        const rawTier = rawTiers[String(tier)];
        if (rawTier !== undefined) {
          data[resource.key][enchantment][tier as Tier] = sanitizeTierInput(rawTier);
        }
      }
    }
  }

  return data;
}

/** Legge le masterie dalla chiave permanente. Ritorna i default se assente o corrotta. */
function loadMasteries(): MasteriesSnapshot {
  try {
    const raw = window.localStorage.getItem(MASTERIES_STORAGE_KEY);
    if (!raw) return { masteryLevel: 0, specLevels: { ...DEFAULT_SPEC_LEVELS } };
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return { masteryLevel: 0, specLevels: { ...DEFAULT_SPEC_LEVELS } };
    return {
      masteryLevel: readLevel(parsed.masteryLevel, MASTERY_LEVEL_CAP),
      specLevels: sanitizeSpecLevels(parsed.specLevels),
    };
  } catch {
    return { masteryLevel: 0, specLevels: { ...DEFAULT_SPEC_LEVELS } };
  }
}

export function loadState(): AppState {
  const initial = createInitialState();
  if (typeof window === 'undefined') return initial;

  try {
    // Migrazione dalla chiave legacy (primo avvio dopo aggiornamento).
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      const parsed: unknown = JSON.parse(legacy);
      if (isRecord(parsed)) {
        // Salva masterie nella chiave permanente se non ancora presenti.
        if (!window.localStorage.getItem(MASTERIES_STORAGE_KEY)) {
          const legacySettings = isRecord(parsed.settings) ? parsed.settings : {};
          const snap: MasteriesSnapshot = {
            masteryLevel: readLevel(legacySettings.masteryLevel, MASTERY_LEVEL_CAP),
            specLevels: sanitizeSpecLevels(legacySettings.specLevels),
          };
          window.localStorage.setItem(MASTERIES_STORAGE_KEY, JSON.stringify(snap));
        }
        // Rimuove la chiave legacy.
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    }

    const masteries = loadMasteries();

    const sessionRaw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!sessionRaw) {
      return {
        ...initial,
        settings: { ...initial.settings, ...masteries },
      };
    }

    const parsed: unknown = JSON.parse(sessionRaw);
    if (!isRecord(parsed)) {
      return {
        ...initial,
        settings: { ...initial.settings, ...masteries },
      };
    }

    const sessionSettings = sanitizeSettings({
      ...(isRecord(parsed.settings) ? parsed.settings : {}),
      ...masteries,
    });

    return {
      settings: sessionSettings,
      data: parseTierData(parsed),
    };
  } catch {
    return initial;
  }
}

export function saveState(state: AppState): void {
  if (typeof window === 'undefined') return;

  try {
    // Salva masterie nella chiave permanente.
    const masteries: MasteriesSnapshot = {
      masteryLevel: state.settings.masteryLevel,
      specLevels: state.settings.specLevels,
    };
    window.localStorage.setItem(MASTERIES_STORAGE_KEY, JSON.stringify(masteries));

    // Salva il resto (prezzi, quantità, impostazioni) nella chiave di sessione.
    const { masteryLevel: _m, specLevels: _s, ...sessionSettings } = state.settings;
    const session: SessionSnapshot = {
      settings: sessionSettings,
      data: state.data,
    };
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignora errori di quota o localStorage disabilitato (es. navigazione privata).
  }
}

/** Azzera solo prezzi, quantità e impostazioni di sessione. Le masterie rimangono intatte. */
export function clearSessionState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Nulla da fare: lo stato React viene comunque reimpostato.
  }
}

/** Azzera anche le masterie (chiave permanente). */
export function clearMasteriesState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(MASTERIES_STORAGE_KEY);
  } catch {
    // Nulla da fare.
  }
}
