import {
  BASE_CITY_BONUS,
  BASE_FOCUS_COST,
  FOCUS_BONUS,
  FOCUS_CAP,
  FOCUS_EFFICIENCY_DIVISOR,
  MARKET_TAX,
  MASTERY_FCE_PER_LEVEL,
  MASTERY_LEVEL_CAP,
  NUTRITION_FACTOR,
  ORDER_SETUP_FEE_RATE,
  RECIPES,
  SPEC_LEVEL_CAP,
  SPEC_RECIPROCAL_FCE_PER_LEVEL,
  SPEC_SELF_FCE_PER_LEVEL,
  SPEC_TIERS,
  SPECIALIZED_CITY_BONUS,
  TIERS,
  type Enchantment,
  type SpecLevels,
  type Tier,
} from '../data/recipes';

/* -------------------------------------------------------------------------- */
/*                                    Tipi                                    */
/* -------------------------------------------------------------------------- */

export interface RefiningSettings {
  enchantment: Enchantment;
  /** true = città specializzata (bonus 58%), false = bonus base (18%). */
  useCityBonus: boolean;
  useFocus: boolean;
  isPremium: boolean;
  /** Bonus giornaliero in punti percentuali (es. 10 = +0,10 al bonus di produzione). */
  dailyBonusPct: number;
  /** Tassa stazione per 100 Nutrition, in argento. */
  stationFeePer100: number;
  /** Livello di Maestria di raffinazione (0–100), concede +30 FCE per livello. */
  masteryLevel: number;
  /** Livelli di Specializzazione individuali per T4–T8 (0–100 ciascuno). */
  specLevels: SpecLevels;
  /** true = acquisto materiali tramite Buy Order (+2,5% Setup Fee). */
  buyOrderFee: boolean;
  /** true = vendita tramite Sell Order (+2,5% Setup Fee sulla tassa di vendita). */
  sellOrderFee: boolean;
  /** Margine di profitto target in punti percentuali per il Buy Order ottimale. */
  targetProfitPercent: number;
}

export interface TierInput {
  rawPrice: number;
  refinedPrice: number;
  rawQuantity: number;
}

export type TierInputs = Record<Tier, TierInput>;

export interface BonusBreakdown {
  cityBonus: number;
  focusBonus: number;
  dailyBonus: number;
  totalProductionBonus: number;
  /** Resource Return Rate: 1 - 1 / (1 + ProductionBonus). */
  rrr: number;
  /** Moltiplicatore di resa = 1 / (1 - RRR) = 1 + ProductionBonus. */
  yieldMultiplier: number;
  /** Tassa di mercato base (4% con Premium, 8% senza Premium). */
  marketTaxRate: number;
  /** Setup Fee del Sell Order (2,5% se attivo, altrimenti 0). */
  sellOrderFeeRate: number;
  /** Tassa di vendita totale applicata agli incassi: base + Setup Fee Sell Order. */
  totalSellTaxRate: number;
  /** Moltiplicatore di acquisto: 1,025 con Buy Order attivo, altrimenti 1. */
  buyOrderMultiplier: number;
}

export type MissingPrice = 'rawPrice' | 'refinedPrice' | 'lowerRefinedPrice';

export type TierStatus =
  | 'idle'
  | 'insufficient'
  | 'missing-price'
  | 'profitable'
  | 'unprofitable'
  | 'break-even';

export interface TierCalculation {
  tier: Tier;
  enchantment: Enchantment;
  rawPerUnit: number;
  lowerRefinedPerUnit: number;
  lowerTier: Tier | null;

  rawPrice: number;
  refinedPrice: number;
  lowerRefinedPrice: number;
  rawQuantity: number;

  itemValue: number;

  /** Craft base ottenibili dai grezzi raccolti: ⌊quantità / grezzi per craft⌋. */
  baseUnits: number;
  /** Unità stimate dopo RRR: ⌊baseUnits × (1 + ProductionBonus)⌋. */
  unitsProduced: number;
  /** Grezzi effettivamente impegnati nei craft base. */
  rawUsed: number;
  /** Grezzi rimasti, che restano nell'inventario del giocatore. */
  rawLeftover: number;

  /** Raffinato del tier inferiore da comprare (fabbisogno netto, dopo i resi). */
  lowerRefinedToBuy: number;
  lowerRefinedCost: number;

