import { describe, expect, it } from 'vitest';
import {
  BASE_FOCUS_COST,
  ENCHANTMENTS,
  FOCUS_CAP,
  ORDER_SETUP_FEE_RATE,
  RECIPES,
  RESOURCES,
  SPEC_TIERS,
  TIERS,
  type ResourceKey,
  type SpecLevels,
  type SpecTier,
  type Tier,
} from '../data/recipes';
import {
  calculateActualFocusCost,
  calculateAllTiers,
  calculateBaseFocusCost,
  calculateBatchSummary,
  calculateFocusCostEfficiency,
  calculateFocusCostMultiplier,
  calculateItemValue,
  calculateMarketFlip,
  calculatePortfolioSummary,
  calculateProductionBonus,
  calculateRRR,
  calculateStationFeePerUnit,
  type RefiningSettings,
  type TierInput,
  type TierInputs,
} from './calculations';

/* -------------------------------------------------------------------------- */
/*                                  Helper                                    */
/* -------------------------------------------------------------------------- */

function makeSpecs(overrides: Partial<Record<SpecTier, number>> = {}): SpecLevels {
  return { 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, ...overrides };
}

/**
 * Impostazioni di base per i test storici della modalità inventario:
 * le commissioni Buy/Sell Order sono disattivate per isolare le formule
 * della raffinazione da raccolta. I test dedicati le attivano esplicitamente.
 */
function makeSettings(overrides: Partial<RefiningSettings> = {}): RefiningSettings {
  return {
    enchantment: 0,
    useCityBonus: true,
    useFocus: false,
    isPremium: true,
    dailyBonusPct: 0,
    stationFeePer100: 800,
    masteryLevel: 0,
    specLevels: makeSpecs(),
    buyOrderFee: false,
    sellOrderFee: false,
    targetProfitPercent: 10,
    ...overrides,
  };
}

function makeInputs(
  overrides: Partial<Record<Tier, Partial<TierInput>>> = {},
): TierInputs {
  return TIERS.reduce((inputs, tier) => {
    inputs[tier] = {
      rawPrice: 0,
      refinedPrice: 0,
      rawQuantity: 0,
      ...overrides[tier],
    };
    return inputs;
  }, {} as TierInputs);
}

function getTier(
  inputs: TierInputs,
  settings: RefiningSettings,
  tier: Tier,
) {
  const found = calculateAllTiers(inputs, settings).find((entry) => entry.tier === tier);
  if (!found) throw new Error(`Tier ${tier} non trovato`);
  return found;
}

function getMarketTier(
  inputs: TierInputs,
  settings: RefiningSettings,
  tier: Tier,
) {
  const found = calculateMarketFlip(inputs, settings).find((entry) => entry.tier === tier);
  if (!found) throw new Error(`Tier ${tier} non trovato`);
  return found;
}

/* -------------------------------------------------------------------------- */
/*                        Dati statici di gioco                              */
/* -------------------------------------------------------------------------- */

describe('ricette e dati di gioco', () => {
  it('espone i tier da T2 a T8 e gli incantamenti da .0 a .4', () => {
    expect(TIERS).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(ENCHANTMENTS).toEqual([0, 1, 2, 3, 4]);
  });

  it('usa i rapporti grezzo/raffinato richiesti per ogni tier', () => {
    expect(RECIPES[2]).toMatchObject({
      rawPerUnit: 1,
      lowerRefinedPerUnit: 0,
      lowerTier: null,
      baseItemValue: 2,
    });
    expect(RECIPES[3]).toMatchObject({
      rawPerUnit: 2,
      lowerRefinedPerUnit: 1,
      lowerTier: 2,
      baseItemValue: 6,
    });
    expect(RECIPES[4]).toMatchObject({
      rawPerUnit: 2,
      lowerRefinedPerUnit: 1,
      lowerTier: 3,
      baseItemValue: 14,
    });
    expect(RECIPES[5]).toMatchObject({
      rawPerUnit: 3,
      lowerRefinedPerUnit: 1,
      lowerTier: 4,
      baseItemValue: 30,
    });
    expect(RECIPES[6]).toMatchObject({
      rawPerUnit: 4,
      lowerRefinedPerUnit: 1,
      lowerTier: 5,
      baseItemValue: 62,
    });
    expect(RECIPES[7]).toMatchObject({
      rawPerUnit: 5,
      lowerRefinedPerUnit: 1,
      lowerTier: 6,
      baseItemValue: 126,
    });
    expect(RECIPES[8]).toMatchObject({
      rawPerUnit: 5,
      lowerRefinedPerUnit: 1,
      lowerTier: 7,
      baseItemValue: 254,
    });
  });

  it('associa ogni risorsa alla città specializzata corretta con etichette italiane', () => {
    const rows = RESOURCES.map((resource) => [
      resource.key,
      resource.label,
      resource.rawName,
      resource.refinedName,
      resource.city,
    ]);

    expect(rows).toEqual([
      ['hides', 'Pelli', 'Pelle grezza', 'Cuoio', 'Martlock'],
      ['ore', 'Minerali', 'Minerale', 'Lingotto', 'Thetford'],
      ['wood', 'Legno', 'Tronco', 'Asse', 'Fort Sterling'],
      ['fiber', 'Fibra', 'Fibra', 'Stoffa', 'Lymhurst'],
      ['stone', 'Pietra', 'Pietra grezza', 'Blocco', 'Bridgewatch'],
    ]);

    const cities = Object.fromEntries(
      RESOURCES.map((resource) => [resource.key, resource.city]),
    ) as Record<ResourceKey, string>;
    expect(cities.hides).toBe('Martlock');
    expect(cities.stone).toBe('Bridgewatch');
  });

  it('espone i costi Focus base, i tier con spec e il limite Focus', () => {
    expect(BASE_FOCUS_COST).toEqual({
      2: 0,
      3: 32,
      4: 54,
      5: 94,
      6: 164,
      7: 287,
      8: 503,
    });
    expect(SPEC_TIERS).toEqual([4, 5, 6, 7, 8]);
    expect(FOCUS_CAP).toBe(30_000);
  });
});

/* -------------------------------------------------------------------------- */
/*                   Bonus di produzione e RRR                               */
/* -------------------------------------------------------------------------- */

