import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SETTINGS,
  MASTERIES_STORAGE_KEY,
  SESSION_STORAGE_KEY,
  createInitialState,
  loadState,
  saveState,
  clearSessionState,
  clearMasteriesState,
  type AppState,
} from './storage';

function createLocalStorageMock(): Storage {
  let values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, String(value));
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
    clear: () => {
      values = new Map();
    },
    key: (index: number) => Array.from(values.keys())[index] ?? null,
    get length() {
      return values.size;
    },
  } as Storage;
}

describe('persistenza e sanitizzazione dello stato', () => {
  let storage: Storage;

  beforeEach(() => {
    storage = createLocalStorageMock();
    vi.stubGlobal('window', { localStorage: storage });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('usa valori predefiniti sicuri per le nuove impostazioni di mercato', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({
      resource: 'hides',
      enchantment: 0,
      isPremium: true,
      buyOrderFee: true,
      sellOrderFee: true,
      targetProfitPercent: 10,
      activeTab: 'inventory',
    });
    expect(createInitialState().settings.buyOrderFee).toBe(true);
    expect(createInitialState().settings.sellOrderFee).toBe(true);
    expect(createInitialState().settings.targetProfitPercent).toBe(10);
    expect(createInitialState().settings.activeTab).toBe('inventory');
  });

  it('salva e ricarica tutte le nuove impostazioni', () => {
    const state: AppState = createInitialState();
    state.settings.activeTab = 'market';
    state.settings.buyOrderFee = false;
    state.settings.sellOrderFee = false;
    state.settings.targetProfitPercent = 22.5;
    state.settings.masteryLevel = 40;
    state.settings.specLevels[5] = 12;
    state.data.hides[0][5].rawPrice = 12.5;
    state.data.hides[0][5].refinedPrice = 45;
    state.data.hides[0][5].rawQuantity = 300;

    saveState(state);
    const loaded = loadState();

    expect(loaded.settings.activeTab).toBe('market');
    expect(loaded.settings.buyOrderFee).toBe(false);
    expect(loaded.settings.sellOrderFee).toBe(false);
    expect(loaded.settings.targetProfitPercent).toBe(22.5);
    expect(loaded.settings.masteryLevel).toBe(40);
    expect(loaded.settings.specLevels[5]).toBe(12);
    expect(loaded.data.hides[0][5]).toEqual({
      rawPrice: 12.5,
      refinedPrice: 45,
      rawQuantity: 300,
    });
  });

  it('migra stati salvati dalla chiave legacy senza perdere masterie', () => {
    storage.setItem(
      'albion-refining-calculator:v1',
      JSON.stringify({
        settings: {
          resource: 'ore',
          enchantment: 2,
          useCityBonus: false,
          useFocus: true,
          isPremium: false,
          dailyBonusPct: 20,
          stationFeePer100: 1000,
          masteryLevel: 55,
          specLevels: { 4: 10, 5: 20, 6: 0, 7: 0, 8: 0 },
        },
        data: {},
      }),
    );

    const loaded = loadState();

    // Le masterie vengono migrate nella chiave permanente e preservate.
    expect(loaded.settings.masteryLevel).toBe(55);
    expect(loaded.settings.specLevels[4]).toBe(10);
    expect(loaded.settings.specLevels[5]).toBe(20);
    // La chiave legacy deve essere stata rimossa.
    expect(storage.getItem('albion-refining-calculator:v1')).toBeNull();
    // La chiave permanente delle masterie deve esistere.
    expect(storage.getItem(MASTERIES_STORAGE_KEY)).not.toBeNull();
  });

  it('clearSessionState azzera prezzi ma mantiene le masterie', () => {
    const state: AppState = createInitialState();
    state.settings.masteryLevel = 75;
    state.settings.specLevels[6] = 30;
    state.data.hides[0][5].rawPrice = 100;

    saveState(state);
    clearSessionState();

    const loaded = loadState();
    // Masterie intatte.
    expect(loaded.settings.masteryLevel).toBe(75);
    expect(loaded.settings.specLevels[6]).toBe(30);
    // Prezzi azzerati (nessuna sessione → valori default).
    expect(loaded.data.hides[0][5].rawPrice).toBe(0);
  });

  it('clearMasteriesState azzera le masterie', () => {
    const state: AppState = createInitialState();
    state.settings.masteryLevel = 75;
    saveState(state);
    clearMasteriesState();

    const loaded = loadState();
    expect(loaded.settings.masteryLevel).toBe(0);
  });

  it('salva masterie separatamente per risorsa', () => {
    // Salva masterie per hides.
    const stateHides: AppState = createInitialState();
    stateHides.settings.resource = 'hides';
    stateHides.settings.masteryLevel = 40;
    stateHides.settings.specLevels[5] = 12;
    saveState(stateHides);

    // Salva masterie per ore.
    const stateOre: AppState = createInitialState();
    stateOre.settings.resource = 'ore';
    stateOre.settings.masteryLevel = 80;
    stateOre.settings.specLevels[6] = 55;
    saveState(stateOre);

    // Ricarica simulando risorsa attiva = hides.
    const sessionRaw = storage.getItem(SESSION_STORAGE_KEY);
    const session = JSON.parse(sessionRaw!);
    session.settings.resource = 'hides';
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    const loadedHides = loadState();
    expect(loadedHides.settings.masteryLevel).toBe(40);
    expect(loadedHides.settings.specLevels[5]).toBe(12);

    // Ricarica simulando risorsa attiva = ore.
    session.settings.resource = 'ore';
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    const loadedOre = loadState();
    expect(loadedOre.settings.masteryLevel).toBe(80);
    expect(loadedOre.settings.specLevels[6]).toBe(55);
  });

  it('sanitizza valori non validi dei nuovi campi senza perdere i dati', () => {
    storage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        settings: {
          resource: 'hides',
          buyOrderFee: 'sì',
          sellOrderFee: null,
          targetProfitPercent: -5,
          activeTab: 'sconosciuta',
        },
        data: {
          hides: {
            0: {
              5: {
                rawPrice: -4,
                refinedPrice: 25.5,
                rawQuantity: 10.9,
              },
            },
          },
        },
      }),
    );
    // Formato v2 per-risorsa con valori non validi.
    storage.setItem(
      MASTERIES_STORAGE_KEY,
      JSON.stringify({
        byResource: {
          hides: { masteryLevel: 150, specLevels: { 4: 150, 5: -10, 6: 12.9 } },
        },
      }),
    );

    const loaded = loadState();

    expect(loaded.settings.buyOrderFee).toBe(true);
    expect(loaded.settings.sellOrderFee).toBe(true);
    expect(loaded.settings.targetProfitPercent).toBe(0);
    expect(loaded.settings.activeTab).toBe('inventory');
    expect(loaded.settings.masteryLevel).toBe(100);
    expect(loaded.settings.specLevels).toEqual({ 4: 100, 5: 0, 6: 12, 7: 0, 8: 0 });
    expect(loaded.data.hides[0][5]).toEqual({
      rawPrice: 0,
      refinedPrice: 25.5,
      rawQuantity: 10,
    });
  });

  it('riparte dallo stato iniziale con JSON corrotto o assente', () => {
    storage.setItem(SESSION_STORAGE_KEY, '{non-json');
    const corrupted = loadState();
    expect(corrupted.settings).toEqual(DEFAULT_SETTINGS);
    expect(corrupted.data.hides[0][2]).toEqual({
      rawPrice: 0,
      refinedPrice: 0,
      rawQuantity: 0,
    });

    storage.removeItem(SESSION_STORAGE_KEY);
    const empty = loadState();
    expect(empty.settings).toEqual(DEFAULT_SETTINGS);
  });
});