  stationFeePerUnit: number;
  stationFeeTotal: number;
  /** Costo di produzione fuori tasca: raffinato inferiore + tassa stazione. */
  totalCraftCost: number;

  grossRefinedRevenue: number;
  refinedRevenueNet: number;

  /** Costo opportunità netto dei grezzi effettivamente usati (vendendoli direttamente). */
  rawOpportunityCost: number;
  /** Valore netto di tutti i grezzi raccolti in questo tier, inclusi i rimanenti. */
  rawInventoryValueNet: number;
  /** Valore netto dei grezzi rimasti dopo la raffinazione. */
  leftoverRawValueNet: number;

  /** Ricavo netto raffinati - costo craft - costo opportunità vendita diretta. */
  extraProfit: number;
  /** Percentuale di profitto extra rispetto al valore netto di vendita del grezzo. */
  extraProfitPct: number | null;

  /* ------------------------------ Campi Focus ------------------------------ */

  /** Costo Focus base per unità raffinata, con moltiplicatore incantamento. */
  baseFocusCost: number;
  /** Focus Cost Efficiency (FCE) di questo tier da Maestria e Specializzazioni. */
  focusCostEfficiency: number;
  /** Moltiplicatore applicato al costo Focus base: 0.5 ^ (FCE / 10000). */
  focusCostMultiplier: number;
  /** Costo Focus effettivo per unità prodotta dopo l'FCE. */
  actualFocusCost: number;
  /** Numero totale di operazioni di craft (un'unità raffinata per craft). */
  totalCrafts: number;
  /** Focus totale richiesto per questa riga quando Usa Focus è attivo. */
  totalFocusNeeded: number;
  /** Profitto extra per punto Focus speso (null quando non applicabile). */
  silverPerFocus: number | null;

  status: TierStatus;
  missingPrices: MissingPrice[];
}

export interface PortfolioSummary {
  evaluated: TierCalculation[];
  evaluatedCount: number;
  profitableCount: number;
  /** Tier conveniente con la percentuale di profitto extra più alta. */
  bestOpportunity: TierCalculation | null;
  totalExtraProfit: number;
}

export interface BatchSummary {
  /** Tier con grezzi raccolti maggiori di zero. */
  activeCount: number;
  /** Tier attivi con prezzi mancanti o grezzi insufficienti per un craft. */
  incompleteCount: number;
  /** Somma degli acquisti di raffinato inferiore e delle tasse stazione. */
  totalOutOfPocket: number;
  /** Valore netto di tutti i grezzi raccolti nei tier attivi dopo la tassa di mercato. */
  totalRawOpportunityCost: number;
  /** Ricavo netto dalla vendita di tutti i raffinati prodotti dopo la tassa di mercato. */
  totalNetRefinedRevenue: number;
  /** Profitto netto extra rispetto alla vendita dei grezzi. */
  totalNetProfit: number;
  /** Valore netto dei grezzi rimasti non venduti, accreditato nel confronto profitto. */
  totalLeftoverRawValueNet: number;
  /** Focus totale richiesto nei tier attivi quando Usa Focus è attivo. */
  totalFocusRequired: number;
  /** Profitto netto totale diviso per il Focus totale richiesto. */
  averageSilverPerFocus: number | null;
  /** true quando il lotto richiede più del limite di 30.000 Focus. */
  exceedsFocusCap: boolean;
  /** Focus totale diviso per il limite di 30.000 Focus. */
  focusCapUtilization: number | null;
}

/* ------------------------------ Market flipping --------------------------- */

export type MarketSignal =
  | 'idle'
  | 'missing-price'
  | 'optimal'
  | 'below-target'
  | 'unprofitable';

export interface MarketFlipCalculation {
  tier: Tier;
  enchantment: Enchantment;
  rawPerUnit: number;
  lowerRefinedPerUnit: number;
  lowerTier: Tier | null;

  rawPrice: number;
  refinedPrice: number;
  lowerRefinedPrice: number;
  itemValue: number;
  stationFeePerUnit: number;

