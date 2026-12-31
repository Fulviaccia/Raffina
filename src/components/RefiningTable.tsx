import {
  Calculator,
  Info,
  Minus,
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
  TierCalculation,
  TierInput,
} from '../utils/calculations';
import {
  formatFlexiblePercent,
  formatFocus,
  formatNumber,
  formatSignedPercent,
  formatSignedRate,
  formatSignedSilver,
  formatSilver,
} from '../utils/format';
import { NumericInput } from './NumericInput';

interface RefiningTableProps {
  calculations: TierCalculation[];
  resource: ResourceDefinition;
  enchantment: Enchantment;
  bonus: BonusBreakdown;
  useFocus: boolean;
  onInputChange: (tier: Tier, field: keyof TierInput, value: number) => void;
}

type DecisionTone = 'positive' | 'negative' | 'neutral' | 'warning';

interface DecisionView {
  tone: DecisionTone;
  label: string;
  amount: string;
  percent: string | null;
  detail: string;
  icon: LucideIcon;
}

interface CellDisplay {
  value: string;
  unit: string | null;
  sub: string;
  muted: boolean;
  tone?: 'positive' | 'negative';
}

const DECISION_STYLES: Record<
  DecisionTone,
  { box: string; label: string; amount: string; percent: string; detail: string; icon: string }
> = {
  positive: {
    box: 'border-emerald-400/25 bg-emerald-400/[0.07]',
    label: 'text-emerald-300/80',
    amount: 'text-emerald-300',
    percent: 'text-emerald-300/80',
    detail: 'text-emerald-200/55',
    icon: 'text-emerald-300',
  },
  negative: {
    box: 'border-rose-400/25 bg-rose-400/[0.07]',
    label: 'text-rose-300/80',
    amount: 'text-rose-300',
    percent: 'text-rose-300/80',
    detail: 'text-rose-200/55',
    icon: 'text-rose-300',
  },
  neutral: {
    box: 'border-white/[0.08] bg-white/[0.03]',
    label: 'text-slate-400',
    amount: 'text-slate-300',
    percent: 'text-slate-400',
    detail: 'text-slate-500',
    icon: 'text-slate-400',
  },
  warning: {
    box: 'border-amber-400/20 bg-amber-400/[0.05]',
    label: 'text-amber-300/85',
    amount: 'text-amber-200/80',
    percent: 'text-amber-200/70',
    detail: 'text-amber-200/60',
    icon: 'text-amber-300',
  },
};

/* -------------------------------------------------------------------------- */
/*                        Testi e visualizzazioni ausiliarie                  */
/* -------------------------------------------------------------------------- */

function getRecipeText(calc: TierCalculation): string {
  const raw = calc.rawPerUnit === 1 ? '1 grezzo' : `${calc.rawPerUnit} grezzi`;
  if (calc.lowerTier === null) return `${raw} · nessun T-1`;
  return `${raw} + ${calc.lowerRefinedPerUnit}× T${calc.lowerTier}.${calc.enchantment}`;
}

function getBuyDisplay(calc: TierCalculation): CellDisplay {
  const producedLabel = `T${calc.tier}.${calc.enchantment}`;

  if (calc.baseUnits <= 0) {
    return {
      value: '—',
      unit: null,
      sub:
        calc.rawQuantity > 0
          ? `Servono almeno ${calc.rawPerUnit} grezzi`
          : 'Nessun craft',
      muted: true,
    };
  }

  if (calc.lowerTier === null) {
    return {
      value: '0',
      unit: 'nessun T-1',
      sub: `Resa: ${formatNumber(calc.unitsProduced, 0, 0)} ${producedLabel}`,
      muted: false,
    };
  }

  return {
    value: formatNumber(calc.lowerRefinedToBuy, 0, 0),
    unit: `T${calc.lowerTier}.${calc.enchantment}`,
    sub: `Resa: ${formatNumber(calc.unitsProduced, 0, 0)} ${producedLabel}`,
    muted: false,
  };
}

