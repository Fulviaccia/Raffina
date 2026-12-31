import {
  Calculator,
  Info,
  Minus,
  Sparkles,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import {
  PRICE_DECIMALS,
  type Enchantment,
  type ResourceDefinition,
  type Tier,
} from '../data/recipes';
import type {
  BonusBreakdown,
  MarketFlipCalculation,
  MarketSignal,
  TierInput,
} from '../utils/calculations';
import {
  formatFlexiblePercent,
  formatNumber,
  formatPercent,
  formatSignedPercent,
  formatSignedSilver,
  formatSilver,
} from '../utils/format';
import { NumericInput } from './NumericInput';

interface MarketTableProps {
  calculations: MarketFlipCalculation[];
  resource: ResourceDefinition;
  enchantment: Enchantment;
  bonus: BonusBreakdown;
  targetProfitPercent: number;
  onInputChange: (tier: Tier, field: keyof TierInput, value: number) => void;
}

type SignalTone = 'optimal' | 'below-target' | 'unprofitable' | 'warning' | 'neutral';

interface SignalView {
  tone: SignalTone;
  label: string;
  amount: string;
  percent: string | null;
  detail: string;
  icon: LucideIcon;
}

interface MarketCell {
  value: string;
  unit: string | null;
  sub: string;
  tone: 'optimal' | 'below-target' | 'unprofitable' | 'neutral' | 'muted';
  /** Testo esplicito "Non redditizio" in rosso quando il prezzo limite è <= 0. */
  unprofitableLabel?: boolean;
}

const SIGNAL_STYLES: Record<
  SignalTone,
  { box: string; label: string; amount: string; percent: string; detail: string; icon: string }
> = {
  optimal: {
    box: 'border-emerald-400/40 bg-emerald-400/[0.10]',
    label: 'text-emerald-300',
    amount: 'text-emerald-300',
    percent: 'text-emerald-300/90',
    detail: 'text-emerald-200/65',
    icon: 'text-emerald-300',
  },
  'below-target': {
    box: 'border-amber-400/30 bg-amber-400/[0.07]',
    label: 'text-amber-300/90',
    amount: 'text-amber-200',
    percent: 'text-amber-200/80',
    detail: 'text-amber-200/60',
    icon: 'text-amber-300',
  },
  unprofitable: {
    box: 'border-rose-400/30 bg-rose-400/[0.08]',
    label: 'text-rose-300/90',
    amount: 'text-rose-300',
    percent: 'text-rose-300/80',
    detail: 'text-rose-200/60',
    icon: 'text-rose-300',
  },
  warning: {
    box: 'border-amber-400/20 bg-amber-400/[0.05]',
    label: 'text-amber-300/85',
    amount: 'text-amber-200/80',
    percent: 'text-amber-200/70',
    detail: 'text-amber-200/60',
    icon: 'text-amber-300',
  },
  neutral: {
    box: 'border-white/[0.08] bg-white/[0.03]',
    label: 'text-slate-400',
    amount: 'text-slate-300',
    percent: 'text-slate-400',
    detail: 'text-slate-500',
    icon: 'text-slate-400',
  },
};

function getValueColor(tone: MarketCell['tone']): string {
  if (tone === 'optimal') return 'text-emerald-300';
  if (tone === 'below-target') return 'text-amber-300';
  if (tone === 'unprofitable') return 'text-rose-300';
  if (tone === 'muted') return 'text-slate-600';
  return 'text-slate-100';
}

function getRecipeText(calc: MarketFlipCalculation): string {
  const raw = calc.rawPerUnit === 1 ? '1 grezzo' : `${calc.rawPerUnit} grezzi`;
  if (calc.lowerTier === null) return `${raw} · nessun T-1`;
  return `${raw} + ${calc.lowerRefinedPerUnit}× T${calc.lowerTier}.${calc.enchantment}`;
}

function isMissing(calc: MarketFlipCalculation): boolean {
  return calc.signal === 'missing-price' || calc.signal === 'idle';
}

function getProfitDisplay(calc: MarketFlipCalculation): MarketCell {
  if (isMissing(calc)) {
    return {
      value: '—',
      unit: null,
      sub: calc.signal === 'idle' ? 'Inserisci i prezzi' : 'Servono prezzi completi',
      tone: 'muted',
    };
  }

  const margin = calc.marginPct !== null ? formatSignedPercent(calc.marginPct, 1) : '—';
  return {
    value: `${formatSignedSilver(calc.unitProfit)} s`,
    unit: null,
    sub: `Margine ${margin} · costo ${formatSilver(calc.totalProductionCost)} s`,
    tone:
      calc.unitProfit > 0.005
        ? 'optimal'
        : calc.unitProfit < -0.005
          ? 'unprofitable'
          : 'neutral',
  };
}

function getLimitCell(
  calc: MarketFlipCalculation,
  kind: 'optimal' | 'max',
  targetLabel: string,
): MarketCell {
  const limit = kind === 'optimal' ? calc.optimalBuyOrderPrice : calc.maxRawBuyPrice;
  const isUnprofitable =
    kind === 'optimal'
      ? calc.isOptimalPriceUnprofitable
      : calc.isMaxPriceUnprofitable;

  if (isMissing(calc)) {
    return {
      value: '—',
      unit: null,
      sub: calc.signal === 'idle' ? 'In attesa di prezzi' : 'Dati incompleti',
      tone: 'muted',
    };
  }

  // Prezzo limite <= 0: mostrato esplicitamente in rosso come "Non redditizio".
  if (isUnprofitable) {
    return {
      value: 'Non redditizio',
      unit: null,
      sub:
        kind === 'optimal'
          ? `Target ${targetLabel} non raggiungibile`
          : 'Nessun margine di break-even',
      tone: 'unprofitable',
      unprofitableLabel: true,
    };
  }

  const tone: MarketCell['tone'] =
    calc.signal === 'optimal'
      ? 'optimal'
      : calc.signal === 'below-target'
        ? 'below-target'
        : calc.signal === 'unprofitable'
          ? 'unprofitable'
          : 'neutral';

  return {
    value: formatSilver(limit),
    unit: 's',
    sub:
      kind === 'optimal'
        ? calc.signal === 'optimal'
          ? `Target ${targetLabel} raggiunto`
          : `Target ${targetLabel} non raggiunto`
        : 'Break-even · profitto 0%',
    tone,
  };
}

function getSignalView(
  calc: MarketFlipCalculation,
  resource: ResourceDefinition,
  targetLabel: string,
): SignalView {
  const refinedName = resource.refinedName.toLowerCase();
  const lowerTierName =
    calc.lowerTier !== null
      ? `${refinedName} T${calc.lowerTier}.${calc.enchantment}`
      : '';

  const missingLabels = calc.missingPrices.map((missing) => {
    if (missing === 'rawPrice') return 'prezzo grezzo';
    if (missing === 'refinedPrice') return `prezzo ${refinedName}`;
    return `prezzo ${lowerTierName}`;
  });

  const margin = calc.marginPct !== null ? formatSignedPercent(calc.marginPct, 1) : null;

  switch (calc.signal as MarketSignal) {
    case 'idle':
      return {
        tone: 'neutral',
        label: 'In attesa di dati',
        amount: '—',
        percent: null,
        detail: 'Inserisci prezzo grezzo e prezzo raffinato',
        icon: Minus,
      };
    case 'missing-price':
      return {
        tone: 'warning',
        label: 'Dati mancanti',
        amount: '—',
        percent: null,
        detail: `Mancano: ${missingLabels.join(', ') || 'prezzi di mercato'}.`,
        icon: TriangleAlert,
      };
    case 'optimal':
      return {
        tone: 'optimal',
        label: 'Ottimo affare',
        amount: `${formatSignedSilver(calc.unitProfit)} s`,
        percent: margin,
        detail: `Grezzo ≤ Buy Order ottimale (target ${targetLabel})`,
        icon: Sparkles,
      };
    case 'below-target':
      return {
        tone: 'below-target',
        label: 'In profitto, sotto target',
        amount: `${formatSignedSilver(calc.unitProfit)} s`,
        percent: margin,
        detail: `Grezzo tra Buy Order ottimale e break-even`,
        icon: TrendingUp,
      };
    case 'unprofitable':
      return {
        tone: 'unprofitable',
        label: 'Non redditizio',
        amount: `${formatSignedSilver(calc.unitProfit)} s`,
        percent: margin,
        detail: `Grezzo oltre il prezzo massimo di break-even`,
        icon: TrendingDown,
      };
  }
}

function TierBadge({
  tier,
  enchantment,
  color,
  size = 'md',
}: {
  tier: Tier;
  enchantment: Enchantment;
  color: string;
  size?: 'md' | 'sm';
}) {
  const dimensions = size === 'md' ? 'h-9 w-9 rounded-[10px]' : 'h-8 w-8 rounded-[9px]';
  return (
    <span
      className={`flex ${dimensions} shrink-0 flex-col items-center justify-center border font-mono`}
      style={{
        borderColor: `${color}40`,
        backgroundColor: `${color}14`,
        color,
      }}
    >
      <span className="text-[11px] font-bold leading-none">T{tier}</span>
      <span className="mt-0.5 text-[8px] font-semibold leading-none opacity-75">
        .{enchantment}
      </span>
    </span>
  );
}

function MarketCellView({ cell }: { cell: MarketCell }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
        <span
          className={`${
            cell.unprofitableLabel ? 'text-[13px] font-bold' : 'text-sm font-semibold'
          } tabular-nums ${getValueColor(cell.tone)}`}
        >
          {cell.value}
        </span>
        {cell.unit ? (
          <span className="text-[10px] font-medium text-slate-500">{cell.unit}</span>
        ) : null}
      </div>
      <p className="mt-1 text-[10px] leading-snug text-slate-500">{cell.sub}</p>
    </div>
  );
}