  /** Costo materiali lordo per 1 craft: (grezzo × ratio + T-1 × ratio) × moltiplicatore Buy Order. */
  grossMaterialCost: number;
  /** Costo materiali netto dopo i resi RRR: lordo × (1 - RRR). */
  netMaterialCost: number;
  /** Costo totale di produzione di 1 unità: materiali netti + tassa stazione. */
  totalProductionCost: number;
  /** Ricavo netto di vendita di 1 unità dopo la tassa di vendita totale. */
  netSellingRevenue: number;
  /** Profitto unitario Full-Buy: ricavo netto - costo totale produzione. */
  unitProfit: number;
  /** Margine reale percentuale: profitto unitario / costo totale produzione × 100. */
  marginPct: number | null;

  /** Costo totale massimo sostenibile per il break-even (profitto 0%). */
  breakEvenTotalCost: number;
  /** Costo totale massimo sostenibile per raggiungere il margine target. */
  targetTotalCost: number;
  /** Prezzo massimo assoluto del grezzo per andare in pareggio. */
  maxRawBuyPrice: number;
  /** Prezzo massimo del grezzo per ottenere esattamente il margine target. */
  optimalBuyOrderPrice: number;
  /** true quando il prezzo limite calcolato è <= 0. */
  isMaxPriceUnprofitable: boolean;
  /** true quando il prezzo limite calcolato è <= 0. */
  isOptimalPriceUnprofitable: boolean;

  signal: MarketSignal;
  missingPrices: MissingPrice[];
}

const EPSILON = 1e-9;
const BREAK_EVEN_EPSILON = 0.01;
const EMPTY_TIER_INPUT: TierInput = { rawPrice: 0, refinedPrice: 0, rawQuantity: 0 };

/* -------------------------------------------------------------------------- */
/*                            Normalizzazione                                 */
/* -------------------------------------------------------------------------- */

function toNonNegative(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, value);
}

function clampLevel(value: number, cap: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(cap, Math.max(0, Math.floor(value)));
}

function normalizeEnchantment(value: number): Enchantment {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.min(4, Math.max(0, Math.trunc(value)));
  return clamped as Enchantment;
}

function isEvaluatedStatus(status: TierStatus): boolean {
  return (
    status === 'profitable' ||
    status === 'unprofitable' ||
    status === 'break-even'
  );
}

/* -------------------------------------------------------------------------- */
/*                        Bonus e Resource Return Rate                        */
/* -------------------------------------------------------------------------- */

/**
 * RRR = 1 - 1 / (1 + Total Production Bonus)
 *
 * Il bonus di produzione è la somma di:
 * - bonus città (18% base oppure 58% città specializzata)
 * - bonus Focus (59% quando attivo)
 * - bonus giornaliero (punti percentuali, es. 10% -> 0,10)
 */
export function calculateProductionBonus(settings: RefiningSettings): BonusBreakdown {
  const cityBonus = settings.useCityBonus ? SPECIALIZED_CITY_BONUS : BASE_CITY_BONUS;
  const focusBonus = settings.useFocus ? FOCUS_BONUS : 0;
  const dailyBonus = toNonNegative(settings.dailyBonusPct) / 100;

  const totalProductionBonus = cityBonus + focusBonus + dailyBonus;
  const rrr = calculateRRR(totalProductionBonus);

  const marketTaxRate = settings.isPremium ? MARKET_TAX.premium : MARKET_TAX.standard;
  const sellOrderFeeRate = settings.sellOrderFee ? ORDER_SETUP_FEE_RATE : 0;
  const totalSellTaxRate = marketTaxRate + sellOrderFeeRate;
  const buyOrderMultiplier = settings.buyOrderFee
    ? 1 + ORDER_SETUP_FEE_RATE
    : 1;

  return {
    cityBonus,
    focusBonus,
    dailyBonus,
    totalProductionBonus,
    rrr,
    yieldMultiplier: 1 + totalProductionBonus,
    marketTaxRate,
    sellOrderFeeRate,
    totalSellTaxRate,
    buyOrderMultiplier,
  };
}

/** Formula ufficiale: RRR = 1 - (1 / (1 + ProductionBonus)). */
export function calculateRRR(productionBonus: number): number {
  if (productionBonus <= 0) return 0;
  return 1 - 1 / (1 + productionBonus);
}

/* -------------------------------------------------------------------------- */
/*                    ItemValue e tassa stazione (Nutrition)                  */
/* -------------------------------------------------------------------------- */

