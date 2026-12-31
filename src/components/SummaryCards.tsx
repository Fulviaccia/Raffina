import {
  Layers,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { ResourceDefinition } from '../data/recipes';
import type {
  PortfolioSummary,
  TierCalculation,
  TierStatus,
} from '../utils/calculations';
import { formatSignedPercent, formatSignedSilver } from '../utils/format';

interface SummaryCardsProps {
  summary: PortfolioSummary;
  calculations: TierCalculation[];
  resource: ResourceDefinition;
}

const STATUS_LABEL: Record<TierStatus, string> = {
  idle: 'nessun grezzo',
  insufficient: 'grezzi insufficienti',
  'missing-price': 'prezzi mancanti',
  profitable: 'conveniente raffinare',
  unprofitable: 'meglio vendere grezzo',
  'break-even': 'break-even',
};

const STATUS_DOT: Record<TierStatus, string> = {
  idle: 'bg-slate-700',
  insufficient: 'bg-amber-400/70',
  'missing-price': 'bg-amber-400/70',
  profitable: 'bg-emerald-400',
  unprofitable: 'bg-rose-400',
  'break-even': 'bg-slate-400',
};

function CardHeader({
  icon: Icon,
  label,
  color,
}: {
  icon: LucideIcon;
  label: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border"
        style={{
          borderColor: `${color}30`,
          backgroundColor: `${color}12`,
          color,
        }}
      >
        <Icon size={15} strokeWidth={2.2} />
      </span>
      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
        {label}
      </span>
    </div>
  );
}

export function SummaryCards({
  summary,
  calculations,
  resource,
}: SummaryCardsProps) {
  const { bestOpportunity: best, evaluatedCount, profitableCount, totalExtraProfit } =
    summary;
  const hasEvaluated = evaluatedCount > 0;
  const totalThreshold = 0.005;
  const totalPositive = totalExtraProfit > totalThreshold;
  const totalNegative = totalExtraProfit < -totalThreshold;
  const totalTone = totalNegative
    ? '#fb7185'
    : totalPositive
      ? '#34d399'
      : '#94a3b8';

  return (
    <section
      aria-label="Riepilogo redditività"
      className="grid gap-3 md:grid-cols-3"
    >
      {/* Migliore opportunità */}
      <article className="rounded-2xl border border-white/[0.07] bg-[#0d1118]/90 p-4 shadow-panel backdrop-blur-sm sm:p-5">
        <CardHeader
          icon={Sparkles}
          label="Migliore opportunità"
          color={best ? '#34d399' : '#94a3b8'}
        />
        <div className="mt-4 flex flex-wrap items-end gap-x-2.5 gap-y-1.5">
          {best ? (
            <>
              <span className="text-2xl font-bold leading-none tracking-tight text-white">
                T{best.tier}
                <span className="text-base font-semibold text-slate-500">
                  .{best.enchantment}
                </span>
              </span>
              <span className="rounded-md border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 font-mono text-xs font-bold text-emerald-300 tabular-nums">
                {formatSignedPercent(best.extraProfitPct ?? 0, 1)}
              </span>
            </>
          ) : (
            <span
              className={`text-2xl font-bold leading-none tracking-tight ${
                hasEvaluated ? 'text-slate-200' : 'text-slate-600'
              }`}
            >
              {hasEvaluated ? 'Nessuna' : '—'}
            </span>
          )}
        </div>
        <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
          {best ? (
            <>
              <span className="font-semibold text-emerald-300">
                {formatSignedSilver(best.extraProfit)} s
              </span>{' '}
              extra raffinando {resource.refinedName.toLowerCase()} T{best.tier}.
              {best.enchantment}
            </>
          ) : hasEvaluated ? (
            'Meglio vendere le materie prime: nessun tier valutato è conveniente.'
          ) : (
            'Inserisci quantità e prezzi per vedere quale tier conviene.'
          )}
        </p>
      </article>

      {/* Extra potenziale */}
      <article className="rounded-2xl border border-white/[0.07] bg-[#0d1118]/90 p-4 shadow-panel backdrop-blur-sm sm:p-5">
        <CardHeader
          icon={totalNegative ? TrendingDown : totalPositive ? TrendingUp : Wallet}
          label="Extra potenziale"
          color={hasEvaluated ? totalTone : '#94a3b8'}
        />
        <div className="mt-4">
          <span
            className="text-2xl font-bold leading-none tracking-tight tabular-nums"
            style={{ color: hasEvaluated ? totalTone : '#475569' }}
          >
            {hasEvaluated ? `${formatSignedSilver(totalExtraProfit)} s` : '—'}
          </span>
        </div>
        <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
          {hasEvaluated ? (
            'Somma dei tier valutati al netto di tassa vendita e costo opportunità dei grezzi.'
          ) : (
            'Qui comparirà il saldo tra raffinare e vendere i grezzi.'
          )}
        </p>
      </article>

      {/* Tier convenienti */}
      <article className="rounded-2xl border border-white/[0.07] bg-[#0d1118]/90 p-4 shadow-panel backdrop-blur-sm sm:p-5">
        <CardHeader icon={Layers} label="Tier convenienti" color="#38bdf8" />
        <div className="mt-4 flex items-baseline gap-1.5">
          {hasEvaluated ? (
            <>
              <span className="text-3xl font-bold leading-none tracking-tight text-white tabular-nums">
                {profitableCount}
              </span>
              <span className="text-lg font-semibold text-slate-500 tabular-nums">
                / {evaluatedCount}
              </span>
            </>
          ) : (
            <span className="text-2xl font-bold leading-none tracking-tight text-slate-600">
              —
            </span>
          )}
        </div>
        <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
          {hasEvaluated
            ? 'Tier valutati in cui raffinare batte la vendita diretta dei grezzi.'
            : 'Nessun tier valutato: servono quantità e prezzi completi.'}
        </p>
        <div className="mt-3.5 flex items-center gap-1.5">
          {calculations.map((entry) => {
            const statusLabel = `T${entry.tier}.${entry.enchantment}: ${
              STATUS_LABEL[entry.status]
            }`;
            return (
              <span
                key={entry.tier}
                role="img"
                aria-label={statusLabel}
                title={statusLabel}
                className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${STATUS_DOT[entry.status]}`}
              />
            );
          })}
        </div>
      </article>
    </section>
  );
}
