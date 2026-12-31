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

/** Struttura salvata nella chiave permanente delle masterie (per risorsa). */
interface MasteriesSnapshot {
  /** Mappa risorsa → { masteryLevel, specLevels }. */
  byResource: Partial<Record<ResourceKey, { masteryLevel: number; specLevels: SpecLevels }>>;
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

/** Default per una singola risorsa: masteria 0, tutte le spec a 0. */
function defaultResourceMasteries(): { masteryLevel: number; specLevels: SpecLevels } {
  return { masteryLevel: 0, specLevels: { ...DEFAULT_SPEC_LEVELS } };
}

/**
 * Legge le masterie dalla chiave permanente.
 * Ritorna una mappa per-risorsa con default sicuri per le chiavi mancanti.
 */
function loadMasteries(): MasteriesSnapshot {
  try {
    const raw = window.localStorage.getItem(MASTERIES_STORAGE_KEY);
    if (!raw) return { byResource: {} };
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return { byResource: {} };

    // Formato v2: { byResource: { hides: {...}, ... } }
    if (isRecord(parsed.byResource)) {
      const byResource: MasteriesSnapshot['byResource'] = {};
      for (const resource of RESOURCES) {
        const entry = parsed.byResource[resource.key];
        if (!isRecord(entry)) continue;
        byResource[resource.key] = {
          masteryLevel: readLevel(entry.masteryLevel, MASTERY_LEVEL_CAP),
          specLevels: sanitizeSpecLevels(entry.specLevels),
        };
      }
      return { byResource };
    }

    // Formato v1 legacy (masterie globali, non per-risorsa): migra tutti alla stessa risorsa.
    // Non c'è modo di sapere a quale risorsa appartenevano, le applichiamo a tutte come
    // punto di partenza conservativo.
    const globalMasteryLevel = readLevel(parsed.masteryLevel, MASTERY_LEVEL_CAP);
    const globalSpecLevels = sanitizeSpecLevels(parsed.specLevels);
    const byResource: MasteriesSnapshot['byResource'] = {};
    for (const resource of RESOURCES) {
      byResource[resource.key] = {
        masteryLevel: globalMasteryLevel,
        specLevels: { ...globalSpecLevels },
      };
    }
    return { byResource };
  } catch {
    return { byResource: {} };
  }
}

/** Masterie della risorsa attiva (con default sicuri se mancanti). */
function getMasteriesForResource(
  snapshot: MasteriesSnapshot,
  resourceKey: ResourceKey,
): { masteryLevel: number; specLevels: SpecLevels } {
  return snapshot.byResource[resourceKey] ?? defaultResourceMasteries();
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
          const globalMasteryLevel = readLevel(legacySettings.masteryLevel, MASTERY_LEVEL_CAP);
          const globalSpecLevels = sanitizeSpecLevels(legacySettings.specLevels);
          const byResource: MasteriesSnapshot['byResource'] = {};
          for (const resource of RESOURCES) {
            byResource[resource.key] = {
              masteryLevel: globalMasteryLevel,
              specLevels: { ...globalSpecLevels },
            };
          }
          window.localStorage.setItem(
            MASTERIES_STORAGE_KEY,
            JSON.stringify({ byResource }),
          );
        }
        // Rimuove la chiave legacy.
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    }

    const masteriesSnapshot = loadMasteries();

    const sessionRaw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!sessionRaw) {
      const activeResource = DEFAULT_SETTINGS.resource;
      const activeMasteries = getMasteriesForResource(masteriesSnapshot, activeResource);
      return {
        ...initial,
        settings: { ...initial.settings, ...activeMasteries },
      };
    }

    const parsed: unknown = JSON.parse(sessionRaw);
    if (!isRecord(parsed)) {
      const activeResource = DEFAULT_SETTINGS.resource;
      const activeMasteries = getMasteriesForResource(masteriesSnapshot, activeResource);
      return {
        ...initial,
        settings: { ...initial.settings, ...activeMasteries },
      };
    }

    // Determina la risorsa attiva dalla sessione, poi carica le sue masterie.
    const rawSessionSettings = isRecord(parsed.settings) ? parsed.settings : {};
    const activeResource = isResourceKey(rawSessionSettings.resource)
      ? rawSessionSettings.resource
      : DEFAULT_SETTINGS.resource;
    const activeMasteries = getMasteriesForResource(masteriesSnapshot, activeResource);

    const sessionSettings = sanitizeSettings({
      ...rawSessionSettings,
      ...activeMasteries,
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
    // Aggiorna le masterie della risorsa attiva nella chiave permanente per-risorsa.
    const existing = loadMasteries();
    existing.byResource[state.settings.resource] = {
      masteryLevel: state.settings.masteryLevel,
      specLevels: { ...state.settings.specLevels },
    };
    window.localStorage.setItem(MASTERIES_STORAGE_KEY, JSON.stringify(existing));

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

/**
 * Legge le masterie salvate per una specifica risorsa.
 * Usato da App per caricare i livelli quando l'utente cambia risorsa.
 */
export function loadMasteriesForResource(
  resourceKey: ResourceKey,
): { masteryLevel: number; specLevels: SpecLevels } {
  if (typeof window === 'undefined') return defaultResourceMasteries();
  const snapshot = loadMasteries();
  return getMasteriesForResource(snapshot, resourceKey);
}