/** ItemValue raffinato: base T2–T8 moltiplicato per 2^incantamento. */
export function calculateItemValue(tier: Tier, enchantment: Enchantment): number {
  const safeEnchantment = normalizeEnchantment(enchantment);
  return RECIPES[tier].baseItemValue * 2 ** safeEnchantment;
}

/**
 * Tassa Nutrition per unità prodotta:
 * (ItemValue × 0,1125) × (TassaStazionePer100 / 100).
 */
export function calculateStationFeePerUnit(
  tier: Tier,
  enchantment: Enchantment,
  stationFeePer100: number,
): number {
  const itemValue = calculateItemValue(tier, enchantment);
  return itemValue * NUTRITION_FACTOR * (toNonNegative(stationFeePer100) / 100);
}

/* -------------------------------------------------------------------------- */
/*                        Focus Cost Efficiency (FCE)                         */
/* -------------------------------------------------------------------------- */

/**
 * Focus Cost Efficiency per un tier.
 *
 * - La Maestria di raffinazione concede +30 FCE per livello a ogni tier.
 * - Ogni livello di Specializzazione T4–T8 concede +250 FCE al proprio tier e
 *   +30 FCE a ogni altro tier T4–T8.
 * - T3 non ha una specializzazione individuale e beneficia solo della Maestria.
 * - T2 non ha costo Focus, quindi l'FCE non è applicabile (0).
 */
export function calculateFocusCostEfficiency(
  tier: Tier,
  masteryLevel: number,
  specLevels: SpecLevels,
): number {
  if (tier === 2) return 0;

  const masteryFce =
    clampLevel(masteryLevel, MASTERY_LEVEL_CAP) * MASTERY_FCE_PER_LEVEL;
  if (tier === 3) return masteryFce;

  const ownSpec = clampLevel(specLevels?.[tier] ?? 0, SPEC_LEVEL_CAP);
  const otherSpecTotal = SPEC_TIERS.reduce((sum, specTier) => {
    if (specTier === tier) return sum;
    return sum + clampLevel(specLevels?.[specTier] ?? 0, SPEC_LEVEL_CAP);
  }, 0);

  return (
    masteryFce +
    ownSpec * SPEC_SELF_FCE_PER_LEVEL +
    otherSpecTotal * SPEC_RECIPROCAL_FCE_PER_LEVEL
  );
}

/** Moltiplicatore del costo Focus da FCE: 0.5 ^ (FCE / 10000). */
export function calculateFocusCostMultiplier(fce: number): number {
  if (!Number.isFinite(fce) || fce <= 0) return 1;
  return 0.5 ** (fce / FOCUS_EFFICIENCY_DIVISOR);
}

/** Costo Focus base per unità raffinata con l'incantamento selezionato. */
export function calculateBaseFocusCost(
  tier: Tier,
  enchantment: Enchantment,
): number {
  const safeEnchantment = normalizeEnchantment(enchantment);
  return BASE_FOCUS_COST[tier] * 2 ** safeEnchantment;
}

/** Costo Focus effettivo per unità: BaseFocusCost × 0.5 ^ (FCE / 10000). */
export function calculateActualFocusCost(
  tier: Tier,
  enchantment: Enchantment,
  masteryLevel: number,
  specLevels: SpecLevels,
): number {
  const baseFocusCost = calculateBaseFocusCost(tier, enchantment);
  if (baseFocusCost <= 0) return 0;
  const fce = calculateFocusCostEfficiency(tier, masteryLevel, specLevels);
  return baseFocusCost * calculateFocusCostMultiplier(fce);
}

/* -------------------------------------------------------------------------- */
/*                         Calcolo per singolo tier                           */
/* -------------------------------------------------------------------------- */

