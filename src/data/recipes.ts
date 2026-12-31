import {
  Flower2,
  Mountain,
  PawPrint,
  Pickaxe,
  TreePine,
  type LucideIcon,
} from 'lucide-react';

/* -------------------------------------------------------------------------- */
/*                                    Tier                                    */
/* -------------------------------------------------------------------------- */

export const TIERS = [2, 3, 4, 5, 6, 7, 8] as const;
export type Tier = (typeof TIERS)[number];

export const ENCHANTMENTS = [0, 1, 2, 3, 4] as const;
export type Enchantment = (typeof ENCHANTMENTS)[number];

/* -------------------------------------------------------------------------- */
/*                                  Ricette                                   */
/* -------------------------------------------------------------------------- */

export interface Recipe {
  tier: Tier;
  /** Unità di grezzo consumate per craft (prima dei resi RRR). */
  rawPerUnit: number;
  /** Unità di raffinato del tier inferiore consumate per craft (prima dei resi RRR). */
  lowerRefinedPerUnit: number;
  lowerTier: Tier | null;
  /** ItemValue base dell'oggetto raffinato (senza incantamento). */
  baseItemValue: number;
}

/**
 * Ricette di raffinazione di Albion Online.
 * T2: 1 grezzo + 0 raffinato inferiore
 * T3: 2 grezzi + 1 raffinato T2
 * T4: 2 grezzi + 1 raffinato T3
 * T5: 3 grezzi + 1 raffinato T4
 * T6: 4 grezzi + 1 raffinato T5
 * T7: 5 grezzi + 1 raffinato T6
 * T8: 5 grezzi + 1 raffinato T7
 */
export const RECIPES: Record<Tier, Recipe> = {
  2: { tier: 2, rawPerUnit: 1, lowerRefinedPerUnit: 0, lowerTier: null, baseItemValue: 2 },
  3: { tier: 3, rawPerUnit: 2, lowerRefinedPerUnit: 1, lowerTier: 2, baseItemValue: 6 },
  4: { tier: 4, rawPerUnit: 2, lowerRefinedPerUnit: 1, lowerTier: 3, baseItemValue: 14 },
  5: { tier: 5, rawPerUnit: 3, lowerRefinedPerUnit: 1, lowerTier: 4, baseItemValue: 30 },
  6: { tier: 6, rawPerUnit: 4, lowerRefinedPerUnit: 1, lowerTier: 5, baseItemValue: 62 },
  7: { tier: 7, rawPerUnit: 5, lowerRefinedPerUnit: 1, lowerTier: 6, baseItemValue: 126 },
  8: { tier: 8, rawPerUnit: 5, lowerRefinedPerUnit: 1, lowerTier: 7, baseItemValue: 254 },
};

/* -------------------------------------------------------------------------- */
/*                                  Risorse                                   */
/* -------------------------------------------------------------------------- */

export type ResourceKey = 'hides' | 'ore' | 'wood' | 'fiber' | 'stone';

/**
 * Rotta logistica consigliata per questa risorsa.
 */
export interface TradeRoute {
  /** Città/bioma dove comprare la materia prima. */
  buyRaw: string;
  /** Breve nota sul bioma di provenienza. */
  buyBiome: string;
  /** Città di raffinazione con il bonus specializzato. */
  refineCity: string;
  /** Descrizione del bonus (es. "+40% Bonus"). */
  refineBonus: string;
  /** Città consigliate per la vendita. */
  sellCities: string;
}

/**
 * Nome del nodo base sulla Destiny Board per questa risorsa.
 * Corrisponde al nodo "Adept <professione>" dal quale si parte.
 */
export interface DestinyBoardNodes {
  /** Nodo base (livello 0–100): +30 FCE per livello a tutti i tier. */
  baseNodeName: string;
  /** Nomi dei 5 nodi Specializzazione T4–T8 (livello 0–100 ciascuno). */
  specNodeNames: Record<SpecTier, string>;
}

