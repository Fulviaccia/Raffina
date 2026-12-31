import { Package, ShoppingCart } from 'lucide-react';
import type { AnalysisTab } from '../utils/storage';

interface ViewTabsProps {
  activeTab: AnalysisTab;
  onChange: (tab: AnalysisTab) => void;
}

const TABS: Array<{
  key: AnalysisTab;
  title: string;
  subtitle: string;
  color: string;
  icon: typeof Package;
}> = [
  {
    key: 'inventory',
    title: '1. Il mio inventario',
    subtitle: 'Modalità raccolta · grezzi già in banca',
    color: '#fbbf24',
    icon: Package,
  },
  {
    key: 'market',
    title: '2. Market Flipping',
    subtitle: 'Acquisto completo al mercato e Buy Order',
    color: '#34d399',
    icon: ShoppingCart,
  },
];

export function ViewTabs({ activeTab, onChange }: ViewTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Seleziona modalità di analisi"
      className="grid gap-2 rounded-2xl border border-white/[0.07] bg-[#0d1118]/90 p-2 shadow-panel backdrop-blur-sm sm:grid-cols-2"
    >
      {TABS.map((tab) => {
        const active = tab.key === activeTab;
        const Icon = tab.icon;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            id={`analysis-tab-${tab.key}`}
            aria-selected={active}
            aria-controls="analysis-panel"
            onClick={() => onChange(tab.key)}
            className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d1118] ${
              active
                ? 'text-white'
                : 'border-white/[0.05] bg-transparent text-slate-400 hover:border-white/10 hover:bg-white/[0.025] hover:text-slate-200'
            }`}
            style={
              active
                ? {
                    borderColor: `${tab.color}70`,
                    backgroundColor: `${tab.color}14`,
                    boxShadow: `0 16px 36px -24px ${tab.color}, inset 0 1px 0 0 ${tab.color}20`,
                  }
                : undefined
            }
          >
            <span
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition-colors"
              style={
                active
                  ? {
                      borderColor: `${tab.color}45`,
                      backgroundColor: `${tab.color}1f`,
                      color: tab.color,
                    }
                  : {
                      borderColor: 'rgba(255,255,255,0.07)',
                      backgroundColor: 'rgba(255,255,255,0.03)',
                      color: '#94a3b8',
                    }
              }
            >
              <Icon size={18} strokeWidth={2.2} />
            </span>
            <span className="min-w-0">
              <span
                className={`block text-[13px] font-semibold leading-tight sm:text-sm ${
                  active ? 'text-white' : 'text-slate-300'
                }`}
              >
                {tab.title}
              </span>
              <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">
                {tab.subtitle}
              </span>
            </span>
            {active ? (
              <span
                className="ml-auto hidden shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] sm:inline"
                style={{
                  borderColor: `${tab.color}40`,
                  color: tab.color,
                  backgroundColor: `${tab.color}12`,
                }}
              >
                Attivo
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