/**
 * Modello di calcolo (valori attesi, con resi reinvestiti):
 *
 * 1. Craft base = ⌊grezzi raccolti / grezzi per craft⌋.
 * 2. L'RRR restituisce una frazione dei materiali consumati. Reinvestendo i resi,
 *    la resa totale è 1 / (1 - RRR) = 1 + ProductionBonus, quindi:
 *      unità prodotte = ⌊craft base × (1 + ProductionBonus)⌋.
 * 3. Il fabbisogno netto di raffinato del tier inferiore è craft base × 1: i resi
 *    del tier inferiore finanziano i craft extra, quindi quantità e costo seguono
 *    la regola "grezzi raccolti / rapporto grezzi".
 * 4. Costi = raffinato del tier inferiore (comprensivo di eventuale Buy Order
 *    Setup Fee) + tassa stazione sulle unità prodotte.
 * 5. Il prezzo del grezzo non è un costo d'acquisto: è il costo opportunità di
 *    non venderlo direttamente (al netto della tassa di vendita totale). I grezzi
 *    inutilizzati restano in inventario e non vengono addebitati per riga.
 * 6. Focus: Focus totale necessario = craft totali × costo Focus effettivo, solo
 *    quando Usa Focus è attivo. Argento / Focus = profitto extra / Focus totale.
 */
export function calculateAllTiers(
  inputs: TierInputs,
  settings: RefiningSettings,
): TierCalculation[] {
  const bonus = calculateProductionBonus(settings);
  const enchantment = normalizeEnchantment(settings.enchantment);

  return TIERS.map((tier, index) => {
    const recipe = RECIPES[tier];
    const input = inputs[tier] ?? EMPTY_TIER_INPUT;
    const lowerTier = index > 0 ? TIERS[index - 1] : null;
    const lowerRefinedPrice =
      lowerTier !== null ? toNonNegative(inputs[lowerTier]?.refinedPrice ?? 0) : 0;

    const rawQuantity = Math.floor(toNonNegative(input.rawQuantity));
    const rawPrice = toNonNegative(input.rawPrice);
    const refinedPrice = toNonNegative(input.refinedPrice);

    // 1. Craft base ottenibili dai grezzi raccolti.
    const baseUnits = Math.floor(rawQuantity / recipe.rawPerUnit + EPSILON);
    const rawUsed = baseUnits * recipe.rawPerUnit;
    const rawLeftover = rawQuantity - rawUsed;

    // 2. Unità stimate dopo RRR (resa = 1 + bonus di produzione).
    const unitsProduced = Math.floor(baseUnits * bonus.yieldMultiplier + EPSILON);

    // 3. Raffinato del tier inferiore: fabbisogno netto.
    const lowerRefinedToBuy = baseUnits * recipe.lowerRefinedPerUnit;
    // L'eventuale Buy Order applica il moltiplicatore al costo dei materiali acquistati.
    const lowerRefinedCost =
      lowerRefinedToBuy * lowerRefinedPrice * bonus.buyOrderMultiplier;

    // Tassa stazione.
    const itemValue = calculateItemValue(tier, enchantment);
    const stationFeePerUnit = calculateStationFeePerUnit(
      tier,
      enchantment,
      settings.stationFeePer100,
    );
    const stationFeeTotal = unitsProduced * stationFeePerUnit;
    const totalCraftCost = lowerRefinedCost + stationFeeTotal;

    // Ricavo netto dalla vendita dei raffinati prodotti.
    const grossRefinedRevenue = unitsProduced * refinedPrice;
    const refinedRevenueNet = grossRefinedRevenue * (1 - bonus.totalSellTaxRate);

    // Costo opportunità: vendita diretta dei grezzi effettivamente usati.
    const rawOpportunityCost = rawUsed * rawPrice * (1 - bonus.totalSellTaxRate);
    // Valore netto di tutti i grezzi raccolti e dei rimanenti non venduti.
    const rawInventoryValueNet =
      rawQuantity * rawPrice * (1 - bonus.totalSellTaxRate);
    const leftoverRawValueNet =
      rawLeftover * rawPrice * (1 - bonus.totalSellTaxRate);

    // Profitto extra rispetto alla vendita diretta dei grezzi.
    const extraProfit = refinedRevenueNet - totalCraftCost - rawOpportunityCost;
    const extraProfitPct =
      rawOpportunityCost > EPSILON ? (extraProfit / rawOpportunityCost) * 100 : null;

    // Costo Focus e fabbisogno di Focus.
    const baseFocusCost = calculateBaseFocusCost(tier, enchantment);
    const focusCostEfficiency = calculateFocusCostEfficiency(
      tier,
      settings.masteryLevel,
      settings.specLevels,
    );
    const focusCostMultiplier = calculateFocusCostMultiplier(focusCostEfficiency);
    const actualFocusCost =
      baseFocusCost > 0 ? baseFocusCost * focusCostMultiplier : 0;
    const totalCrafts = unitsProduced;
    const totalFocusNeeded = settings.useFocus
      ? totalCrafts * actualFocusCost
      : 0;

    const missingPrices: MissingPrice[] = [];
    if (rawQuantity > 0) {
      if (rawPrice <= 0) missingPrices.push('rawPrice');
      if (refinedPrice <= 0) missingPrices.push('refinedPrice');
      if (recipe.lowerRefinedPerUnit > 0 && lowerRefinedPrice <= 0) {
        missingPrices.push('lowerRefinedPrice');
      }
    }

    let status: TierStatus;
    if (rawQuantity <= 0) {
      status = 'idle';
    } else if (baseUnits <= 0) {
      status = 'insufficient';
    } else if (missingPrices.length > 0) {
      status = 'missing-price';
    } else if (Math.abs(extraProfit) < BREAK_EVEN_EPSILON) {
      status = 'break-even';
    } else {
      status = extraProfit > 0 ? 'profitable' : 'unprofitable';
    }

    const silverPerFocus =
      settings.useFocus &&
      isEvaluatedStatus(status) &&
      actualFocusCost > EPSILON &&
      totalFocusNeeded > EPSILON
        ? extraProfit / totalFocusNeeded
        : null;

    return {
      tier,
      enchantment,
      rawPerUnit: recipe.rawPerUnit,
      lowerRefinedPerUnit: recipe.lowerRefinedPerUnit,
      lowerTier,
      rawPrice,
      refinedPrice,
      lowerRefinedPrice,
      rawQuantity,
      itemValue,
      baseUnits,
      unitsProduced,
      rawUsed,
      rawLeftover,
      lowerRefinedToBuy,
      lowerRefinedCost,
      stationFeePerUnit,
      stationFeeTotal,
      totalCraftCost,
      grossRefinedRevenue,
      refinedRevenueNet,
      rawOpportunityCost,
      rawInventoryValueNet,
      leftoverRawValueNet,
      extraProfit,
      extraProfitPct,
      baseFocusCost,
      focusCostEfficiency,
      focusCostMultiplier,
      actualFocusCost,
      totalCrafts,
      totalFocusNeeded,
      silverPerFocus,
      status,
      missingPrices,
    };
  });
}

