import {
  Banknote,
  ChartColumn,
  Info,
  Scale,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { FOCUS_CAP, type Enchantment, type ResourceDefinition } from '../data/recipes';
import type { BatchSummary } from '../utils/calculations';
import {
  formatFlexiblePercent,
  formatFocus,
  formatNumber,
  formatSignedRate,
  formatSignedSilver,
  formatSilver,
} from '../utils/format';

interface BatchSummaryCardProps {
  summary: BatchSummary;
  resource: ResourceDefinition;
  enchantment: Enchantment;
  useFocus: boolean;
  /** Tassa di vendita totale in punti percentuali (es. 6,5 per 6,5%). */
  taxPercent: number;
}

function MetricTile({
  icon: Icon,
  label,
  value,
  sub,
  valueClass = 'text-white',
  iconColor = '#94a3b8',
  title,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  sub: string;
  valueClass?: string;
  iconColor?: string;
  title?: string;
}) {
  return (
    <div
      title={title}
      className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-bold uppercase leading-snug tracking-[0.14em] text-slate-500">
          {label}
        </p>
        <span
          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border"
          style={{
            borderColor: `${iconColor}30`,
            backgroundColor: `${iconColor}12`,
            color: iconColor,
          }}
        >
          <Icon size={14} strokeWidth={2.2} />
        </span>
      </div>
      <div
        className={`mt-3 text-xl font-bold leading-none tracking-tight tabular-nums sm:text-[22px] ${valueClass}`}
      >
        {value}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-slate-500">{sub}</p>
    </div>
  );
}

export function BatchSummaryCard({
  summary,
  resource,
  enchantment,
  useFocus,
  taxPercent,
}: BatchSummaryCardProps) {
  const hasActive = summary.activeCount > 0;
  const taxLabel = formatFlexiblePercent(taxPercent);
  const profitThreshold = 0.005;
  const profitPositive = summary.totalNetProfit > profitThreshold;
  const profitNegative = summary.totalNetProfit < -profitThreshold;
  const profitValueClass = !hasActive
    ? 'text-slate-600'
    : profitNegative
      ? 'text-rose-300'
      : profitPositive
        ? 'text-emerald-300'
        : 'text-slate-200';
  const profitIconColor = profitNegative
    ? '#fb7185'
    : profitPositive
      ? '#34d399'
      : '#94a3b8';
  const ProfitIcon = profitNegative
    ? TrendingDown
    : profitPositive
      ? TrendingUp
      : Wallet;

  const average = summary.averageSilverPerFocus;
  const averageClass =
    average === null
      ? 'text-slate-500'
      : average > 0
        ? 'text-emerald-300'
        : average < 0
          ? 'text-rose-300'
          : 'text-slate-300';

  const focusUtilizationPct = (summary.focusCapUtilization ?? 0) * 100;
  const focusBarWidth = Math.min(100, Math.max(0, focusUtilizationPct));

  return (
    <section
      aria-label="Riepilogo del lotto"
      className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0d1118]/90 shadow-panel backdrop-blur-sm"
    >
      {/* Intestazione */}
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-sky-400/25 bg-sky-400/10 text-sky-300">
            <ChartColumn size={18} strokeWidth={2.1} />
          </span>
          <div>
            <h2 className="text-base font-bold tracking-tight text-white sm:text-lg">
              Riepilogo del lotto
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Totali di ogni tier attivo con grezzi raccolti maggiori di 0 nella
              risorsa e nell'incantamento correnti.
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
          <span className="rounded-lg border border-amber-300/20 bg-amber-300/[0.07] px-2.5 py-1.5 font-mono text-[11px] font-bold text-amber-300">
            .{enchantment}
          </span>
          <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-semibold text-slate-400">
            {summary.activeCount} {summary.activeCount === 1 ? 'tier attivo' : 'tier attivi'}
          </span>
        </div>
      </div>

      {!hasActive ? (
        <div className="px-4 pb-4 sm:px-5 sm:pb-5">
          <div className="flex items-start gap-3 rounded-xl border border-dashed border-white/[0.09] bg-white/[0.015] px-4 py-5 text-xs leading-relaxed text-slate-400 sm:text-sm">
            <Info size={17} className="mt-0.5 shrink-0 text-slate-500" />
            <p>
              Nessun tier attivo. Inserisci sopra una quantità di grezzi raccolti
              per totalizzare investimento, costo opportunità, ricavo raffinati,
              profitto netto e Focus di questo lotto.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3 px-4 pb-4 sm:px-5 sm:pb-5">
          {summary.incompleteCount > 0 ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3.5 py-3 text-[11px] leading-relaxed text-amber-200/80"
            >
              <TriangleAlert size={15} className="mt-0.5 shrink-0 text-amber-300" />
              <p>
                <span className="font-semibold text-amber-200">
                  {summary.incompleteCount}{' '}
                  {summary.incompleteCount === 1
                    ? 'tier attivo è incompleto.'
                    : 'tier attivi sono incompleti.'}
                </span>{' '}
                Mancano prezzi o non ci sono abbastanza grezzi per un craft: i
                totali includono tutti i tier con grezzi raccolti maggiori di 0 e
                potrebbero essere incompleti.
              </p>
            </div>
          ) : null}

          {/* Metriche finanziarie */}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricTile
              icon={ShoppingCart}
              label="Investimento totale di tasca propria"
              value={`${formatSilver(summary.totalOutOfPocket)} s`}
              sub="Materiali T-1 da comprare + tasse stazione"
              iconColor="#fbbf24"
              title="Somma di tutti gli acquisti di raffinato del tier inferiore e delle tasse stazione nei tier attivi."
            />
            <MetricTile
              icon={Scale}
              label="Costo opportunità totale (valore grezzo)"
              value={`${formatSilver(summary.totalRawOpportunityCost)} s`}
              sub={`Tutti i grezzi raccolti al netto della tassa vendita ${taxLabel}`}
              iconColor="#38bdf8"
              title="Argento netto che otterresti vendendo direttamente ogni unità di grezzo raccolta, al netto della tassa di vendita."
            />
            <MetricTile
              icon={Banknote}
              label="Ricavo netto totale raffinati"
              value={`${formatSilver(summary.totalNetRefinedRevenue)} s`}
              sub={`Vendita raffinati al netto della tassa vendita ${taxLabel}`}
              iconColor="#34d399"
              title="Argento netto dalla vendita di ogni unità raffinata prodotta, al netto della tassa di vendita."
            />
            <MetricTile
              icon={ProfitIcon}
              label="Profitto netto totale vs. vendita grezza"
              value={`${formatSignedSilver(summary.totalNetProfit)} s`}
              sub="Argento extra netto raffinando invece di vendere il grezzo"
              valueClass={profitValueClass}
              iconColor={profitIconColor}
              title="Ricavo raffinati - investimento di tasca propria - costo opportunità grezzi + valore netto dei grezzi rimasti invenduti. Coincide con la somma del profitto extra di ogni tier."
            />
          </div>

          {/* Pannello Focus */}
          <div
            className={`rounded-xl border p-4 ${
              summary.exceedsFocusCap
                ? 'border-rose-400/30 bg-rose-400/[0.06]'
                : 'border-white/[0.06] bg-white/[0.02]'
            }`}
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${
                    summary.exceedsFocusCap
                      ? 'border-rose-400/30 bg-rose-400/10 text-rose-300'
                      : 'border-violet-400/25 bg-violet-400/10 text-violet-300'
                  }`}
                >
                  <Zap size={17} strokeWidth={2.2} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                      Focus totale richiesto
                    </p>
                    {summary.exceedsFocusCap ? (
                      <span
                        role="status"
                        className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-400/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-rose-200"
                      >
                        <TriangleAlert size={12} />
                        Oltre il limite di 30.000 Focus
                      </span>
                    ) : null}
                  </div>

                  {useFocus ? (
                    <>
                      <div className="mt-2 flex flex-wrap items-baseline gap-x-1.5">
                        <span
                          className={`text-2xl font-bold leading-none tabular-nums ${
                            summary.exceedsFocusCap
                              ? 'text-rose-200'
                              : 'text-violet-200'
                          }`}
                        >
                          {formatFocus(summary.totalFocusRequired)}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          Focus
                        </span>
                      </div>
                      <p className="mt-2 text-[11px] leading-snug text-slate-500">
                        Somma del Focus totale nei {summary.activeCount}{' '}
                        {summary.activeCount === 1 ? 'tier attivo' : 'tier attivi'}.
                        Focus massimo accumulabile: {formatNumber(FOCUS_CAP, 0, 0)}.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="mt-2 text-lg font-semibold text-slate-400">
                        Pianificazione Focus disattivata
                      </p>
                      <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
                        Attiva Usa Focus per calcolare il Focus totale richiesto e
                        l'Argento / Focus medio di questo lotto.
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="w-full rounded-xl border border-white/[0.06] bg-[#080b10]/70 px-4 py-3 lg:w-[300px] lg:shrink-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  Argento / Focus medio
                </p>
                {useFocus ? (
                  average !== null ? (
                    <>
                      <div className="mt-2 flex items-baseline gap-1.5">
                        <span className={`text-xl font-bold tabular-nums ${averageClass}`}>
                          {formatSignedRate(average)}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">
                          s/F
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
                        Profitto netto totale ÷ Focus totale richiesto
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="mt-2 text-xl font-bold text-slate-500">—</p>
                      <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
                        Nessun Focus richiesto per i tier attivi (T2 non ha costo
                        Focus).
                      </p>
                    </>
                  )
                ) : (
                  <>
                    <p className="mt-2 text-xl font-bold text-slate-600">—</p>
                    <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
                      Disponibile quando Usa Focus è attivo.
                    </p>
                  </>
                )}
              </div>
            </div>

            {useFocus ? (
              <div className="mt-4">
                <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  <span>Utilizzo limite Focus</span>
                  <span
                    className={`tabular-nums ${
                      summary.exceedsFocusCap ? 'text-rose-300' : 'text-slate-400'
                    }`}
                  >
                    {formatNumber(focusUtilizationPct, 1)}% di{' '}
                    {formatNumber(FOCUS_CAP, 0, 0)}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Utilizzo limite Focus"
                  aria-valuemin={0}
                  aria-valuemax={FOCUS_CAP}
                  aria-valuenow={Math.min(summary.totalFocusRequired, FOCUS_CAP)}
                  aria-valuetext={`${formatFocus(summary.totalFocusRequired)} di ${formatNumber(FOCUS_CAP, 0, 0)} Focus`}
                  className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]"
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-300 ${
                      summary.exceedsFocusCap ? 'bg-rose-400' : 'bg-violet-400'
                    }`}
                    style={{ width: `${focusBarWidth}%` }}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