describe('bonus di produzione e Resource Return Rate', () => {
  it('calcola l’RRR con la formula ufficiale 1 - 1 / (1 + bonus)', () => {
    expect(calculateRRR(0.18) * 100).toBeCloseTo(15.254237, 5);
    expect(calculateRRR(0.58) * 100).toBeCloseTo(36.708861, 5);
    expect(calculateRRR(1.17) * 100).toBeCloseTo(53.917051, 5);
    expect(calculateRRR(1.37) * 100).toBeCloseTo(57.805907, 5);
    expect(calculateRRR(0)).toBe(0);
    expect(calculateRRR(-1)).toBe(0);
  });

  it('senza bonus città: bonus base 18% e RRR 15,25%', () => {
    const bonus = calculateProductionBonus(
      makeSettings({ useCityBonus: false }),
    );

    expect(bonus.cityBonus).toBe(0.18);
    expect(bonus.focusBonus).toBe(0);
    expect(bonus.dailyBonus).toBe(0);
    expect(bonus.totalProductionBonus).toBe(0.18);
    expect(bonus.rrr * 100).toBeCloseTo(15.254237, 5);
    expect(bonus.yieldMultiplier).toBe(1.18);
  });

  it('città specializzata: bonus 58% e RRR 36,71%', () => {
    const bonus = calculateProductionBonus(makeSettings());

    expect(bonus.cityBonus).toBe(0.58);
    expect(bonus.totalProductionBonus).toBe(0.58);
    expect(bonus.rrr * 100).toBeCloseTo(36.708861, 5);
    expect(bonus.yieldMultiplier).toBe(1.58);
    expect(bonus.marketTaxRate).toBe(0.04);
  });

  it('il Focus aggiunge 59 punti percentuali (0,58 + 0,59 = 1,17 → 53,92%)', () => {
    const bonus = calculateProductionBonus(makeSettings({ useFocus: true }));

    expect(bonus.focusBonus).toBe(0.59);
    expect(bonus.totalProductionBonus).toBe(1.17);
    expect(bonus.rrr * 100).toBeCloseTo(53.917051, 5);
    expect(bonus.yieldMultiplier).toBe(2.17);
  });

  it('bonus giornaliero e Focus si sommano al bonus base in punti percentuali', () => {
    const bonus = calculateProductionBonus(
      makeSettings({
        useCityBonus: false,
        useFocus: true,
        dailyBonusPct: 10,
        isPremium: false,
      }),
    );

    expect(bonus.cityBonus).toBe(0.18);
    expect(bonus.focusBonus).toBe(0.59);
    expect(bonus.dailyBonus).toBe(0.1);
    expect(bonus.totalProductionBonus).toBe(0.87);
    expect(bonus.rrr * 100).toBeCloseTo(46.524064, 5);
    expect(bonus.marketTaxRate).toBe(0.08);
  });

  it('bonus giornaliero +20% con città e Focus: 1,37 → RRR 57,81%', () => {
    const bonus = calculateProductionBonus(
      makeSettings({ useFocus: true, dailyBonusPct: 20 }),
    );

    expect(bonus.totalProductionBonus).toBeCloseTo(1.37, 10);
    expect(bonus.rrr * 100).toBeCloseTo(57.805907, 5);
    expect(bonus.yieldMultiplier).toBeCloseTo(2.37, 10);
  });

  it('il moltiplicatore di resa è sempre il reciproco di 1 - RRR', () => {
    const bonus = calculateProductionBonus(
      makeSettings({ useFocus: true, dailyBonusPct: 20 }),
    );
    expect(bonus.yieldMultiplier).toBeCloseTo(1 / (1 - bonus.rrr), 12);
  });

  it('applica le commissioni Buy Order e Sell Order del 2,5%', () => {
    const conCommissioni = calculateProductionBonus(
      makeSettings({ buyOrderFee: true, sellOrderFee: true, isPremium: true }),
    );
    expect(ORDER_SETUP_FEE_RATE).toBe(0.025);
    expect(conCommissioni.buyOrderMultiplier).toBeCloseTo(1.025, 12);
    expect(conCommissioni.sellOrderFeeRate).toBe(0.025);
    expect(conCommissioni.marketTaxRate).toBe(0.04);
    expect(conCommissioni.totalSellTaxRate).toBeCloseTo(0.065, 12);

    const senzaPremium = calculateProductionBonus(
      makeSettings({ buyOrderFee: true, sellOrderFee: true, isPremium: false }),
    );
    expect(senzaPremium.marketTaxRate).toBe(0.08);
    expect(senzaPremium.totalSellTaxRate).toBeCloseTo(0.105, 12);
    expect(senzaPremium.buyOrderMultiplier).toBeCloseTo(1.025, 12);

    const disattivate = calculateProductionBonus(
      makeSettings({ buyOrderFee: false, sellOrderFee: false, isPremium: true }),
    );
    expect(disattivate.buyOrderMultiplier).toBe(1);
    expect(disattivate.sellOrderFeeRate).toBe(0);
    expect(disattivate.totalSellTaxRate).toBe(0.04);
  });
});

/* -------------------------------------------------------------------------- */
/*                     ItemValue e tassa stazione                            */
/* -------------------------------------------------------------------------- */

describe('ItemValue e tassa stazione', () => {
  it('usa gli ItemValue base T2–T8', () => {
    expect(TIERS.map((tier) => calculateItemValue(tier, 0))).toEqual([
      2, 6, 14, 30, 62, 126, 254,
    ]);
  });

  it('moltiplica l’ItemValue per 2^incantamento', () => {
    expect(calculateItemValue(5, 0)).toBe(30);
    expect(calculateItemValue(5, 1)).toBe(60);
    expect(calculateItemValue(5, 2)).toBe(120);
    expect(calculateItemValue(5, 3)).toBe(240);
    expect(calculateItemValue(5, 4)).toBe(480);
    expect(calculateItemValue(6, 4)).toBe(62 * 16);
  });

  it('calcola la tassa per unità: ItemValue × 0,1125 × (tassa / 100)', () => {
    // T5.0: 30 × 0,1125 × (800 / 100) = 27 argento
    expect(calculateStationFeePerUnit(5, 0, 800)).toBeCloseTo(27, 10);
    // T4.1: 14 × 2 × 0,1125 × 8 = 25,2 argento
    expect(calculateStationFeePerUnit(4, 1, 800)).toBeCloseTo(25.2, 10);
    // T8.4: 254 × 16 × 0,1125 × 8 = 3657,6 argento
    expect(calculateStationFeePerUnit(8, 4, 800)).toBeCloseTo(3657.6, 10);
    // T5.3 con tassa 1000: 240 × 0,1125 × 10 = 270 argento
    expect(calculateStationFeePerUnit(5, 3, 1000)).toBeCloseTo(270, 10);
    // Stazione gratuita
    expect(calculateStationFeePerUnit(5, 0, 0)).toBe(0);
  });
});

/* -------------------------------------------------------------------------- */
/*                     Costi Focus e FCE                                     */
/* -------------------------------------------------------------------------- */