/* -------------------------------------------------------------------------- */
/*                       Riepilogo rapido del portafoglio                     */
/* -------------------------------------------------------------------------- */

/** Aggrega i tier già valutati (con quantità e prezzi completi). */
export function calculatePortfolioSummary(
  calculations: TierCalculation[],
): PortfolioSummary {
  const evaluated = calculations.filter((entry) => isEvaluatedStatus(entry.status));

  const profitable = evaluated.filter((entry) => entry.status === 'profitable');

  const bestOpportunity = profitable.reduce<TierCalculation | null>((best, entry) => {
    if (!best) return entry;
    const entryPct = entry.extraProfitPct ?? Number.NEGATIVE_INFINITY;
    const bestPct = best.extraProfitPct ?? Number.NEGATIVE_INFINITY;
    if (entryPct > bestPct + EPSILON) return entry;
    if (Math.abs(entryPct - bestPct) <= EPSILON && entry.extraProfit > best.extraProfit) {
      return entry;
    }
    return best;
  }, null);

  const totalExtraProfit = evaluated.reduce((sum, entry) => sum + entry.extraProfit, 0);

  return {
    evaluated,
    evaluatedCount: evaluated.length,
    profitableCount: profitable.length,
    bestOpportunity,
    totalExtraProfit,
  };
}

/* -------------------------------------------------------------------------- */
/*                              Riepilogo lotto                               */
/* -------------------------------------------------------------------------- */

/**
 * Aggrega ogni tier attivo (grezzi raccolti > 0) per la risorsa e
 * l'incantamento selezionati.
 *
 * Il profitto netto totale è la somma del profitto extra di ogni riga. Quadra
 * anche con i totali del lotto perché i grezzi rimasti non venduti vengono
 * accreditati al loro valore netto di mercato:
 *   profitto netto = ricavo raffinati - spesa viva - costo opportunità grezzi + rimanenze.
 */