function SignalBox({ signal }: { signal: SignalView }) {
  const styles = SIGNAL_STYLES[signal.tone];
  const Icon = signal.icon;

  return (
    <div className={`rounded-xl border px-3 py-2.5 ${styles.box}`}>
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[9.5px] font-bold uppercase leading-none tracking-[0.13em] ${styles.label}`}
        >
          {signal.label}
        </span>
        <Icon size={14} strokeWidth={2.4} className={`shrink-0 ${styles.icon}`} />
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
        <span
          className={`text-[15px] font-bold leading-none tabular-nums ${styles.amount}`}
        >
          {signal.amount}
        </span>
        {signal.percent ? (
          <span
            className={`text-[10.5px] font-semibold leading-none tabular-nums ${styles.percent}`}
          >
            {signal.percent}
          </span>
        ) : null}
      </div>
      <p className={`mt-1.5 text-[10px] leading-snug ${styles.detail}`}>
        {signal.detail}
      </p>
    </div>
  );
}

function MobileStat({
  label,
  cell,
  title,
  className = '',
}: {
  label: string;
  cell: MarketCell;
  title?: string;
  className?: string;
}) {
  return (
    <div
      title={title}
      className={`min-w-0 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 ${className}`}
    >
      <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500">
        {label}
      </div>
      <div className="mt-1.5">
        <MarketCellView cell={cell} />
      </div>
    </div>
  );
}

const HEADER_LABEL =
  'block text-[10px] font-bold uppercase leading-tight tracking-[0.13em] text-slate-400';
const HEADER_SUB =
  'mt-1 block text-[10px] font-medium normal-case leading-tight tracking-normal text-slate-600';
const INPUT_LABEL =
  'mb-1.5 flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500';

export function MarketTable({
  calculations,
  resource,
  enchantment,
  bonus,
  targetProfitPercent,
  onInputChange,
}: MarketTableProps) {
  const taxLabel = formatFlexiblePercent(bonus.totalSellTaxRate * 100);
  const buyMultiplier = formatNumber(bonus.buyOrderMultiplier, 3);
  const targetLabel = formatFlexiblePercent(targetProfitPercent);
  const netAfterRrr = formatPercent((1 - bonus.rrr) * 100, 2);

  return (
    <section
      aria-label="Tabella market flipping"
      className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0d1118]/90 shadow-panel backdrop-blur-sm"
    >
      {/* Intestazione tabella */}
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-center gap-3">
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border"
            style={{
              borderColor: `${resource.color}35`,
              backgroundColor: `${resource.color}12`,
              color: resource.color,
            }}
          >
            <Calculator size={18} strokeWidth={2.1} />
          </span>
          <div>
            <h2 className="text-base font-bold tracking-tight text-white sm:text-lg">
              Market Flipping · Acquisto completo
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Valuta 1 unità raffinata comprando tutti i materiali al mercato e calcola i prezzi limite del grezzo.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold"
            style={{
              borderColor: `${resource.color}30`,
              backgroundColor: `${resource.color}0f`,
              color: resource.color,
            }}
          >
            <resource.icon size={13} strokeWidth={2.2} />
            {resource.label} · {resource.refinedName}
          </span>
          <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-semibold text-slate-400">
            T2 → T8
          </span>
          <span className="rounded-lg border border-amber-300/20 bg-amber-300/[0.07] px-2.5 py-1.5 font-mono text-[11px] font-bold text-amber-300">
            .{enchantment}
          </span>
        </div>
      </div>

      <div className="px-4 pb-4 sm:px-5 sm:pb-5">
        <div className="flex items-start gap-2.5 rounded-xl border border-sky-400/15 bg-sky-400/[0.05] px-3.5 py-3 text-[11px] leading-relaxed text-slate-400 sm:text-xs">
          <Info size={15} className="mt-0.5 shrink-0 text-sky-400" />
          <p>
            <span className="font-semibold text-slate-200">Come funziona:</span>{' '}
            ogni riga valuta 1 unità raffinata acquistando tutto al mercato. Costo
            materiali lordo = (prezzo grezzo × rapporto grezzo + prezzo raffinato
            T-1 × rapporto T-1) × {buyMultiplier} (Buy Order); dopo i resi RRR il
            costo netto è ×{netAfterRrr}. Si aggiunge la tassa stazione. Il ricavo
            netto è prezzo raffinato × (1 - {taxLabel}). Il{' '}
            <span className="font-semibold text-slate-300">prezzo massimo grezzo</span>{' '}
            è il tetto di break-even; il{' '}
            <span className="font-semibold text-slate-300">Buy Order ottimale</span>{' '}
            è il prezzo per ottenere il margine target del {targetLabel}. Il prezzo
            del raffinato T-1 si inserisce nella riga del tier inferiore.
          </p>
        </div>
      </div>

      {/* Vista desktop / tablet largo */}
      <div className="hidden border-t border-white/[0.06] xl:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1190px] border-collapse text-left">
            <colgroup>
              <col className="w-[150px]" />
              <col className="w-[116px]" />
              <col className="w-[116px]" />
              <col className="w-[188px]" />
              <col className="w-[168px]" />
              <col className="w-[168px]" />
              <col className="w-[226px]" />
            </colgroup>
            <thead>
              <tr className="bg-[#0a0e14]">
                <th scope="col" className="py-3.5 pl-5 pr-3 align-bottom">
                  <span className={HEADER_LABEL}>Tier</span>
                  <span className={HEADER_SUB}>T2 → T8</span>
                </th>
                <th scope="col" className="px-3 py-3.5 align-bottom">
                  <span className={HEADER_LABEL}>Prezzo grezzo</span>
                  <span className={HEADER_SUB}>{resource.rawName} · argento</span>
                </th>
                <th scope="col" className="px-3 py-3.5 align-bottom">
                  <span className={HEADER_LABEL}>Prezzo raffinato</span>
                  <span className={HEADER_SUB}>{resource.refinedName} · argento</span>
                </th>
                <th
                  scope="col"
                  className="px-3 py-3.5 align-bottom"
                  title="Profitto unitario acquistando tutto al mercato: ricavo netto - costo totale di produzione (materiali netti RRR + tassa stazione)."
                >
                  <span className={HEADER_LABEL}>Profitto unitario Full-Buy (%)</span>
                  <span className={HEADER_SUB}>1 unità · margine reale</span>
                </th>
                <th
                  scope="col"
                  className="px-3 py-3.5 align-bottom"
                  title="Prezzo massimo del grezzo per ottenere il margine di profitto target."
                >
                  <span className={HEADER_LABEL}>Buy Order ottimale (Target %)</span>
                  <span className={HEADER_SUB}>Prezzo target {targetLabel}</span>
                </th>
                <th
                  scope="col"
                  className="px-3 py-3.5 align-bottom"
                  title="Prezzo massimo assoluto del grezzo oltre il quale si va in perdita (profitto 0%)."
                >
                  <span className={HEADER_LABEL}>Prezzo massimo grezzo (Break-Even)</span>
                  <span className={HEADER_SUB}>Tetto a profitto 0%</span>
                </th>
                <th scope="col" className="py-3.5 pl-3 pr-5 align-bottom">
                  <span className={HEADER_LABEL}>Segnale</span>
                  <span className={HEADER_SUB}>Confronto col prezzo inserito</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {calculations.map((calc) => {
                const profit = getProfitDisplay(calc);
                const optimal = getLimitCell(calc, 'optimal', targetLabel);
                const max = getLimitCell(calc, 'max', targetLabel);
                const signal = getSignalView(calc, resource, targetLabel);
                const tierLabel = `T${calc.tier}.${calc.enchantment}`;

                return (
                  <tr
                    key={calc.tier}
                    className="align-middle transition-colors hover:bg-white/[0.012]"
                  >
                    <td
                      className="py-3.5 pl-5 pr-3"
                      title={`Ricetta: ${getRecipeText(calc)}`}
                    >
                      <div className="flex items-center gap-2.5">
                        <TierBadge
                          tier={calc.tier}
                          enchantment={calc.enchantment}
                          color={resource.color}
                        />
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold leading-tight text-slate-100">
                            Tier {calc.tier}
                          </div>
                          <div className="mt-0.5 truncate text-[10px] leading-tight text-slate-500">
                            → {resource.refinedName}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3.5">
                      <NumericInput
                        value={calc.rawPrice}
                        onChange={(value) =>
                          onInputChange(calc.tier, 'rawPrice', value)
                        }
                        ariaLabel={`Prezzo grezzo ${resource.rawName} ${tierLabel}`}
                        suffix="s"
                        maxDecimals={PRICE_DECIMALS}
                      />
                    </td>

                    <td className="px-3 py-3.5">
                      <NumericInput
                        value={calc.refinedPrice}
                        onChange={(value) =>
                          onInputChange(calc.tier, 'refinedPrice', value)
                        }
                        ariaLabel={`Prezzo raffinato ${resource.refinedName} ${tierLabel}`}
                        suffix="s"
                        maxDecimals={PRICE_DECIMALS}
                      />
                    </td>

                    <td
                      className="px-3 py-3.5"
                      title="Profitto unitario Full-Buy e margine reale sul costo totale di produzione"
                    >
                      <MarketCellView cell={profit} />
                    </td>

                    <td
                      className="px-3 py-3.5"
                      title="Prezzo massimo del grezzo per ottenere il margine di profitto target"
                    >
                      <MarketCellView cell={optimal} />
                    </td>

                    <td
                      className="px-3 py-3.5"
                      title="Prezzo massimo assoluto del grezzo per il break-even"
                    >
                      <MarketCellView cell={max} />
                    </td>

                    <td className="py-3 pl-3 pr-5">
                      <SignalBox signal={signal} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Vista mobile / tablet: card impilate */}
      <div className="space-y-3 border-t border-white/[0.06] p-4 sm:p-5 xl:hidden">
        {calculations.map((calc) => {
          const profit = getProfitDisplay(calc);
          const optimal = getLimitCell(calc, 'optimal', targetLabel);
          const max = getLimitCell(calc, 'max', targetLabel);
          const signal = getSignalView(calc, resource, targetLabel);
          const tierLabel = `T${calc.tier}.${calc.enchantment}`;

          return (
            <article
              key={calc.tier}
              className="rounded-2xl border border-white/[0.07] bg-[#0a0e14]/80 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <TierBadge
                    tier={calc.tier}
                    enchantment={calc.enchantment}
                    color={resource.color}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold leading-tight text-slate-100">
                      Tier {calc.tier}
                      <span className="ml-1.5 text-[11px] font-medium text-slate-500">
                        {resource.rawName} → {resource.refinedName}
                      </span>
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {getRecipeText(calc)}
                    </p>
                  </div>
                </div>
                <span className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-2 py-1 font-mono text-[10px] font-bold text-slate-400">
                  {tierLabel}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="block">
                  <span className={INPUT_LABEL}>
                    <span>Prezzo grezzo</span>
                    <span className="font-medium normal-case tracking-normal text-slate-600">
                      argento
                    </span>
                  </span>
                  <NumericInput
                    value={calc.rawPrice}
                    onChange={(value) =>
                      onInputChange(calc.tier, 'rawPrice', value)
                    }
                    ariaLabel={`Prezzo grezzo ${resource.rawName} ${tierLabel}`}
                    suffix="s"
                    maxDecimals={PRICE_DECIMALS}
                  />
                </label>

                <label className="block">
                  <span className={INPUT_LABEL}>
                    <span>Prezzo raffinato</span>
                    <span className="font-medium normal-case tracking-normal text-slate-600">
                      argento
                    </span>
                  </span>
                  <NumericInput
                    value={calc.refinedPrice}
                    onChange={(value) =>
                      onInputChange(calc.tier, 'refinedPrice', value)
                    }
                    ariaLabel={`Prezzo raffinato ${resource.refinedName} ${tierLabel}`}
                    suffix="s"
                    maxDecimals={PRICE_DECIMALS}
                  />
                </label>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <MobileStat
                  label="Profitto unitario Full-Buy (%)"
                  cell={profit}
                  title="Profitto unitario Full-Buy e margine reale sul costo totale di produzione"
                />
                <MobileStat
                  label="Buy Order ottimale (Target %)"
                  cell={optimal}
                  title="Prezzo massimo del grezzo per ottenere il margine di profitto target"
                />
                <MobileStat
                  label="Prezzo massimo grezzo (Break-Even)"
                  cell={max}
                  title="Prezzo massimo assoluto del grezzo per il break-even"
                  className="sm:col-span-2"
                />
              </div>

              <div className="mt-3">
                <SignalBox signal={signal} />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