describe('costi Focus base, FCE e costo Focus effettivo', () => {
  it('usa i costi Focus base T2–T8 e scala per 2^incantamento', () => {
    expect(TIERS.map((tier) => calculateBaseFocusCost(tier, 0))).toEqual([
      0, 32, 54, 94, 164, 287, 503,
    ]);
    expect(calculateBaseFocusCost(2, 0)).toBe(0);
    expect(calculateBaseFocusCost(2, 4)).toBe(0);
    expect(calculateBaseFocusCost(3, 0)).toBe(32);
    expect(calculateBaseFocusCost(5, 1)).toBe(188);
    expect(calculateBaseFocusCost(5, 2)).toBe(376);
    expect(calculateBaseFocusCost(5, 3)).toBe(752);
    expect(calculateBaseFocusCost(5, 4)).toBe(1504);
    expect(calculateBaseFocusCost(8, 4)).toBe(503 * 16);
  });

  it('ogni livello di Maestria concede +30 FCE a tutti i tier applicabili', () => {
    const specs = makeSpecs();
    expect(calculateFocusCostEfficiency(3, 0, specs)).toBe(0);
    expect(calculateFocusCostEfficiency(3, 100, specs)).toBe(3000);
    expect(calculateFocusCostEfficiency(4, 100, specs)).toBe(3000);
    expect(calculateFocusCostEfficiency(8, 100, specs)).toBe(3000);
    // Il T2 non ha costo Focus, quindi la FCE non è applicabile.
    expect(calculateFocusCostEfficiency(2, 100, specs)).toBe(0);
  });

  it('ogni livello di Spec concede +250 FCE al proprio tier e +30 FCE agli altri tier T4–T8', () => {
    const specs = makeSpecs({ 4: 10, 5: 20 });
    // T4: maestria 10 → 300; propria 10 × 250 = 2500; spec T5 20 × 30 = 600.
    expect(calculateFocusCostEfficiency(4, 10, specs)).toBe(3400);
    // T5: 300 + 20 × 250 + spec T4 10 × 30 = 5600.
    expect(calculateFocusCostEfficiency(5, 10, specs)).toBe(5600);
    // T6: 300 + nessuna spec propria + (10 + 20) × 30 = 1200.
    expect(calculateFocusCostEfficiency(6, 10, specs)).toBe(1200);
    // T8: stesso calcolo reciproco, 1200.
    expect(calculateFocusCostEfficiency(8, 10, specs)).toBe(1200);
  });

  it('il T3 non ha spec individuale e beneficia solo della Maestria di raffinazione', () => {
    const specs = makeSpecs({ 4: 100, 5: 100, 6: 100, 7: 100, 8: 100 });
    expect(calculateFocusCostEfficiency(3, 0, specs)).toBe(0);
    expect(calculateFocusCostEfficiency(3, 50, specs)).toBe(1500);
    expect(calculateFocusCostEfficiency(4, 50, specs)).toBe(1500 + 25_000 + 4 * 100 * 30);
  });

  it('limita Maestria e Spec tra 0 e 100', () => {
    // Livelli negativi tornano a 0: nessuna Maestria e nessuna Spec = nessuna FCE.
    expect(calculateFocusCostEfficiency(5, -10, makeSpecs({ 5: -50 }))).toBe(0);

    // Livelli oltre il limite tornano a 100. T4 propria = 25.000; T5 riceve 100 × 30 reciproco.
    const specs = makeSpecs({ 4: 999, 5: -50 });
    expect(calculateFocusCostEfficiency(4, 999, specs)).toBe(3000 + 25_000);
    expect(calculateFocusCostEfficiency(5, -10, specs)).toBe(3000);
  });

  it('applica CostoFocusEffettivo = CostoFocusBase × 0,5^(FCE / 10000)', () => {
    expect(calculateFocusCostMultiplier(0)).toBe(1);
    expect(calculateFocusCostMultiplier(10_000)).toBeCloseTo(0.5, 12);
    expect(calculateFocusCostMultiplier(20_000)).toBeCloseTo(0.25, 12);

    // Maestria 100 = 3000 FCE; Spec T5 28 = 7000 FCE; totale 10000 → metà costo.
    const specs = makeSpecs({ 5: 28 });
    expect(calculateFocusCostEfficiency(5, 100, specs)).toBe(10_000);
    expect(calculateActualFocusCost(5, 0, 100, specs)).toBeCloseTo(47, 10);
    expect(calculateActualFocusCost(5, 1, 100, specs)).toBeCloseTo(94, 10);
    expect(calculateActualFocusCost(5, 2, 100, specs)).toBeCloseTo(188, 10);

    // T3 usa solo la Maestria: FCE 3000 → 32 × 0,5^0,3.
    const allSpecs = makeSpecs({ 4: 100, 5: 100, 6: 100, 7: 100, 8: 100 });
    expect(calculateActualFocusCost(3, 0, 100, allSpecs)).toBeCloseTo(
      32 * 0.5 ** 0.3,
      10,
    );
    expect(calculateFocusCostEfficiency(4, 10, allSpecs)).toBe(
      300 + 25_000 + 4 * 100 * 30,
    );
    expect(calculateActualFocusCost(4, 0, 10, allSpecs)).toBeCloseTo(
      54 * 0.5 ** (37_300 / 10_000),
      10,
    );
    // Il T2 non ha costo Focus.
    expect(calculateActualFocusCost(2, 4, 100, allSpecs)).toBe(0);
  });
});

/* -------------------------------------------------------------------------- */
/*                Calcolo per tier con grezzo raccolto                       */
/* -------------------------------------------------------------------------- */