export interface ResourceDefinition {
  key: ResourceKey;
  /** Nome della famiglia di risorse (es. "Pelli"). */
  label: string;
  /** Nome della materia prima raccolta (es. "Pelle grezza"). */
  rawName: string;
  /** Nome del materiale raffinato (es. "Cuoio"). */
  refinedName: string;
  /** Città specializzata nel bonus di raffinazione di questa risorsa. */
  city: string;
  /** Colore d'accento usato dall'interfaccia. */
  color: string;
  icon: LucideIcon;
  /** Nomi esatti dei nodi Destiny Board per questa risorsa. */
  destinyBoard: DestinyBoardNodes;
  /** Rotta logistica consigliata (buy → refine → sell). */
  tradeRoute: TradeRoute;
}

export const RESOURCES: ResourceDefinition[] = [
  {
    key: 'hides',
    label: 'Pelli',
    rawName: 'Pelle grezza',
    refinedName: 'Cuoio',
    city: 'Martlock',
    color: '#fbbf24',
    icon: PawPrint,
    destinyBoard: {
      baseNodeName: 'Adept Tanner (Base)',
      specNodeNames: {
        4: 'T4 Adept Spec',
        5: 'T5 Expert Spec',
        6: 'T6 Master Spec',
        7: 'T7 Grandmaster Spec',
        8: 'T8 Elder Spec',
      },
    },
    tradeRoute: {
      buyRaw: 'Bridgewatch',
      buyBiome: 'Steppe',
      refineCity: 'Martlock',
      refineBonus: '+40% Bonus',
      sellCities: 'Thetford / Caerleon',
    },
  },
  {
    key: 'ore',
    label: 'Minerali',
    rawName: 'Minerale',
    refinedName: 'Lingotto',
    city: 'Thetford',
    color: '#38bdf8',
    icon: Pickaxe,
    destinyBoard: {
      baseNodeName: 'Adept Smelter (Base)',
      specNodeNames: {
        4: 'T4 Adept Spec',
        5: 'T5 Expert Spec',
        6: 'T6 Master Spec',
        7: 'T7 Grandmaster Spec',
        8: 'T8 Elder Spec',
      },
    },
    tradeRoute: {
      buyRaw: 'Fort Sterling',
      buyBiome: 'Mountains',
      refineCity: 'Thetford',
      refineBonus: '+40% Bonus',
      sellCities: 'Fort Sterling / Bridgewatch',
    },
  },
  {
    key: 'wood',
    label: 'Legno',
    rawName: 'Tronco',
    refinedName: 'Asse',
    city: 'Fort Sterling',
    color: '#4ade80',
    icon: TreePine,
    destinyBoard: {
      baseNodeName: 'Adept Wood Planer (Base)',
      specNodeNames: {
        4: 'T4 Adept Spec',
        5: 'T5 Expert Spec',
        6: 'T6 Master Spec',
        7: 'T7 Grandmaster Spec',
        8: 'T8 Elder Spec',
      },
    },
    tradeRoute: {
      buyRaw: 'Lymhurst',
      buyBiome: 'Forest',
      refineCity: 'Fort Sterling',
      refineBonus: '+40% Bonus',
      sellCities: 'Bridgewatch / Thetford',
    },
  },
  {
    key: 'fiber',
    label: 'Fibra',
    rawName: 'Fibra',
    refinedName: 'Stoffa',
    city: 'Lymhurst',
    color: '#c084fc',
    icon: Flower2,
    destinyBoard: {
      baseNodeName: 'Adept Weaver (Base)',
      specNodeNames: {
        4: 'T4 Adept Spec',
        5: 'T5 Expert Spec',
        6: 'T6 Master Spec',
        7: 'T7 Grandmaster Spec',
        8: 'T8 Elder Spec',
      },
    },
    tradeRoute: {
      buyRaw: 'Thetford',
      buyBiome: 'Swamp',
      refineCity: 'Lymhurst',
      refineBonus: '+40% Bonus',
      sellCities: 'Lymhurst / Caerleon',
    },
  },
  {
    key: 'stone',
    label: 'Pietra',
    rawName: 'Pietra grezza',
    refinedName: 'Blocco',
    city: 'Bridgewatch',
    color: '#d6d3d1',
    icon: Mountain,
    destinyBoard: {
      baseNodeName: 'Adept Stonemason (Base)',
      specNodeNames: {
        4: 'T4 Adept Spec',
        5: 'T5 Expert Spec',
        6: 'T6 Master Spec',
        7: 'T7 Grandmaster Spec',
        8: 'T8 Elder Spec',
      },
    },
    tradeRoute: {
      buyRaw: 'Martlock / Fort Sterling',
      buyBiome: '',
      refineCity: 'Bridgewatch',
      refineBonus: '+40% Bonus',
      sellCities: 'Lymhurst / Thetford',
    },
  },
];