export function calculateBatchSummary(
  calculations: TierCalculation[],
  settings: RefiningSettings,
): BatchSummary {
  const active = calculations.filter((entry) => entry.rawQuantity > 0);

  const totalOutOfPocket = active.reduce((sum, entry) => sum + entry.totalCraftCost, 0);
  const totalRawOpportunityCost = active.reduce(
    (sum, entry) => sum + entry.rawInventoryValueNet,
    0,
  );
  const totalNetRefinedRevenue = active.reduce(
    (sum, entry) => sum + entry.refinedRevenueNet,
    0,
  );
  const totalNetProfit = active.reduce((sum, entry) => sum + entry.extraProfit, 0);
  const totalLeftoverRawValueNet = active.reduce(
    (sum, entry) => sum + entry.leftoverRawValueNet,
    0,
  );

  const totalFocusRequired = settings.useFocus
    ? active.reduce((sum, entry) => sum + entry.totalFocusNeeded, 0)
    : 0;

  const averageSilverPerFocus =
    settings.useFocus && totalFocusRequired > EPSILON
      ? totalNetProfit / totalFocusRequired
      : null;

  const exceedsFocusCap =
    settings.useFocus && totalFocusRequired > FOCUS_CAP + 1e-6;

  return {
    activeCount: active.length,
    incompleteCount: active.filter(
      (entry) => entry.status === 'missing-price' || entry.status === 'insufficient',
    ).length,
    totalOutOfPocket,
    totalRawOpportunityCost,
    totalNetRefinedRevenue,
    totalNetProfit,
    totalLeftoverRawValueNet,
    totalFocusRequired,
    averageSilverPerFocus,
    exceedsFocusCap,
    focusCapUtilization: settings.useFocus ? totalFocusRequired / FOCUS_CAP : null,
  };
}

/* -------------------------------------------------------------------------- */
/*                    Market flipping (acquisto completo)                     */
/* -------------------------------------------------------------------------- */

export interface MarketFlipInputs {
  inputs: TierInputs;
  settings: RefiningSettings;
}

/**
 * Calcola per ogni tier T2–T8 la redditività Full-Buy di 1 singola unità
 * raffinata acquistando tutti i materiali al mercato, più i due prezzi limite
 * del grezzo:
 *
 * - Max Raw Buy Price: prezzo massimo per il break-even (profitto 0%).
 * - Optimal Buy Order Price: prezzo massimo per ottenere il margine target.
 *
 * Formule:
 *   CostoMaterialiLordo  = (RawPrice × ratioRaw + T1Price × ratioT1) × BuyOrderMultiplier
 *   CostoMaterialiNetto  = CostoMaterialiLordo × (1 - RRR)
 *   CostoProduzioneUnit  = CostoMaterialiNetto + StationFeePerUnit
 *   RicavoVenditaNetto   = RefinedPrice × (1 - TotalSellTaxRate)
 *   ProfittoUnitario     = RicavoVenditaNetto - CostoProduzioneUnit
 *   Margine %            = ProfittoUnitario / CostoProduzioneUnit × 100
 *
 *   CostoTotaleBreakEven = RicavoVenditaNetto
 *   CostoTotaleTarget    = RicavoVenditaNetto / (1 + TargetProfitPercent / 100)
 *   BudgetMaterialiNetto = CostoTotale - StationFeePerUnit
 *   BudgetMaterialiLordo = BudgetMaterialiNetto / (1 - RRR)
 *   SpesaBaseMateriali   = BudgetMaterialiLordo / BuyOrderMultiplier
 *   PrezzoLimiteGrezzo   = (SpesaBaseMateriali - T1Price × ratioT1) / ratioRaw
 */