describe('calcolo per tier con grezzo raccolto', () => {
  it('T5: 500 grezzi in città specializzata rendono 166 T4 da comprare e 262 unità prodotte', () => {
    const inputs = makeInputs({
      4: { refinedPrice: 30 },
      5: { rawPrice: 10, refinedPrice: 50, rawQuantity: 500 },
    });

    const calc = getTier(inputs, makeSettings(), 5);

    // Craft base: ⌊500 / 3⌋ = 166; resa con RRR 58%: ⌊166 × 1,58⌋ = 262
    expect(calc.baseUnits).toBe(166);
    expect(calc.unitsProduced).toBe(262);
    expect(calc.rawUsed).toBe(498);
    expect(calc.rawLeftover).toBe(2);

    // Fabbisogno netto di raffinato inferiore: 166 × 1 (indipendente dall'RRR)
    expect(calc.lowerTier).toBe(4);
    expect(calc.lowerRefinedToBuy).toBe(166);
    expect(calc.lowerRefinedPrice).toBe(30);
    expect(calc.lowerRefinedCost).toBe(4980);

    // Tassa stazione: 262 × 27 argento
    expect(calc.itemValue).toBe(30);
    expect(calc.stationFeePerUnit).toBeCloseTo(27, 10);
    expect(calc.stationFeeTotal).toBe(7074);

    // Costo craft totale fuori tasca = raffinato inferiore + tassa stazione
    expect(calc.totalCraftCost).toBe(12054);

    // Ricavo netto: 262 × 50 × 0,96 = 12.576
    expect(calc.grossRefinedRevenue).toBe(13100);
    expect(calc.refinedRevenueNet).toBeCloseTo(12576, 10);

    // Costo opportunità dei 498 grezzi usati: 498 × 10 × 0,96 = 4.780,8
    expect(calc.rawOpportunityCost).toBeCloseTo(4780.8, 10);
    expect(calc.rawInventoryValueNet).toBeCloseTo(4800, 10);
    expect(calc.leftoverRawValueNet).toBeCloseTo(19.2, 10);

    // Extra = 12.576 - 12.054 - 4.780,8 = -4.258,8 (meglio vendere il grezzo)
    expect(calc.extraProfit).toBeCloseTo(-4258.8, 10);
    expect(calc.extraProfitPct).toBeCloseTo((-4258.8 / 4780.8) * 100, 8);
    expect(calc.status).toBe('unprofitable');
    expect(calc.missingPrices).toEqual([]);

    // Focus disattivato: il costo effettivo è noto, ma nessun Focus viene consumato.
    expect(calc.baseFocusCost).toBe(94);
    expect(calc.focusCostEfficiency).toBe(0);
    expect(calc.focusCostMultiplier).toBe(1);
    expect(calc.actualFocusCost).toBeCloseTo(94, 10);
    expect(calc.totalCrafts).toBe(262);
    expect(calc.totalFocusNeeded).toBe(0);
    expect(calc.silverPerFocus).toBeNull();
  });

  it('T5 con Focus diventa conveniente e riporta Focus totale e Argento / Focus', () => {
    const inputs = makeInputs({
      4: { refinedPrice: 20 },
      5: { rawPrice: 5, refinedPrice: 60, rawQuantity: 500 },
    });

    const calc = getTier(inputs, makeSettings({ useFocus: true }), 5);

    // Bonus 1,17 → resa 2,17 → ⌊166 × 2,17⌋ = 360 unità
    expect(calc.unitsProduced).toBe(360);
    expect(calc.lowerRefinedToBuy).toBe(166);
    expect(calc.lowerRefinedCost).toBe(3320);
    expect(calc.stationFeeTotal).toBe(9720);
    expect(calc.totalCraftCost).toBe(13040);
    expect(calc.refinedRevenueNet).toBeCloseTo(20736, 10);
    expect(calc.rawOpportunityCost).toBeCloseTo(2390.4, 10);
    expect(calc.extraProfit).toBeCloseTo(5305.6, 10);
    expect(calc.extraProfitPct).toBeCloseTo((5305.6 / 2390.4) * 100, 8);
    expect(calc.status).toBe('profitable');

    // 360 craft × 94 Focus = 33.840 Focus; Argento / Focus = 5.305,6 / 33.840.
    expect(calc.totalCrafts).toBe(360);
    expect(calc.actualFocusCost).toBeCloseTo(94, 10);
    expect(calc.totalFocusNeeded).toBeCloseTo(33840, 8);
    expect(calc.silverPerFocus).toBeCloseTo(5305.6 / 33840, 10);
  });

  it('riduce il fabbisogno Focus per riga con FCE da Maestria e Spec', () => {
    const inputs = makeInputs({
      4: { refinedPrice: 20 },
      5: { rawPrice: 5, refinedPrice: 60, rawQuantity: 500 },
    });

    // Maestria 100 = 3000 FCE + Spec T5 28 = 7000 FCE → 10.000 FCE → ×0,5.
    const calc = getTier(
      inputs,
      makeSettings({
        useFocus: true,
        masteryLevel: 100,
        specLevels: makeSpecs({ 5: 28 }),
      }),
      5,
    );

    expect(calc.focusCostEfficiency).toBe(10_000);
    expect(calc.focusCostMultiplier).toBeCloseTo(0.5, 12);
    expect(calc.actualFocusCost).toBeCloseTo(47, 10);
    expect(calc.unitsProduced).toBe(360);
    expect(calc.totalFocusNeeded).toBeCloseTo(360 * 47, 8);
    expect(calc.silverPerFocus).toBeCloseTo(5305.6 / (360 * 47), 10);
  });

  it('T2: nessun raffinato inferiore, resa ×1,18 col bonus base e nessun costo Focus', () => {
    const inputs = makeInputs({
      2: { rawPrice: 10, refinedPrice: 30, rawQuantity: 100 },
    });

    const calc = getTier(inputs, makeSettings({ useCityBonus: false }), 2);

    expect(calc.baseUnits).toBe(100);
    expect(calc.unitsProduced).toBe(118);
    expect(calc.lowerTier).toBeNull();
    expect(calc.lowerRefinedToBuy).toBe(0);
    expect(calc.lowerRefinedCost).toBe(0);
    expect(calc.stationFeePerUnit).toBeCloseTo(1.8, 10);
    expect(calc.stationFeeTotal).toBeCloseTo(212.4, 10);
    expect(calc.totalCraftCost).toBeCloseTo(212.4, 10);
    expect(calc.grossRefinedRevenue).toBe(3540);
    expect(calc.refinedRevenueNet).toBeCloseTo(3398.4, 10);
    expect(calc.rawOpportunityCost).toBeCloseTo(960, 10);
    expect(calc.extraProfit).toBeCloseTo(2226, 10);
    expect(calc.extraProfitPct).toBeCloseTo(231.875, 8);
    expect(calc.status).toBe('profitable');
    expect(calc.actualFocusCost).toBe(0);
    expect(calc.totalFocusNeeded).toBe(0);
    expect(calc.silverPerFocus).toBeNull();
  });

  it('T2 con Usa Focus attivo ha comunque Focus richiesto zero e nessun Argento / Focus', () => {
    const inputs = makeInputs({
      2: { rawPrice: 10, refinedPrice: 30, rawQuantity: 100 },
    });

    const calc = getTier(
      inputs,
      makeSettings({ useCityBonus: false, useFocus: true }),
      2,
    );

    // Bonus base 18% + Focus 59% = 77% → resa 1,77 → 177 unità.
    expect(calc.unitsProduced).toBe(177);
    expect(calc.totalCrafts).toBe(177);
    expect(calc.focusCostEfficiency).toBe(0);
    expect(calc.actualFocusCost).toBe(0);
    expect(calc.totalFocusNeeded).toBe(0);
    expect(calc.silverPerFocus).toBeNull();
    expect(calc.status).toBe('profitable');
  });

  it('applica la tassa di mercato dell’8% senza Premium', () => {
    const inputs = makeInputs({
      2: { rawPrice: 10, refinedPrice: 30, rawQuantity: 100 },
    });

    const premium = getTier(
      inputs,
      makeSettings({ useCityBonus: false, isPremium: true }),
      2,
    );
    const standard = getTier(
      inputs,
      makeSettings({ useCityBonus: false, isPremium: false }),
      2,
    );

    // 3.540 × 0,92 = 3.256,8; 1.000 × 0,92 = 920
    expect(standard.refinedRevenueNet).toBeCloseTo(3256.8, 10);
    expect(standard.rawOpportunityCost).toBeCloseTo(920, 10);
    expect(standard.extraProfit).toBeCloseTo(2124.4, 10);
    expect(standard.extraProfit).toBeLessThan(premium.extraProfit);
    expect(standard.extraProfitPct).toBeCloseTo((2124.4 / 920) * 100, 8);
  });

  it('applica le commissioni ordine anche alla modalità inventario quando attive', () => {
    const inputs = makeInputs({
      4: { refinedPrice: 30 },
      5: { rawPrice: 10, refinedPrice: 50, rawQuantity: 500 },
    });
    const settings = makeSettings({
      buyOrderFee: true,
      sellOrderFee: true,
      isPremium: true,
    });
    const calc = getTier(inputs, settings, 5);

    // 166 × 30 × 1,025 = 5.104,5; ricavo netto 262 × 50 × 0,935 = 12.248,5
    expect(calc.lowerRefinedCost).toBeCloseTo(166 * 30 * 1.025, 10);
    expect(calc.refinedRevenueNet).toBeCloseTo(262 * 50 * 0.935, 10);
    expect(calc.rawOpportunityCost).toBeCloseTo(498 * 10 * 0.935, 10);
    // Extra = 12.248,5 - (5.104,5 + 7.074) - 4.656,3 = -4.586,3
    expect(calc.extraProfit).toBeCloseTo(-4586.3, 10);
  });

  it('scala tassa stazione e costo Focus con l’incantamento selezionato', () => {
    const inputs = makeInputs({
      4: { refinedPrice: 50 },
      5: { rawPrice: 10, refinedPrice: 100, rawQuantity: 30 },
    });

    const calc = getTier(inputs, makeSettings({ enchantment: 2 }), 5);

    expect(calc.enchantment).toBe(2);
    expect(calc.itemValue).toBe(120); // 30 × 4
    expect(calc.baseUnits).toBe(10);
    expect(calc.unitsProduced).toBe(15);
    expect(calc.lowerRefinedToBuy).toBe(10);
    expect(calc.lowerRefinedCost).toBe(500);
    expect(calc.stationFeePerUnit).toBeCloseTo(108, 10); // 120 × 0,1125 × 8
    expect(calc.stationFeeTotal).toBe(1620);
    expect(calc.totalCraftCost).toBe(2120);
    expect(calc.refinedRevenueNet).toBeCloseTo(1440, 10);
    expect(calc.rawOpportunityCost).toBeCloseTo(288, 10);
    expect(calc.extraProfit).toBeCloseTo(-968, 10);
    expect(calc.status).toBe('unprofitable');
    // Moltiplicatore incantamento sul Focus: 94 × 4 = 376.
    expect(calc.baseFocusCost).toBe(376);
    expect(calc.actualFocusCost).toBeCloseTo(376, 10);
    expect(calc.totalFocusNeeded).toBe(0);
  });

  it('segnala il prezzo del raffinato T-1 mancante quando il tier lo richiede', () => {
    const missingLower = makeInputs({
      3: { rawPrice: 2, refinedPrice: 20, rawQuantity: 5 },
    });

    const withoutLowerPrice = getTier(missingLower, makeSettings(), 3);
    expect(withoutLowerPrice.missingPrices).toEqual(['lowerRefinedPrice']);
    expect(withoutLowerPrice.status).toBe('missing-price');
    expect(withoutLowerPrice.silverPerFocus).toBeNull();

    const withLowerPrice = makeInputs({
      2: { refinedPrice: 5 },
      3: { rawPrice: 2, refinedPrice: 20, rawQuantity: 5 },
    });
    const complete = getTier(withLowerPrice, makeSettings(), 3);

    expect(complete.missingPrices).toEqual([]);
    expect(complete.baseUnits).toBe(2);
    expect(complete.unitsProduced).toBe(3);
    expect(complete.lowerRefinedToBuy).toBe(2);
    expect(complete.lowerRefinedPrice).toBe(5);
    expect(complete.lowerRefinedCost).toBe(10);
    expect(complete.status).not.toBe('missing-price');
  });

  it('segnala prezzi mancanti di grezzo, raffinato e raffinato T-1 sul T5', () => {
    const calc = getTier(
      makeInputs({ 5: { rawQuantity: 30 } }),
      makeSettings(),
      5,
    );

    // Una riga T5 richiede anche il prezzo del raffinato T4 per completare i costi.
    expect(calc.missingPrices).toEqual([
      'rawPrice',
      'refinedPrice',
      'lowerRefinedPrice',
    ]);
    expect(calc.status).toBe('missing-price');
  });

  it('richiede almeno un craft base: sotto il rapporto grezzo il tier è insufficiente', () => {
    const calc = getTier(
      makeInputs({
        5: { rawPrice: 10, refinedPrice: 50, rawQuantity: 2 },
      }),
      makeSettings(),
      5,
    );

    expect(calc.baseUnits).toBe(0);
    expect(calc.unitsProduced).toBe(0);
    expect(calc.rawUsed).toBe(0);
    expect(calc.rawLeftover).toBe(2);
    expect(calc.lowerRefinedToBuy).toBe(0);
    expect(calc.extraProfit).toBe(0);
    expect(calc.extraProfitPct).toBeNull();
    expect(calc.totalFocusNeeded).toBe(0);
    expect(calc.silverPerFocus).toBeNull();
    expect(calc.status).toBe('insufficient');
  });

  it('resta inattivo senza quantità in inventario', () => {
    const calc = getTier(makeInputs(), makeSettings(), 4);

    expect(calc.status).toBe('idle');
    expect(calc.unitsProduced).toBe(0);
    expect(calc.extraProfit).toBe(0);
    expect(calc.extraProfitPct).toBeNull();
    expect(calc.missingPrices).toEqual([]);
    expect(calc.totalFocusNeeded).toBe(0);
    expect(calc.silverPerFocus).toBeNull();
  });

  it('rileva il break-even', () => {
    // T2 con 1 grezzo: 1 unità prodotta, tassa stazione 1,8 s, opportunità grezzo 9,6 s.
    // Prezzo raffinato di break-even: (1,8 + 9,6) / 0,96 = 11,875 argento.
    const calc = getTier(
      makeInputs({
        2: { rawPrice: 10, refinedPrice: 11.875, rawQuantity: 1 },
      }),
      makeSettings(),
      2,
    );

    expect(calc.unitsProduced).toBe(1);
    expect(calc.extraProfit).toBeCloseTo(0, 10);
    expect(calc.status).toBe('break-even');
  });
});

