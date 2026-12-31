import { useEffect, useMemo, useState } from 'react';
import {
  Anvil,
  HardDriveDownload,
  RotateCcw,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react';
import { RESOURCE_BY_KEY, type Tier } from './data/recipes';
import { BatchSummaryCard } from './components/BatchSummaryCard';
import { MarketTable } from './components/MarketTable';
import { RefiningTable } from './components/RefiningTable';
import { SettingsPanel } from './components/SettingsPanel';
import { SummaryCards } from './components/SummaryCards';
import { ViewTabs } from './components/ViewTabs';
import {
  calculateAllTiers,
  calculateBatchSummary,
  calculateMarketFlip,
  calculatePortfolioSummary,
  calculateProductionBonus,
  type TierInput,
} from './utils/calculations';
import {
  clearMasteriesState,
  clearSessionState,
  createInitialState,
  getTierInputs,
  loadMasteriesForResource,
  loadState,
  saveState,
  type AppSettings,
  type AppState,
} from './utils/storage';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [resetOpen, setResetOpen] = useState(false);

  const { settings } = state;
  const resource = RESOURCE_BY_KEY[settings.resource];
  const activeInputs = getTierInputs(state, settings.resource, settings.enchantment);
  const isMarketTab = settings.activeTab === 'market';

  // Salva automaticamente prezzi, quantità, impostazioni e livelli Maestria/Spec nel localStorage.
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Chiude la finestra di reset con Esc e blocca lo scroll sottostante.
  useEffect(() => {
    if (!resetOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setResetOpen(false);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [resetOpen]);

  const bonus = useMemo(() => calculateProductionBonus(settings), [settings]);

  const calculations = useMemo(
    () => calculateAllTiers(activeInputs, settings),
    [activeInputs, settings],
  );

  const marketCalculations = useMemo(
    () => calculateMarketFlip(activeInputs, settings),
    [activeInputs, settings],
  );

  const summary = useMemo(
    () => calculatePortfolioSummary(calculations),
    [calculations],
  );

  const batchSummary = useMemo(
    () => calculateBatchSummary(calculations, settings),
    [calculations, settings],
  );

  const handleSettingsChange = (patch: Partial<AppSettings>) => {
    setState((previous) => {
      // Quando l'utente cambia risorsa, carica le masterie salvate per la nuova risorsa.
      if (patch.resource !== undefined && patch.resource !== previous.settings.resource) {
        const masteries = loadMasteriesForResource(patch.resource);
        return {
          ...previous,
          settings: { ...previous.settings, ...patch, ...masteries },
        };
      }
      return {
        ...previous,
        settings: { ...previous.settings, ...patch },
      };
    });
  };

  const handleInputChange = (tier: Tier, field: keyof TierInput, value: number) => {
    setState((previous) => {
      const resourceKey = previous.settings.resource;
      const enchantment = previous.settings.enchantment;
      const currentInputs = previous.data[resourceKey][enchantment];
      const nextValue =
        field === 'rawQuantity'
          ? Math.max(0, Math.floor(value))
          : Math.max(0, value);

      if (currentInputs[tier][field] === nextValue) return previous;

      return {
        ...previous,
        data: {
          ...previous.data,
          [resourceKey]: {
            ...previous.data[resourceKey],
            [enchantment]: {
              ...currentInputs,
              [tier]: { ...currentInputs[tier], [field]: nextValue },
            },
          },
        },
      };
    });
  };

  const handleReset = () => {
    // Azzera solo prezzi, quantità e impostazioni di sessione.
    // I livelli di Mastery e Spec rimangono intatti.
    clearSessionState();
    setState((previous) => ({
      ...createInitialState(),
      settings: {
        ...createInitialState().settings,
        masteryLevel: previous.settings.masteryLevel,
        specLevels: { ...previous.settings.specLevels },
      },
    }));
    setResetOpen(false);
  };

  const handleResetMasteries = () => {
    if (!window.confirm('Sei sicuro? Verranno azzerati tutti i livelli di Mastery e Spec per questa risorsa. Questa operazione non può essere annullata.')) return;
    // Azzera solo la risorsa attiva nella chiave permanente.
    clearMasteriesState();
    setState((previous) => ({
      ...previous,
      settings: {
        ...previous.settings,
        masteryLevel: 0,
        specLevels: { ...createInitialState().settings.specLevels },
      },
    }));
  };

  const taxPercent = bonus.totalSellTaxRate * 100;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#07090d] text-slate-100">
      {/* Sfondo decorativo */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-48 left-1/2 h-[560px] w-[1100px] -translate-x-1/2 rounded-full bg-amber-500/[0.07] blur-[130px]" />
        <div className="absolute -right-40 top-1/4 h-[420px] w-[420px] rounded-full bg-sky-500/[0.05] blur-[110px]" />
        <div className="absolute -left-40 top-2/3 h-[380px] w-[380px] rounded-full bg-violet-500/[0.04] blur-[110px]" />
        <div className="app-grid-bg absolute inset-0" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1500px] flex-col px-4 pb-8 pt-5 sm:px-6 sm:pt-7 lg:px-8">
        {/* Intestazione */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-amber-200/40 bg-gradient-to-br from-amber-300 via-amber-400 to-orange-600 text-slate-950 shadow-[0_14px_40px_-14px_rgba(245,158,11,0.75)]">
              <Anvil size={25} strokeWidth={2.2} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[22px] font-bold leading-none tracking-tight text-white sm:text-2xl">
                  Calcolatore di raffinazione
                </h1>
                <span className="rounded-full border border-amber-300/25 bg-amber-300/[0.08] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.16em] text-amber-300">
                  Albion Online
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-400 sm:text-sm">
                Redditività della raffinazione, dalle materie prime raccolte ai
                prodotti raffinati.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span
              className="hidden items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2.5 text-[11px] text-slate-500 lg:inline-flex"
              title="Ogni modifica viene salvata automaticamente nel localStorage del browser."
            >
              <HardDriveDownload size={13} className="text-emerald-400" />
              Salvataggio automatico
            </span>
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-3.5 py-2.5 text-xs font-semibold text-rose-300 transition-colors hover:border-rose-400/40 hover:bg-rose-400/[0.12] hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#07090d]"
            >
              <RotateCcw size={14} strokeWidth={2.3} />
              Azzera prezzi e inventario
            </button>
          </div>
        </header>

        {/* Contenuto principale */}
        <main className="mt-5 flex flex-1 flex-col gap-4 sm:mt-6">
          <SettingsPanel
            settings={settings}
            resource={resource}
            bonus={bonus}
            onChange={handleSettingsChange}
          />

          {!isMarketTab ? (
            <SummaryCards
              summary={summary}
              calculations={calculations}
              resource={resource}
            />
          ) : null}

          <ViewTabs
            activeTab={settings.activeTab}
            onChange={(activeTab) => handleSettingsChange({ activeTab })}
          />

          <div
            id="analysis-panel"
            role="tabpanel"
            aria-labelledby={`analysis-tab-${settings.activeTab}`}
            className="flex flex-col gap-4"
          >
            {isMarketTab ? (
              <MarketTable
                calculations={marketCalculations}
                resource={resource}
                enchantment={settings.enchantment}
                bonus={bonus}
                targetProfitPercent={settings.targetProfitPercent}
                onInputChange={handleInputChange}
              />
            ) : (
              <>
                <RefiningTable
                  calculations={calculations}
                  resource={resource}
                  enchantment={settings.enchantment}
                  bonus={bonus}
                  useFocus={settings.useFocus}
                  onInputChange={handleInputChange}
                />

                <BatchSummaryCard
                  summary={batchSummary}
                  resource={resource}
                  enchantment={settings.enchantment}
                  useFocus={settings.useFocus}
                  taxPercent={taxPercent}
                />
              </>
            )}
          </div>
        </main>

        {/* Footer */}
        <footer className="mt-8 flex flex-col gap-1.5 border-t border-white/[0.05] pt-5 text-[11px] leading-relaxed text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Strumento non ufficiale per Albion Online. I risultati sono stime
            basate sui prezzi inseriti.
          </p>
          <p className="inline-flex items-center gap-1.5">
            <HardDriveDownload size={12} />
            Dati salvati solo in questo browser
          </p>
        </footer>
      </div>

      {/* Finestra di conferma reset */}
      {resetOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Chiudi finestra di conferma"
            onClick={() => setResetOpen(false)}
            className="animate-backdrop-in absolute inset-0 cursor-default bg-black/70 backdrop-blur-sm"
          />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="reset-dialog-title"
            aria-describedby="reset-dialog-description"
            className="animate-modal-in relative w-full max-w-md rounded-2xl border border-white/[0.09] bg-[#10151d] p-5 shadow-[0_40px_100px_-20px_rgba(0,0,0,0.9)] sm:p-6"
          >
            <div className="flex items-start gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-rose-400/25 bg-rose-400/10 text-rose-300">
                <TriangleAlert size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <h2
                  id="reset-dialog-title"
                  className="text-base font-bold tracking-tight text-white sm:text-lg"
                >
                  Azzerare prezzi e inventario?
                </h2>
                <p
                  id="reset-dialog-description"
                  className="mt-2 text-sm leading-relaxed text-slate-400"
                >
                  Verranno eliminati tutti i prezzi di mercato e le quantità
                  gatherate in inventario. I livelli di Mastery e Spec rimarranno
                  intatti. L'operazione non può essere annullata.
                </p>
              </div>
              <button
                type="button"
                aria-label="Chiudi"
                onClick={() => setResetOpen(false)}
                className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-white/[0.06] hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                autoFocus
                onClick={() => setResetOpen(false)}
                className="inline-flex items-center justify-center rounded-xl border border-white/[0.09] bg-white/[0.03] px-4 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => { handleResetMasteries(); setResetOpen(false); }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-orange-400/30 bg-orange-500/10 px-4 py-2.5 text-sm font-semibold text-orange-300 transition-colors hover:bg-orange-500/20 hover:text-orange-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/60"
                title="Azzera solo i livelli di Mastery e Spec"
              >
                <RotateCcw size={14} />
                Reset Masterie
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/90 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_12px_30px_-14px_rgba(244,63,94,0.9)] transition-colors hover:bg-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#10151d]"
              >
                <Trash2 size={15} />
                Azzera prezzi e inventario
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