function getCostDisplay(calc: TierCalculation): CellDisplay {
  if (calc.unitsProduced <= 0) {
    return { value: '—', unit: null, sub: 'Nessun craft', muted: true };
  }

  return {
    value: formatSilver(calc.totalCraftCost),
    unit: 's',
    sub: `T-1 ${formatSilver(calc.lowerRefinedCost)} · Stazione ${formatSilver(calc.stationFeeTotal)}`,
    muted: false,
  };
}

function getRevenueDisplay(calc: TierCalculation, taxLabel: string): CellDisplay {
  if (calc.unitsProduced <= 0) {
    return { value: '—', unit: null, sub: 'Nessuna vendita', muted: true };
  }

  return {
    value: formatSilver(calc.refinedRevenueNet),
    unit: 's',
    sub: `Lordo ${formatSilver(calc.grossRefinedRevenue)} - ${taxLabel}`,
    muted: false,
  };
}

function getFocusDisplay(calc: TierCalculation): CellDisplay {
  if (calc.rawQuantity <= 0) {
    return { value: '—', unit: null, sub: 'Nessun grezzo raccolto', muted: true };
  }
  if (calc.baseUnits <= 0) {
    return { value: '—', unit: null, sub: 'Nessun craft', muted: true };
  }
  if (calc.tier === 2 || calc.actualFocusCost <= 0) {
    return {
      value: '0',
      unit: 'Focus',
      sub: 'T2 non ha costo Focus',
      muted: false,
    };
  }

  return {
    value: formatFocus(calc.totalFocusNeeded),
    unit: 'Focus',
    sub: `${formatNumber(calc.totalCrafts, 0, 0)} craft × ${formatNumber(calc.actualFocusCost, 2)} Focus`,
    muted: false,
  };
}

function getSilverPerFocusDisplay(calc: TierCalculation): CellDisplay {
  if (calc.rawQuantity <= 0) {
    return { value: '—', unit: null, sub: 'Nessun grezzo raccolto', muted: true };
  }
  if (calc.tier === 2) {
    return { value: '—', unit: null, sub: 'Non applicabile al T2', muted: true };
  }
  if (calc.baseUnits <= 0) {
    return { value: '—', unit: null, sub: 'Nessun craft', muted: true };
  }
  if (calc.status === 'missing-price') {
    return { value: '—', unit: null, sub: 'Servono prezzi completi', muted: true };
  }
  if (calc.totalFocusNeeded <= 0) {
    return { value: '—', unit: null, sub: 'Nessun Focus richiesto', muted: true };
  }
  if (calc.silverPerFocus === null) {
    return { value: '—', unit: null, sub: 'Non disponibile', muted: true };
  }

  return {
    value: formatSignedRate(calc.silverPerFocus),
    unit: 's/F',
    sub: 'Profitto extra / Focus',
    muted: false,
    tone:
      calc.silverPerFocus > 0
        ? 'positive'
        : calc.silverPerFocus < 0
          ? 'negative'
          : undefined,
  };
}