/* -------------------------------------------------------------------------- */
/*                         Riepilogo portafoglio                              */
/* -------------------------------------------------------------------------- */

describe('riepilogo portafoglio', () => {
  it('trova il tier migliore, conta i tier convenienti e somma il profitto extra', () => {
    const inputs = makeInputs({
      2: { rawPrice: 10, refinedPrice: 30, rawQuantity: 100 },
      4: { refinedPrice: 30 },
      5: { rawPrice: 10, refinedPrice: 50, rawQuantity: 500 },
    });

    const calculations = calculateAllTiers(inputs, makeSettings());
    const summary = calculatePortfolioSummary(calculations);

    expect(summary.evaluatedCount).toBe(2);
    expect(summary.profitableCount).toBe(1);
    expect(summary.bestOpportunity?.tier).toBe(2);
    expect(summary.bestOpportunity?.extraProfitPct).toBeCloseTo(344.375, 6);
    expect(summary.totalExtraProfit).toBeCloseTo(3306 - 4258.8, 8);
  });

  it('restituisce un riepilogo vuoto quando nessun tier è compilato', () => {
    const summary = calculatePortfolioSummary(
      calculateAllTiers(makeInputs(), makeSettings()),
    );

    expect(summary.evaluatedCount).toBe(0);
    expect(summary.profitableCount).toBe(0);
    expect(summary.bestOpportunity).toBeNull();
    expect(summary.totalExtraProfit).toBe(0);
  });
});

