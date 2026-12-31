import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SETTINGS,
  STORAGE_KEY,
  createInitialState,
  loadState,
  saveState,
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

  it('migra stati salvati precedenti senza i nuovi campi', () => {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        settings: {
          resource: 'ore',
          enchantment: 2,
          useCityBonus: false,
          useFocus: true,
          isPremium: false,
          dailyBonusPct: 20,
          stationFeePer100: 1000,
        },
        data: {},
      }),
    );

    const loaded = loadState();

    expect(loaded.settings.resource).toBe('ore');
    expect(loaded.settings.enchantment).toBe(2);
    expect(loaded.settings.useCityBonus).toBe(false);
    expect(loaded.settings.useFocus).toBe(true);
    expect(loaded.settings.isPremium).toBe(false);
    // Campi mancanti: default sicuri e compatibili.
    expect(loaded.settings.masteryLevel).toBe(0);
    expect(loaded.settings.specLevels).toEqual({ 4: 0, 5: 0, 6: 0, 7: 0, 8: 0 });
    expect(loaded.settings.buyOrderFee).toBe(true);
    expect(loaded.settings.sellOrderFee).toBe(true);
    expect(loaded.settings.targetProfitPercent).toBe(10);
    expect(loaded.settings.activeTab).toBe('inventory');
  });

  it('sanitizza valori non validi dei nuovi campi senza perdere i dati', () => {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        settings: {
          buyOrderFee: 'sì',
          sellOrderFee: null,
          targetProfitPercent: -5,
          activeTab: 'sconosciuta',
          masteryLevel: 150,
          specLevels: { 4: 150, 5: -10, 6: 12.9 },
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
    storage.setItem(STORAGE_KEY, '{non-json');
    const corrupted = loadState();
    expect(corrupted.settings).toEqual(DEFAULT_SETTINGS);
    expect(corrupted.data.hides[0][2]).toEqual({
      rawPrice: 0,
      refinedPrice: 0,
      rawQuantity: 0,
    });

    storage.removeItem(STORAGE_KEY);
    const empty = loadState();
    expect(empty.settings).toEqual(DEFAULT_SETTINGS);
  });
});