function getDecision(calc: TierCalculation, resource: ResourceDefinition): DecisionView {
  const refinedName = resource.refinedName.toLowerCase();
  const lowerTierName =
    calc.lowerTier !== null
      ? `${refinedName} T${calc.lowerTier}.${calc.enchantment}`
      : '';

  const missingLabels = calc.missingPrices.map((missing) => {
    if (missing === 'rawPrice') return 'prezzo grezzo';
    if (missing === 'refinedPrice') return `prezzo ${refinedName}`;
    return `${lowerTierName} prezzo`;
  });

  switch (calc.status) {
    case 'idle':
      return {
        tone: 'neutral',
        label: 'In attesa di dati',
        amount: '—',
        percent: null,
        detail: 'Inserisci quantità e prezzi per valutare',
        icon: Minus,
      };

    case 'insufficient':
      return {
        tone: 'warning',
        label: 'Grezzi insufficienti',
        amount: '—',
        percent: null,
        detail: `Servono almeno ${calc.rawPerUnit} grezzi per 1 craft`,
        icon: TriangleAlert,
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

    case 'break-even':
      return {
        tone: 'neutral',
        label: 'Break-even',
        amount: `${formatSignedSilver(calc.extraProfit)} s`,
        percent: formatSignedPercent(0, 1),
        detail: 'Raffinare equivale a vendere il grezzo',
        icon: Minus,
      };

    case 'profitable':
      return {
        tone: 'positive',
        label: 'Conviene raffinare',
        amount: `${formatSignedSilver(calc.extraProfit)} s`,
        percent:
          calc.extraProfitPct !== null
            ? formatSignedPercent(calc.extraProfitPct, 1)
            : null,
        detail: `su ${formatSilver(calc.rawOpportunityCost)} s di grezzo netto`,
        icon: TrendingUp,
      };

    case 'unprofitable':
      return {
        tone: 'negative',
        label: 'Meglio vendere il grezzo',
        amount: `${formatSignedSilver(calc.extraProfit)} s`,
        percent:
          calc.extraProfitPct !== null
            ? formatSignedPercent(calc.extraProfitPct, 1)
            : null,
        detail: `su ${formatSilver(calc.rawOpportunityCost)} s di grezzo netto`,
        icon: TrendingDown,
      };
  }
}

/* -------------------------------------------------------------------------- */
/*                             Componenti di riga                             */
/* -------------------------------------------------------------------------- */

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

function DecisionBox({ decision }: { decision: DecisionView }) {
  const styles = DECISION_STYLES[decision.tone];
  const Icon = decision.icon;

  return (
    <div className={`rounded-xl border px-3 py-2.5 ${styles.box}`}>
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[9.5px] font-bold uppercase leading-none tracking-[0.13em] ${styles.label}`}
        >
          {decision.label}
        </span>
        <Icon size={14} strokeWidth={2.4} className={`shrink-0 ${styles.icon}`} />
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
        <span
          className={`text-[15px] font-bold leading-none tabular-nums ${styles.amount}`}
        >
          {decision.amount}
        </span>
        {decision.percent ? (
          <span
            className={`text-[10.5px] font-semibold leading-none tabular-nums ${styles.percent}`}
          >
            {decision.percent}
          </span>
        ) : null}
      </div>
      <p className={`mt-1.5 text-[10px] leading-snug ${styles.detail}`}>
        {decision.detail}
      </p>
    </div>
  );
}

function getValueColor(display: CellDisplay): string {
  if (display.muted) return 'text-slate-600';
  if (display.tone === 'positive') return 'text-emerald-300';
  if (display.tone === 'negative') return 'text-rose-300';
  return 'text-slate-100';
}

function ComputedCell({ display }: { display: CellDisplay }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
        <span
          className={`text-sm font-semibold tabular-nums ${getValueColor(display)}`}
        >
          {display.value}
        </span>
        {display.unit ? (
          <span className="text-[10px] font-medium text-slate-500">
            {display.unit}
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-[10px] leading-snug text-slate-500">{display.sub}</p>
    </div>
  );
}

function MobileStat({
  label,
  display,
  title,
  className = '',
}: {
  label: string;
  display: CellDisplay;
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
      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
        <span
          className={`text-sm font-semibold tabular-nums ${getValueColor(display)}`}
        >
          {display.value}
        </span>
        {display.unit ? (
          <span className="text-[10px] font-medium text-slate-500">
            {display.unit}
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-[10px] leading-snug text-slate-500">{display.sub}</p>
    </div>
  );
}

const HEADER_LABEL =
  'block text-[10px] font-bold uppercase leading-tight tracking-[0.13em] text-slate-400';
const HEADER_SUB =
  'mt-1 block text-[10px] font-medium normal-case leading-tight tracking-normal text-slate-600';
const INPUT_LABEL =
  'mb-1.5 flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500';

/* -------------------------------------------------------------------------- */
/*                               Tabella completa                             */
/* -------------------------------------------------------------------------- */

export function RefiningTable({
  calculations,
  resource,
  enchantment,
  bonus,
  useFocus,
  onInputChange,
}: RefiningTableProps) {
  const taxLabel = formatFlexiblePercent(bonus.totalSellTaxRate * 100);
  const yieldMultiplier = formatNumber(bonus.yieldMultiplier, 2);
  const buyMultiplier = formatNumber(bonus.buyOrderMultiplier, 3);

  return (
    <section
      aria-label="Tabella di raffinazione"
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
              Tabella di raffinazione
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Inserisci i prezzi di mercato e le materie prime che hai già in inventario.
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
            i craft base usano i tuoi grezzi raccolti (arrotondati per difetto) e
            l'RRR aumenta la resa di ×{yieldMultiplier}; il fabbisogno di raffinato
            T-1 resta al valore netto. I costi sono solo raffinato T-1 (con
            eventuale Buy Order ×{buyMultiplier}) + tassa stazione. La tassa di
            vendita totale è {taxLabel}; il prezzo del grezzo misura l'alternativa
            di venderlo direttamente; i grezzi inutilizzati restano tuoi.{' '}
            {useFocus
              ? "Focus totale applica il costo per craft ridotto dall'FCE e Argento / Focus mostra il profitto extra per punto Focus."
              : 'Attiva Usa Focus per mostrare le colonne Focus totale e Argento / Focus.'}{' '}
            Prezzi e quantità sono salvati separatamente per ogni risorsa e
            incantamento.
          </p>
        </div>
      </div>

      {/* Vista desktop / tablet largo */}
      <div className="hidden border-t border-white/[0.06] xl:block">
        <div className="overflow-x-auto">
          <table
            className={`w-full border-collapse text-left ${
              useFocus ? 'min-w-[1340px]' : 'min-w-[1130px]'
            }`}
          >
            <colgroup>
              <col className="w-[150px]" />
              <col className="w-[116px]" />
              <col className="w-[116px]" />
              <col className="w-[112px]" />
              <col className="w-[122px]" />
              <col className="w-[144px]" />
              <col className="w-[144px]" />
              {useFocus ? (
                <>
                  <col className="w-[108px]" />
                  <col className="w-[104px]" />
                </>
              ) : null}
              <col className="w-[214px]" />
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
                <th scope="col" className="px-3 py-3.5 align-bottom">
                  <span className={HEADER_LABEL}>In inventario</span>
                  <span className={HEADER_SUB}>Grezzi raccolti</span>
                </th>
                <th
                  scope="col"
                  className="px-3 py-3.5 align-bottom"
                  title="Raffinato del tier inferiore da comprare. La resa mostra le unità stimate prodotte dopo l'RRR."
                >
                  <span className={HEADER_LABEL}>Da comprare (T-1)</span>
                  <span className={HEADER_SUB}>Raffinato inferiore · resa</span>
                </th>
                <th
                  scope="col"
                  className="px-3 py-3.5 align-bottom"
                  title="Costo del raffinato T-1 (inclusa l'eventuale commissione Buy Order) + tassa stazione totale."
                >
                  <span className={HEADER_LABEL}>Costo craft</span>
                  <span className={HEADER_SUB}>T-1 + stazione</span>
                </th>
                <th
                  scope="col"
                  className="px-3 py-3.5 align-bottom"
                  title="Ricavo dalla vendita dei raffinati al netto della tassa di vendita totale."
                >
                  <span className={HEADER_LABEL}>Ricavo netto</span>
                  <span className={HEADER_SUB}>Vendita raffinati</span>
                </th>
                {useFocus ? (
                  <>
                    <th
                      scope="col"
                      className="px-3 py-3.5 align-bottom"
                      title="Focus totale richiesto: craft totali × costo Focus effettivo per craft dopo la Focus Cost Efficiency."
                    >
                      <span className={HEADER_LABEL}>Focus totale</span>
                      <span className={HEADER_SUB}>Usa Focus attivo</span>
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-3.5 align-bottom"
                      title="Profitto extra rispetto alla vendita del grezzo diviso per il Focus totale richiesto."
                    >
                      <span className={HEADER_LABEL}>Argento / Focus</span>
                      <span className={HEADER_SUB}>Profitto extra per Focus</span>
                    </th>
                  </>
                ) : null}
                <th
                  scope="col"
                  className="py-3.5 pl-3 pr-5 align-bottom"
                  title="Profitto extra netto raffinando invece di vendere il grezzo, al netto della tassa di vendita e del costo opportunità del grezzo."
                >
                  <span className={HEADER_LABEL}>Profitto extra</span>
                  <span className={HEADER_SUB}>vs vendita grezza · netto</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {calculations.map((calc) => {
                const buy = getBuyDisplay(calc);
                const cost = getCostDisplay(calc);
                const revenue = getRevenueDisplay(calc, taxLabel);
                const totalFocus = getFocusDisplay(calc);
                const silverPerFocus = getSilverPerFocusDisplay(calc);
                const decision = getDecision(calc, resource);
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

                    <td className="px-3 py-3.5">
                      <NumericInput
                        value={calc.rawQuantity}
                        onChange={(value) =>
                          onInputChange(calc.tier, 'rawQuantity', value)
                        }
                        ariaLabel={`Quantità ${resource.rawName} ${tierLabel} in inventario`}
                        suffix="pz"
                        integer
                      />
                    </td>

                    <td
                      className="px-3 py-3.5"
                      title="Raffinato del tier inferiore da comprare e resa stimata dopo l'RRR"
                    >
                      <ComputedCell display={buy} />
                    </td>

                    <td
                      className="px-3 py-3.5"
                      title="Costo raffinato T-1 + tassa stazione totale"
                    >
                      <ComputedCell display={cost} />
                    </td>

                    <td
                      className="px-3 py-3.5"
                      title="Ricavo netto dalla vendita dei raffinati dopo la tassa di vendita"
                    >
                      <ComputedCell display={revenue} />
                    </td>

                    {useFocus ? (
                      <>
                        <td
                          className="px-3 py-3.5"
                          title="Focus totale richiesto: craft totali × costo Focus per craft dopo la Focus Cost Efficiency"
                        >
                          <ComputedCell display={totalFocus} />
                        </td>
                        <td
                          className="px-3 py-3.5"
                          title="Profitto extra rispetto alla vendita del grezzo diviso per il Focus totale richiesto"
                        >
                          <ComputedCell display={silverPerFocus} />
                        </td>
                      </>
                    ) : null}

                    <td className="py-3 pl-3 pr-5">
                      <DecisionBox decision={decision} />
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
          const buy = getBuyDisplay(calc);
          const cost = getCostDisplay(calc);
          const revenue = getRevenueDisplay(calc, taxLabel);
          const totalFocus = getFocusDisplay(calc);
          const silverPerFocus = getSilverPerFocusDisplay(calc);
          const decision = getDecision(calc, resource);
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

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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

                <label className="block">
                  <span className={INPUT_LABEL}>
                    <span>In inventario</span>
                    <span className="font-medium normal-case tracking-normal text-slate-600">
                      grezzo
                    </span>
                  </span>
                  <NumericInput
                    value={calc.rawQuantity}
                    onChange={(value) =>
                      onInputChange(calc.tier, 'rawQuantity', value)
                    }
                    ariaLabel={`Quantità ${resource.rawName} ${tierLabel} in inventario`}
                    suffix="pz"
                    integer
                  />
                </label>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <MobileStat
                  label="Da comprare (T-1)"
                  display={buy}
                  title="Raffinato del tier inferiore da comprare e resa stimata dopo l'RRR"
                />
                <MobileStat
                  label="Costo craft totale"
                  display={cost}
                  title="Costo raffinato T-1 + tassa stazione totale"
                />
                <MobileStat
                  label="Ricavo netto vendita"
                  display={revenue}
                  title="Ricavo netto dalla vendita dei raffinati dopo la tassa di vendita"
                  className="col-span-2 sm:col-span-1"
                />
                {useFocus ? (
                  <>
                    <MobileStat
                      label="Focus totale"
                      display={totalFocus}
                      title="Focus totale richiesto: craft totali × costo Focus per craft dopo la Focus Cost Efficiency"
                    />
                    <MobileStat
                      label="Argento / Focus"
                      display={silverPerFocus}
                      title="Profitto extra rispetto alla vendita del grezzo diviso per il Focus totale richiesto"
                    />
                  </>
                ) : null}
              </div>

              <div className="mt-3">
                <DecisionBox decision={decision} />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