/* -------------------------------------------------------------------------- */
/*                           Market flipping                                  */
/* -------------------------------------------------------------------------- */

describe('market flipping e prezzi limite Buy Order', () => {
  it('calcola il costo Full-Buy T5 con Buy Order, Sell Order e RRR', () => {
    const inputs = makeInputs({
      4: { refinedPrice: 30 },
      5: { rawPrice: 10, refinedPrice: 50 },
    });
    const settings = makeSettings({
      buyOrderFee: true,
      sellOrderFee: true,
      isPremium: true,
      useCityBonus: true,
    });

    const calc = getMarketTier(inputs, settings, 5);
    const netToGross = 1 / 1.58;
    const grossMaterialCost = (10 * 3 + 30 * 1) * 1.025;
    const netMaterialCost = grossMaterialCost * netToGross;
    const totalProductionCost = netMaterialCost + 27;
    const netSellingRevenue = 50 * 0.935;
    const unitProfit = netSellingRevenue - totalProductionCost;

    expect(calc.rawPerUnit).toBe(3);
    expect(calc.lowerRefinedPerUnit).toBe(1);
    expect(calc.stationFeePerUnit).toBeCloseTo(27, 10);
    expect(calc.grossMaterialCost).toBeCloseTo(grossMaterialCost, 10);
    expect(calc.netMaterialCost).toBeCloseTo(netMaterialCost, 10);
    expect(calc.totalProductionCost).toBeCloseTo(totalProductionCost, 10);
    expect(calc.netSellingRevenue).toBeCloseTo(netSellingRevenue, 10);
    expect(calc.unitProfit).toBeCloseTo(unitProfit, 10);
    expect(calc.marginPct).toBeCloseTo((unitProfit / totalProductionCost) * 100, 8);

    // Prezzo massimo grezzo per break-even.
    const maxNetBudget = netSellingRevenue - 27;
    const maxRaw =
      (((maxNetBudget / netToGross) / 1.025) - 30) / 3;
    expect(calc.maxRawBuyPrice).toBeCloseTo(maxRaw, 10);
    expect(calc.isMaxPriceUnprofitable).toBe(false);

    // Prezzo per margine target 10%: il budget non copre il T4, quindi è <= 0.
    const targetNetBudget = netSellingRevenue / 1.1 - 27;
    const optimalRaw =
      (((targetNetBudget / netToGross) / 1.025) - 30) / 3;
    expect(calc.optimalBuyOrderPrice).toBeCloseTo(optimalRaw, 10);
    expect(calc.optimalBuyOrderPrice).toBeLessThan(0);
    expect(calc.isOptimalPriceUnprofitable).toBe(true);
    // Grezzo inserito a 10 s: oltre il break-even → non redditizio.
    expect(calc.signal).toBe('unprofitable');
    expect(calc.missingPrices).toEqual([]);
  });

  it('calcola Full-Buy e prezzi limite per tutti i tier T2–T8', () => {
    const overrides: Partial<Record<Tier, Partial<TierInput>>> = {
      2: { refinedPrice: 20 },
      3: { refinedPrice: 40 },
      4: { refinedPrice: 80 },
      5: { refinedPrice: 160 },
      6: { refinedPrice: 320 },
      7: { refinedPrice: 640 },
      8: { refinedPrice: 1280 },
    };
    for (const tier of TIERS) {
      overrides[tier] = {
        ...overrides[tier],
        rawPrice: 10,
      };
      if (tier > 2) {
        const lower = (tier - 1) as Tier;
        overrides[lower] = {
          ...overrides[lower],
          refinedPrice: overrides[lower]?.refinedPrice ?? 0,
        };
      }
    }
    const inputs = makeInputs(overrides);
    const settings = makeSettings({
      buyOrderFee: true,
      sellOrderFee: true,
      targetProfitPercent: 15,
    });
    const results = calculateMarketFlip(inputs, settings);
    const bonus = calculateProductionBonus(settings);

    expect(results.map((entry) => entry.tier)).toEqual([...TIERS]);
    for (const entry of results) {
      const recipe = RECIPES[entry.tier];
      const lowerPrice =
        entry.tier === 2 ? 0 : overrides[(entry.tier - 1) as Tier]?.refinedPrice ?? 0;
      const refinedPrice = overrides[entry.tier]?.refinedPrice ?? 0;
      const stationFee = calculateStationFeePerUnit(
        entry.tier,
        0,
        settings.stationFeePer100,
      );
      const gross =
        (10 * recipe.rawPerUnit + lowerPrice * recipe.lowerRefinedPerUnit) *
        bonus.buyOrderMultiplier;
      const net = gross * (1 - bonus.rrr);
      const total = net + stationFee;
      const revenue = refinedPrice * (1 - bonus.totalSellTaxRate);
      const maxRaw =
        (((revenue - stationFee) / (1 - bonus.rrr)) / bonus.buyOrderMultiplier -
          lowerPrice * recipe.lowerRefinedPerUnit) /
        recipe.rawPerUnit;
      const targetRaw =
        ((((revenue / (1 + settings.targetProfitPercent / 100) - stationFee) /
          (1 - bonus.rrr)) /
          bonus.buyOrderMultiplier -
          lowerPrice * recipe.lowerRefinedPerUnit) /
          recipe.rawPerUnit);

      expect(entry.grossMaterialCost).toBeCloseTo(gross, 10);
      expect(entry.netMaterialCost).toBeCloseTo(net, 10);
      expect(entry.totalProductionCost).toBeCloseTo(total, 10);
      expect(entry.netSellingRevenue).toBeCloseTo(revenue, 10);
      expect(entry.unitProfit).toBeCloseTo(revenue - total, 10);
      expect(entry.maxRawBuyPrice).toBeCloseTo(maxRaw, 10);
      expect(entry.optimalBuyOrderPrice).toBeCloseTo(targetRaw, 10);
      expect(entry.lowerRefinedPrice).toBeCloseTo(lowerPrice, 10);
    }
  });

  it('T2 non richiede alcun prezzo raffinato inferiore', () => {
    const inputs = makeInputs({
      2: { rawPrice: 5, refinedPrice: 20 },
    });
    const settings = makeSettings({
      useCityBonus: false,
      buyOrderFee: true,
      sellOrderFee: true,
      isPremium: true,
    });

    const calc = getMarketTier(inputs, settings, 2);
    expect(calc.lowerTier).toBeNull();
    expect(calc.lowerRefinedPerUnit).toBe(0);
    expect(calc.lowerRefinedPrice).toBe(0);
    expect(calc.missingPrices).toEqual([]);
    // Costo lordo = 5 × 1 × 1,025; netto = / 1,18; + tassa T2 1,8.
    expect(calc.grossMaterialCost).toBeCloseTo(5 * 1.025, 10);
    expect(calc.netMaterialCost).toBeCloseTo((5 * 1.025) / 1.18, 10);
    expect(calc.totalProductionCost).toBeCloseTo((5 * 1.025) / 1.18 + 1.8, 10);
    expect(calc.netSellingRevenue).toBeCloseTo(20 * 0.935, 10);
    expect(calc.signal).toBe('optimal');
  });

  it('classifica il prezzo grezzo nei tre intervalli: ottimo, sotto target, non redditizio', () => {
    const refinedPrice = 20;
    const settings = makeSettings({
      useCityBonus: false,
      buyOrderFee: true,
      sellOrderFee: true,
      isPremium: true,
      targetProfitPercent: 10,
    });

    // P = 20, tassa 6,5%: ricavo 18,7; stazione T2 1,8; RRR = 1 - 1/1,18.
    const netRevenue = refinedPrice * 0.935;
    const netToGross = 1 / 1.18;
    const maxRaw =
      (((netRevenue - 1.8) / netToGross) / 1.025);
    const optimalRaw =
      ((((netRevenue / 1.1 - 1.8) / netToGross) / 1.025));
    expect(optimalRaw).toBeLessThan(maxRaw);

    const atOptimal = getMarketTier(
      makeInputs({ 2: { rawPrice: optimalRaw, refinedPrice } }),
      settings,
      2,
    );
    expect(atOptimal.signal).toBe('optimal');
    expect(atOptimal.isOptimalPriceUnprofitable).toBe(false);

    const between = getMarketTier(
      makeInputs({
        2: { rawPrice: (optimalRaw + maxRaw) / 2, refinedPrice },
      }),
      settings,
      2,
    );
    expect(between.signal).toBe('below-target');

    const atMax = getMarketTier(
      makeInputs({ 2: { rawPrice: maxRaw, refinedPrice } }),
      settings,
      2,
    );
    expect(atMax.signal).toBe('below-target');

    const above = getMarketTier(
      makeInputs({ 2: { rawPrice: maxRaw + 0.01, refinedPrice } }),
      settings,
      2,
    );
    expect(above.signal).toBe('unprofitable');
    expect(above.unitProfit).toBeLessThan(0);
  });

  it('marca i prezzi limite <= 0 come non redditizi', () => {
    const inputs = makeInputs({
      2: { rawPrice: 0.5, refinedPrice: 1 },
    });
    const settings = makeSettings({
      useCityBonus: false,
      buyOrderFee: true,
      sellOrderFee: true,
      isPremium: true,
    });
    const calc = getMarketTier(inputs, settings, 2);

    // Ricavo netto 0,935 < tassa stazione 1,8: nessun budget per il grezzo.
    expect(calc.maxRawBuyPrice).toBeLessThan(0);
    expect(calc.optimalBuyOrderPrice).toBeLessThan(0);
    expect(calc.isMaxPriceUnprofitable).toBe(true);
    expect(calc.isOptimalPriceUnprofitable).toBe(true);
    expect(calc.signal).toBe('unprofitable');
  });

  it('con target 0% il prezzo Buy Order ottimale coincide col break-even', () => {
    const inputs = makeInputs({
      2: { rawPrice: 5, refinedPrice: 20 },
    });
    const base = makeSettings({
      useCityBonus: false,
      buyOrderFee: true,
      sellOrderFee: true,
      targetProfitPercent: 10,
    });
    const breakEven = getMarketTier(
      inputs,
      makeSettings({ ...base, targetProfitPercent: 0 }),
      2,
    );
    const withTarget = getMarketTier(inputs, base, 2);

    expect(breakEven.optimalBuyOrderPrice).toBeCloseTo(
      breakEven.maxRawBuyPrice,
      10,
    );
    expect(withTarget.optimalBuyOrderPrice).toBeLessThan(
      withTarget.maxRawBuyPrice,
    );
  });

  it('applica la tassa di vendita senza Premium e senza Sell Order', () => {
    const inputs = makeInputs({
      2: { rawPrice: 5, refinedPrice: 20 },
    });
    const senzaPremium = makeSettings({
      useCityBonus: false,
      buyOrderFee: false,
      sellOrderFee: true,
      isPremium: false,
    });
    const direct = makeSettings({
      useCityBonus: false,
      buyOrderFee: false,
      sellOrderFee: false,
      isPremium: false,
    });
    const premium = makeSettings({
      useCityBonus: false,
      buyOrderFee: false,
      sellOrderFee: false,
      isPremium: true,
    });

    expect(getMarketTier(inputs, senzaPremium, 2).netSellingRevenue).toBeCloseTo(
      20 * 0.895,
      10,
    );
    expect(getMarketTier(inputs, direct, 2).netSellingRevenue).toBeCloseTo(
      20 * 0.92,
      10,
    );
    expect(getMarketTier(inputs, premium, 2).netSellingRevenue).toBeCloseTo(
      20 * 0.96,
      10,
    );
  });

  it('segnala dati mancanti e stato inattivo nel market flipping', () => {
    const empty = calculateMarketFlip(makeInputs(), makeSettings());
    for (const entry of empty) {
      expect(entry.signal).toBe('idle');
      expect(entry.missingPrices.length).toBeGreaterThan(0);
    }

    const rawOnly = getMarketTier(
      makeInputs({ 2: { rawPrice: 5 } }),
      makeSettings(),
      2,
    );
    expect(rawOnly.signal).toBe('missing-price');
    expect(rawOnly.missingPrices).toEqual(['refinedPrice']);

    const t3MissingLower = getMarketTier(
      makeInputs({ 3: { rawPrice: 5, refinedPrice: 20 } }),
      makeSettings(),
      3,
    );
    expect(t3MissingLower.signal).toBe('missing-price');
    expect(t3MissingLower.missingPrices).toEqual(['lowerRefinedPrice']);
  });

  it('considera le commissioni disattivate come acquisto e vendita diretti', () => {
    const inputs = makeInputs({
      4: { refinedPrice: 30 },
      5: { rawPrice: 10, refinedPrice: 50 },
    });
    const settings = makeSettings({
      buyOrderFee: false,
      sellOrderFee: false,
      isPremium: true,
    });
    const calc = getMarketTier(inputs, settings, 5);

    // Costo lordo senza commissione Buy Order: (10 × 3 + 30) = 60.
    expect(calc.grossMaterialCost).toBeCloseTo(60, 10);
    // Ricavo netto con sola tassa Premium 4%: 50 × 0,96 = 48.
    expect(calc.netSellingRevenue).toBeCloseTo(48, 10);
    // Prezzo massimo grezzo con vendita diretta.
    const netToGross = 1 / 1.58;
    const expectedMax = (((48 - 27) / netToGross) - 30) / 3;
    expect(calc.maxRawBuyPrice).toBeCloseTo(expectedMax, 10);
  });
});