export function calculateMarketFlip(
  inputs: TierInputs,
  settings: RefiningSettings,
): MarketFlipCalculation[] {
  const bonus = calculateProductionBonus(settings);
  const enchantment = normalizeEnchantment(settings.enchantment);
  const targetProfitPct = toNonNegative(settings.targetProfitPercent);
  const netToGross = 1 - bonus.rrr;

  return TIERS.map((tier, index) => {
    const recipe = RECIPES[tier];
    const input = inputs[tier] ?? EMPTY_TIER_INPUT;
    const lowerTier = index > 0 ? TIERS[index - 1] : null;
    const lowerRefinedPrice =
      lowerTier !== null ? toNonNegative(inputs[lowerTier]?.refinedPrice ?? 0) : 0;

    const rawPrice = toNonNegative(input.rawPrice);
    const refinedPrice = toNonNegative(input.refinedPrice);
    const rawRequiredRatio = recipe.rawPerUnit;
    const lowerRefinedRatio = recipe.lowerRefinedPerUnit;

    const itemValue = calculateItemValue(tier, enchantment);
    const stationFeePerUnit = calculateStationFeePerUnit(
      tier,
      enchantment,
      settings.stationFeePer100,
    );

    // Costo materiali per 1 craft, comprensivo di eventuale Buy Order Setup Fee.
    const grossMaterialCost =
      (rawPrice * rawRequiredRatio + lowerRefinedPrice * lowerRefinedRatio) *
      bonus.buyOrderMultiplier;
    // Costo materiali netto dopo i resi RRR.
    const netMaterialCost = grossMaterialCost * (1 - bonus.rrr);
    const totalProductionCost = netMaterialCost + stationFeePerUnit;

    // Ricavo netto di vendita di 1 unità dopo la tassa di vendita totale.
    const netSellingRevenue = refinedPrice * (1 - bonus.totalSellTaxRate);
    const unitProfit = netSellingRevenue - totalProductionCost;
    const marginPct =
      totalProductionCost > EPSILON
        ? (unitProfit / totalProductionCost) * 100
        : null;

    // Costi totali massimi sostenibili per break-even e per il target.
    const breakEvenTotalCost = netSellingRevenue;
    const targetTotalCost =
      netSellingRevenue / (1 + targetProfitPct / 100);

    const computeRawPriceLimit = (totalCostBudget: number): number => {
      if (netToGross <= EPSILON) return 0;
      const maxNetMaterialBudget = totalCostBudget - stationFeePerUnit;
      const maxGrossMaterialBudget = maxNetMaterialBudget / netToGross;
      const maxBaseMaterialSpend =
        maxGrossMaterialBudget / bonus.buyOrderMultiplier;
      return (
        (maxBaseMaterialSpend - lowerRefinedPrice * lowerRefinedRatio) /
        rawRequiredRatio
      );
    };

    const maxRawBuyPrice = computeRawPriceLimit(breakEvenTotalCost);
    const optimalBuyOrderPrice = computeRawPriceLimit(targetTotalCost);

    const missingPrices: MissingPrice[] = [];
    if (rawPrice <= 0) missingPrices.push('rawPrice');
    if (refinedPrice <= 0) missingPrices.push('refinedPrice');
    if (lowerRefinedRatio > 0 && lowerRefinedPrice <= 0) {
      missingPrices.push('lowerRefinedPrice');
    }

    const anyPriceEntered =
      rawPrice > 0 ||
      refinedPrice > 0 ||
      (lowerRefinedRatio > 0 && lowerRefinedPrice > 0);

    let signal: MarketSignal;
    if (!anyPriceEntered) {
      signal = 'idle';
    } else if (missingPrices.length > 0) {
      signal = 'missing-price';
    } else if (maxRawBuyPrice <= EPSILON) {
      signal = 'unprofitable';
    } else if (
      optimalBuyOrderPrice > EPSILON &&
      rawPrice <= optimalBuyOrderPrice + EPSILON
    ) {
      signal = 'optimal';
    } else if (rawPrice <= maxRawBuyPrice + EPSILON) {
      signal = 'below-target';
    } else {
      signal = 'unprofitable';
    }

    return {
      tier,
      enchantment,
      rawPerUnit: recipe.rawPerUnit,
      lowerRefinedPerUnit: recipe.lowerRefinedPerUnit,
      lowerTier,
      rawPrice,
      refinedPrice,
      lowerRefinedPrice,
      itemValue,
      stationFeePerUnit,
      grossMaterialCost,
      netMaterialCost,
      totalProductionCost,
      netSellingRevenue,
      unitProfit,
      marginPct,
      breakEvenTotalCost,
      targetTotalCost,
      maxRawBuyPrice,
      optimalBuyOrderPrice,
      isMaxPriceUnprofitable: maxRawBuyPrice <= EPSILON,
      isOptimalPriceUnprofitable: optimalBuyOrderPrice <= EPSILON,
      signal,
      missingPrices,
    };
  });
}