export const RESOURCE_BY_KEY: Record<ResourceKey, ResourceDefinition> = RESOURCES.reduce(
  (map, resource) => {
    map[resource.key] = resource;
    return map;
  },
  {} as Record<ResourceKey, ResourceDefinition>,
);

/* -------------------------------------------------------------------------- */
/*                            Costanti di gioco                               */
/* -------------------------------------------------------------------------- */

/** Bonus base nelle città non specializzate (18%). */
export const BASE_CITY_BONUS = 0.18;

/** Bonus nella città specializzata nella risorsa selezionata (58%). */
export const SPECIALIZED_CITY_BONUS = 0.58;

/** Bonus di produzione extra concesso dall'uso del Focus (59%). */
export const FOCUS_BONUS = 0.59;

/** Fattore Nutrition per ogni punto di ItemValue. */
export const NUTRITION_FACTOR = 0.1125;

/** Tasse di mercato: 4% con Premium, 8% senza Premium. */
export const MARKET_TAX = {
  premium: 0.04,
  standard: 0.08,
} as const;

/**
 * Commissione fissa (Setup Fee) applicata da Albion Online quando si piazza
 * un Buy Order o un Sell Order: 2,5% del valore dell'ordine.
 */
export const ORDER_SETUP_FEE_RATE = 0.025;

/** Tassa stazione predefinita per 100 Nutrition (argento). */
export const DEFAULT_STATION_FEE_PER_100 = 800;

/** Valori suggeriti per il bonus giornaliero, espressi in punti percentuali. */
export const DAILY_BONUS_PRESETS = [10, 20] as const;

/** Numero massimo di decimali accettati dagli input di prezzo. */
export const PRICE_DECIMALS = 2;

/** Margine di profitto target predefinito per il calcolo del Buy Order. */
export const DEFAULT_TARGET_PROFIT_PERCENT = 10;

/* -------------------------------------------------------------------------- */
/*                           Focus e progressione                             */
/* -------------------------------------------------------------------------- */

/** Costo Focus base per unità raffinata a incantamento .0 (T2 senza costo Focus). */
export const BASE_FOCUS_COST: Record<Tier, number> = {
  2: 0,
  3: 32,
  4: 54,
  5: 94,
  6: 164,
  7: 287,
  8: 503,
};

/** Tier che dispongono di una Specializzazione individuale. */
export const SPEC_TIERS = [4, 5, 6, 7, 8] as const;
export type SpecTier = (typeof SPEC_TIERS)[number];

export type SpecLevels = Record<SpecTier, number>;

export const DEFAULT_SPEC_LEVELS: SpecLevels = {
  4: 0,
  5: 0,
  6: 0,
  7: 0,
  8: 0,
};

export const MASTERY_LEVEL_CAP = 100;
export const SPEC_LEVEL_CAP = 100;

/** Focus Cost Efficiency concesso da ogni livello di Maestria di raffinazione. */
export const MASTERY_FCE_PER_LEVEL = 30;

/** Focus Cost Efficiency concesso da ogni livello di Specializzazione al proprio tier. */
export const SPEC_SELF_FCE_PER_LEVEL = 250;

/** Focus Cost Efficiency concesso da ogni livello di Specializzazione agli altri tier T4–T8. */
export const SPEC_RECIPROCAL_FCE_PER_LEVEL = 30;

/** Divisore usato dalla formula di Focus Cost Efficiency: 0.5 ^ (FCE / 10000). */
export const FOCUS_EFFICIENCY_DIVISOR = 10_000;

/** Focus massimo accumulabile in Albion Online. */
export const FOCUS_CAP = 30_000;