/* -------------------------------------------------------------------------- */
/*                           Riepilogo lotto                                  */
/* -------------------------------------------------------------------------- */

describe('riepilogo del lotto', () => {
  it('aggrega le righe attive con grezzi maggiori di zero e riconcilia il profitto netto', () => {
    const inputs = makeInputs({
      2: { rawPrice: 10, refinedPrice: 30, rawQuantity: 100 },
      4: { refinedPrice: 30 },
      5: { rawPrice: 10, refinedPrice: 50, rawQuantity: 500 },
      // Riga inattiva: deve essere esclusa da ogni totale del lotto.
      6: { rawPrice: 999, refinedPrice: 999, rawQuantity: 0 },
    });
    const settings = makeSettings();
    const calculations = calculateAllTiers(inputs, settings);
    const batch = calculateBatchSummary(calculations, settings);

    expect(batch.activeCount).toBe(2);
    expect(batch.incompleteCount).toBe(0);
    expect(batch.totalOutOfPocket).toBeCloseTo(12338.4, 8); // 284,4 + 12.054
    expect(batch.totalRawOpportunityCost).toBeCloseTo(5760, 8); // 960 + 4.800
    expect(batch.totalNetRefinedRevenue).toBeCloseTo(17126.4, 8); // 4.550,4 + 12.576
    expect(batch.totalNetProfit).toBeCloseTo(-952.8, 8); // 3.306 - 4.258,8
    expect(batch.totalLeftoverRawValueNet).toBeCloseTo(19.2, 8);

    // Il profitto del lotto quadra con il valore dei grezzi e il credito delle rimanenze.
    expect(batch.totalNetProfit).toBeCloseTo(
      batch.totalNetRefinedRevenue -
        batch.totalOutOfPocket -
        batch.totalRawOpportunityCost +
        batch.totalLeftoverRawValueNet,
      8,
    );

    expect(batch.totalFocusRequired).toBe(0);
    expect(batch.averageSilverPerFocus).toBeNull();
    expect(batch.exceedsFocusCap).toBe(false);
    expect(batch.focusCapUtilization).toBeNull();
  });

  it('somma il Focus delle righe attive e segnala i requisiti oltre il tetto di 30.000', () => {
    const inputs = makeInputs({
      4: { refinedPrice: 20 },
      5: { rawPrice: 5, refinedPrice: 60, rawQuantity: 500 },
    });
    const settings = makeSettings({ useFocus: true });
    const calculations = calculateAllTiers(inputs, settings);
    const batch = calculateBatchSummary(calculations, settings);

    expect(batch.activeCount).toBe(1);
    expect(batch.totalOutOfPocket).toBeCloseTo(13040, 8);
    expect(batch.totalRawOpportunityCost).toBeCloseTo(2400, 8);
    expect(batch.totalNetRefinedRevenue).toBeCloseTo(20736, 8);
    expect(batch.totalNetProfit).toBeCloseTo(5305.6, 8);
    expect(batch.totalLeftoverRawValueNet).toBeCloseTo(9.6, 8);

    expect(batch.totalFocusRequired).toBeCloseTo(33840, 8);
    expect(batch.averageSilverPerFocus).toBeCloseTo(5305.6 / 33840, 10);
    expect(batch.exceedsFocusCap).toBe(true);
    expect(batch.focusCapUtilization).toBeCloseTo(1.128, 10);
  });

  it('scende sotto il tetto Focus quando la FCE dimezza il costo Focus', () => {
    const inputs = makeInputs({
      4: { refinedPrice: 20 },
      5: { rawPrice: 5, refinedPrice: 60, rawQuantity: 500 },
    });
    const settings = makeSettings({
      useFocus: true,
      masteryLevel: 100,
      specLevels: makeSpecs({ 5: 28 }),
    });
    const calculations = calculateAllTiers(inputs, settings);
    const batch = calculateBatchSummary(calculations, settings);

    // 360 craft × 47 Focus = 16.920 Focus.
    expect(batch.totalFocusRequired).toBeCloseTo(16920, 8);
    expect(batch.averageSilverPerFocus).toBeCloseTo(5305.6 / 16920, 10);
    expect(batch.exceedsFocusCap).toBe(false);
    expect(batch.focusCapUtilization).toBeCloseTo(16920 / 30000, 10);
  });

  it('include ogni tier attivo, segnala le righe incomplete e mantiene i dati Focus', () => {
    const inputs = makeInputs({
      3: { rawQuantity: 10 }, // prezzi mancanti, ma 5 craft base
      4: { rawPrice: 4, refinedPrice: 12, rawQuantity: 1 }, // grezzi insufficienti
      5: { rawPrice: 5, refinedPrice: 60, rawQuantity: 0 }, // inattivo
    });
    const settings = makeSettings({ useFocus: true });
    const calculations = calculateAllTiers(inputs, settings);
    const batch = calculateBatchSummary(calculations, settings);

    expect(batch.activeCount).toBe(2);
    expect(batch.incompleteCount).toBe(2);
    // Il T3 ha prezzi mancanti, quindi il profitto extra riflette solo i 54 argento
    // della tassa stazione; la riga T4 insufficiente contribuisce 0.
    expect(batch.totalNetProfit).toBeCloseTo(-54, 8);
    // T3: 5 craft base × resa 2,17 = 10 unità × 32 Focus = 320 Focus.
    expect(batch.totalFocusRequired).toBeCloseTo(320, 8);
    expect(batch.exceedsFocusCap).toBe(false);
  });

  it('restituisce totali a zero quando nessuna riga ha grezzi raccolti', () => {
    const settings = makeSettings({ useFocus: true });
    const calculations = calculateAllTiers(makeInputs(), settings);
    const batch = calculateBatchSummary(calculations, settings);

    expect(batch).toEqual({
      activeCount: 0,
      incompleteCount: 0,
      totalOutOfPocket: 0,
      totalRawOpportunityCost: 0,
      totalNetRefinedRevenue: 0,
      totalNetProfit: 0,
      totalLeftoverRawValueNet: 0,
      totalFocusRequired: 0,
      averageSilverPerFocus: null,
      exceedsFocusCap: false,
      focusCapUtilization: 0,
    });
  });
});
