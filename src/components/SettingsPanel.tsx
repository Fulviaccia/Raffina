import { useState } from 'react';
import {
  Banknote,
  CalendarDays,
  ChevronDown,
  Coins,
  Gem,
  GraduationCap,
  Landmark,
  Package,
  ShoppingCart,
  Sparkles,
  Target,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  DAILY_BONUS_PRESETS,
  ENCHANTMENTS,
  MASTERY_LEVEL_CAP,
  RESOURCES,
  SPEC_LEVEL_CAP,
  SPEC_TIERS,
  TIERS,
  type ResourceDefinition,
  type SpecTier,
} from '../data/recipes';
import {
  calculateFocusCostEfficiency,
  type BonusBreakdown,
} from '../utils/calculations';
import {
  formatFlexiblePercent,
  formatNumber,
  formatPercent,
} from '../utils/format';
import type { AppSettings } from '../utils/storage';
import { NumericInput } from './NumericInput';
import { TradeRouteHelper } from './TradeRouteHelper';

interface SettingsPanelProps {
  settings: AppSettings;
  resource: ResourceDefinition;
  bonus: BonusBreakdown;
  onChange: (patch: Partial<AppSettings>) => void;
}

const RRR_RADIUS = 38;
const RRR_CIRCUMFERENCE = 2 * Math.PI * RRR_RADIUS;

function clampLevel(value: number, cap: number): number {
  return Math.min(cap, Math.max(0, Math.floor(value)));
}

function BonusChip({
  label,
  value,
  color,
  active,
}: {
  label: string;
  value: number;
  color: string;
  active: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
        active
          ? 'border-white/[0.08] bg-white/[0.04] text-slate-200'
          : 'border-white/[0.05] bg-transparent text-slate-500'
      }`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: active ? color : '#475569' }}
      />
      <span>{label}</span>
      <span
        className="font-mono text-[11px] font-semibold tabular-nums"
        style={{ color: active ? color : '#64748b' }}
      >
        +{formatFlexiblePercent(value * 100)}
      </span>
    </span>
  );
}

function ToggleCard({
  icon: Icon,
  label,
  description,
  checked,
  onChange,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  tone: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="flex min-h-[108px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-200 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d1118]"
      style={
        checked
          ? { borderColor: `${tone}55`, backgroundColor: `${tone}0f` }
          : {
              borderColor: 'rgba(255,255,255,0.07)',
              backgroundColor: 'rgba(255,255,255,0.02)',
            }
      }
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors"
          style={{
            backgroundColor: checked ? `${tone}1f` : 'rgba(255,255,255,0.04)',
            color: checked ? tone : '#94a3b8',
          }}
        >
          <Icon size={15} strokeWidth={2.3} />
        </span>
        <span className="min-w-0">
          <span className="block text-[13px] font-semibold leading-snug text-slate-100">
            {label}
          </span>
          <span className="mt-0.5 block text-[11px] leading-snug text-slate-400">
            {description}
          </span>
        </span>
      </span>

      <span className="flex shrink-0 flex-col items-center gap-1.5">
        <span
          aria-hidden="true"
          className="relative h-5 w-9 rounded-full transition-colors duration-200"
          style={{ backgroundColor: checked ? tone : '#334155' }}
        >
          <span
            className={`absolute top-0.5 h-4 w-4 rounded-full shadow-sm transition-transform duration-200 ${
              checked ? 'translate-x-[18px]' : 'translate-x-0.5'
            }`}
            style={{ backgroundColor: checked ? '#0b0e13' : '#ffffff' }}
          />
        </span>
        <span
          className="text-[9px] font-bold uppercase leading-none tracking-[0.18em]"
          style={{ color: checked ? tone : '#64748b' }}
        >
          {checked ? 'Sì' : 'No'}
        </span>
      </span>
    </button>
  );
}

function LevelField({
  label,
  hint,
  value,
  onChange,
  ariaLabel,
}: {
  label: string;
  hint: string;
  value: number;
  onChange: (value: number) => void;
  ariaLabel: string;
}) {
  return (
    <label className="block rounded-xl border border-white/[0.06] bg-[#080b10] px-3 py-2.5">
      <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
        {label}
      </span>
      <span className="mt-1.5 block">
        <NumericInput
          value={value}
          onChange={onChange}
          ariaLabel={ariaLabel}
          suffix={`/${MASTERY_LEVEL_CAP}`}
          integer
          maxDecimals={0}
          step={1}
        />
      </span>
      <span className="mt-1.5 block text-[10px] leading-snug text-slate-500">
        {hint}
      </span>
    </label>
  );
}

export function SettingsPanel({
  settings,
  resource,
  bonus,
  onChange,
}: SettingsPanelProps) {
  const [masteriesOpen, setMasteriesOpen] = useState(false);

  const rrrClamped = Math.min(1, Math.max(0, bonus.rrr));
  const itemValueMultiplier = 2 ** settings.enchantment;
  const baseTaxPct = formatFlexiblePercent(bonus.marketTaxRate * 100);
  const totalSellTaxPct = formatFlexiblePercent(bonus.totalSellTaxRate * 100);
  const specTotal = SPEC_TIERS.reduce(
    (sum, tier) => sum + settings.specLevels[tier],
    0,
  );

  const handleMasteryChange = (value: number) => {
    onChange({ masteryLevel: clampLevel(value, MASTERY_LEVEL_CAP) });
  };

  const handleSpecChange = (tier: SpecTier, value: number) => {
    const nextLevel = clampLevel(value, SPEC_LEVEL_CAP);
    onChange({
      specLevels: { ...settings.specLevels, [tier]: nextLevel },
    });
  };

  return (
    <section
      aria-label="Impostazioni di raffinazione"
      className="rounded-2xl border border-white/[0.07] bg-[#0d1118]/90 p-4 shadow-panel backdrop-blur-sm sm:p-5"
    >
      {/* Risorsa + Incantamento */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
            <Package size={13} />
            Risorsa
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-label="Seleziona risorsa">
            {RESOURCES.map((item) => {
              const active = item.key === settings.resource;
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ resource: item.key })}
                  className="group flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all duration-200 hover:border-white/15 hover:bg-white/[0.035] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d1118]"
                  style={
                    active
                      ? {
                          borderColor: `${item.color}80`,
                          backgroundColor: `${item.color}14`,
                          boxShadow: `0 12px 30px -20px ${item.color}, inset 0 1px 0 0 ${item.color}1f`,
                        }
                      : { borderColor: 'rgba(255,255,255,0.07)' }
                  }
                >
                  <span
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors"
                    style={{
                      backgroundColor: active
                        ? `${item.color}26`
                        : 'rgba(255,255,255,0.04)',
                      color: active ? item.color : '#94a3b8',
                    }}
                  >
                    <Icon size={16} strokeWidth={2.2} />
                  </span>
                  <span className="min-w-0">
                    <span
                      className={`block text-[13px] font-semibold leading-tight ${
                        active ? 'text-white' : 'text-slate-300 group-hover:text-white'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span
                      className={`mt-0.5 block text-[9px] font-semibold uppercase tracking-[0.12em] ${
                        active ? 'text-slate-400' : 'text-slate-600'
                      }`}
                    >
                      {item.city}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="shrink-0">
          <div className="flex items-center justify-between gap-4">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
              <Sparkles size={13} />
              Incantamento
            </p>
            <span className="rounded-md border border-white/[0.06] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400">
              ItemValue ×{itemValueMultiplier}
            </span>
          </div>
          <div
            role="group"
            aria-label="Seleziona incantamento"
            className="mt-2.5 inline-flex rounded-xl border border-white/[0.08] bg-[#080b10] p-1"
          >
            {ENCHANTMENTS.map((enchantment) => {
              const active = enchantment === settings.enchantment;
              return (
                <button
                  key={enchantment}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ enchantment })}
                  className={`h-9 min-w-[46px] rounded-lg px-3 text-sm font-bold tabular-nums transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 ${
                    active
                      ? 'bg-amber-400 text-slate-950 shadow-[0_8px_20px_-10px_rgba(251,191,36,0.9)]'
                      : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
                  }`}
                >
                  .{enchantment}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <TradeRouteHelper resource={resource} />

      <div className="my-5 h-px bg-white/[0.06]" />

      {/* Toggle e parametri numerici */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ToggleCard
          icon={Landmark}
          label="Bonus città risorsa"
          description={
            settings.useCityBonus ? `${resource.city} · +58%` : 'Base · +18%'
          }
          checked={settings.useCityBonus}
          onChange={(checked) => onChange({ useCityBonus: checked })}
          tone="#fbbf24"
        />

        <ToggleCard
          icon={Zap}
          label="Usa Focus"
          description={settings.useFocus ? '+59% bonus di produzione' : 'Focus disattivato'}
          checked={settings.useFocus}
          onChange={(checked) => onChange({ useFocus: checked })}
          tone="#c084fc"
        />

        <ToggleCard
          icon={Gem}
          label="Premium"
          description={`Tassa base vendita ${baseTaxPct}`}
          checked={settings.isPremium}
          onChange={(checked) => onChange({ isPremium: checked })}
          tone="#34d399"
        />

        <ToggleCard
          icon={ShoppingCart}
          label="Acquista con Buy Order (+2,5%)"
          description={
            settings.buyOrderFee
              ? 'Costo materiali ×1,025'
              : 'Acquisto diretto (×1)'
          }
          checked={settings.buyOrderFee}
          onChange={(checked) => onChange({ buyOrderFee: checked })}
          tone="#fbbf24"
        />

        <ToggleCard
          icon={Banknote}
          label="Vendi con Sell Order (+2,5%)"
          description={
            settings.sellOrderFee
              ? `Tassa vendita ${totalSellTaxPct} (${baseTaxPct} + 2,5%)`
              : `Vendita diretta · tassa ${baseTaxPct}`
          }
          checked={settings.sellOrderFee}
          onChange={(checked) => onChange({ sellOrderFee: checked })}
          tone="#34d399"
        />

        <div className="flex min-h-[108px] flex-col justify-between gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
          <div>
            <p className="flex items-center gap-2 text-[13px] font-semibold leading-snug text-slate-100">
              <CalendarDays size={14} className="text-sky-400" />
              Bonus giornaliero
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
              Facoltativo · si aggiunge al bonus
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <NumericInput
              value={settings.dailyBonusPct}
              onChange={(value) => onChange({ dailyBonusPct: value })}
              ariaLabel="Percentuale bonus giornaliero"
              suffix="%"
              step={5}
              className="min-w-0 flex-1"
            />
            {DAILY_BONUS_PRESETS.map((preset) => {
              const active = settings.dailyBonusPct === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={active}
                  aria-label={`Imposta bonus giornaliero a più ${preset} per cento`}
                  title={
                    active
                      ? 'Clicca per azzerare il bonus giornaliero'
                      : `Imposta +${preset}%`
                  }
                  onClick={() => onChange({ dailyBonusPct: active ? 0 : preset })}
                  className={`h-9 shrink-0 rounded-lg border px-2.5 text-[11px] font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300/60 ${
                    active
                      ? 'border-sky-400/60 bg-sky-400/15 text-sky-300'
                      : 'border-white/[0.08] bg-[#080b10] text-slate-400 hover:border-white/20 hover:text-slate-100'
                  }`}
                >
                  +{preset}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex min-h-[108px] flex-col justify-between gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
          <div>
            <p className="flex items-center gap-2 text-[13px] font-semibold leading-snug text-slate-100">
              <Target size={14} className="text-emerald-300" />
              Margine profitto target (%)
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
              Usato per il Buy Order ottimale
            </p>
          </div>
          <NumericInput
            value={settings.targetProfitPercent}
            onChange={(value) => onChange({ targetProfitPercent: value })}
            ariaLabel="Margine di profitto target in percentuale"
            suffix="%"
            step={5}
          />
        </div>

        <div className="flex min-h-[108px] flex-col justify-between gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
          <div>
            <p className="flex items-center gap-2 text-[13px] font-semibold leading-snug text-slate-100">
              <Coins size={14} className="text-amber-300" />
              Tassa stazione
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
              Costo per 100 Nutrition
            </p>
          </div>
          <NumericInput
            value={settings.stationFeePer100}
            onChange={(value) => onChange({ stationFeePer100: value })}
            ariaLabel="Tassa stazione per 100 Nutrition in argento"
            suffix="s"
            step={50}
          />
        </div>
      </div>

      {/* Pannello comprimibile Maestrie e Specializzazioni */}
      <div className="mt-4 overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
        <button
          type="button"
          onClick={() => setMasteriesOpen((open) => !open)}
          aria-expanded={masteriesOpen}
          aria-controls="masteries-specs-panel"
          className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.025] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-300/50 sm:px-5"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-violet-400/25 bg-violet-400/10 text-violet-300">
              <GraduationCap size={17} strokeWidth={2.2} />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold leading-tight text-slate-100 sm:text-sm">
                Maestrie e Specializzazioni
              </span>
              <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">
                {resource.destinyBoard.baseNodeName} Lv {settings.masteryLevel}/{MASTERY_LEVEL_CAP} · Spec{' '}
                {specTotal}/{SPEC_TIERS.length * SPEC_LEVEL_CAP} · la FCE riduce i
                costi Focus
              </span>
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500 sm:inline">
              {masteriesOpen ? 'Nascondi' : 'Configura'}
            </span>
            <ChevronDown
              size={16}
              className={`text-slate-400 transition-transform duration-200 ${
                masteriesOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {masteriesOpen ? (
          <div
            id="masteries-specs-panel"
            className="border-t border-white/[0.06] px-4 pb-4 pt-4 sm:px-5 sm:pb-5"
          >
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
              <LevelField
                label={resource.destinyBoard.baseNodeName}
                hint="+30 FCE per livello a tutti i tier"
                value={settings.masteryLevel}
                onChange={handleMasteryChange}
                ariaLabel={`Livello ${resource.destinyBoard.baseNodeName}`}
              />
              {SPEC_TIERS.map((tier) => (
                <LevelField
                  key={tier}
                  label={resource.destinyBoard.specNodeNames[tier]}
                  hint="+250 proprio · +30 altri T4–T8"
                  value={settings.specLevels[tier]}
                  onChange={(value) => handleSpecChange(tier, value)}
                  ariaLabel={`Livello ${resource.destinyBoard.specNodeNames[tier]}`}
                />
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                FCE per tier
              </span>
              {TIERS.map((tier) => {
                const fce =
                  tier === 2
                    ? 0
                    : calculateFocusCostEfficiency(
                        tier,
                        settings.masteryLevel,
                        settings.specLevels,
                      );
                return (
                  <span
                    key={tier}
                    title={
                      tier === 2
                        ? 'Il Tier 2 non ha costo Focus'
                        : `Efficienza costo Focus per il Tier ${tier}`
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 font-mono text-[10px] text-slate-400"
                  >
                    <span className="font-bold text-slate-300">T{tier}</span>
                    {tier === 2 ? (
                      <span className="text-slate-600">n/d</span>
                    ) : (
                      <span className="text-violet-300">
                        {formatNumber(fce, 0, 0)}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
              Il nodo <span className="text-slate-300">{resource.destinyBoard.baseNodeName}</span> concede +30 FCE per
              livello a tutti i tier (T3–T8). I 5 nodi Spec T4–T8 concedono +250 FCE
              al proprio tier e +30 FCE a ogni altro tier T4–T8 (il T3 non riceve il
              bonus reciproco delle Spec). T2 non ha costo Focus. Costo Focus
              effettivo = Focus base × 0,5^(FCE / 10.000).
            </p>
          </div>
        ) : null}
      </div>

      {/* Pannello RRR */}
      <div
        className="relative mt-4 overflow-hidden rounded-2xl border border-white/[0.07] bg-[#080b10] p-4 sm:p-5"
        style={{
          backgroundImage: `radial-gradient(620px circle at 0% 0%, ${resource.color}14, transparent 58%)`,
        }}
      >
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center">
          <div className="flex shrink-0 items-center gap-4 xl:w-[310px]">
            <div className="relative grid h-24 w-24 shrink-0 place-items-center">
              <svg
                viewBox="0 0 96 96"
                className="h-24 w-24 -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="48"
                  cy="48"
                  r={RRR_RADIUS}
                  fill="none"
                  stroke="rgba(148,163,184,0.13)"
                  strokeWidth="6.5"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={RRR_RADIUS}
                  fill="none"
                  stroke={resource.color}
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray={RRR_CIRCUMFERENCE}
                  strokeDashoffset={RRR_CIRCUMFERENCE * (1 - rrrClamped)}
                  className="transition-[stroke-dashoffset] duration-500 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[17px] font-bold leading-none tracking-tight text-white tabular-nums">
                  {formatPercent(bonus.rrr * 100, 2)}
                </span>
                <span className="mt-1 text-[8px] font-bold uppercase tracking-[0.18em] text-slate-500">
                  RRR
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                Tasso di resa materiali
              </p>
              <p className="mt-1.5 text-sm font-semibold text-slate-100">
                Resa materiali{' '}
                <span
                  className="font-mono tabular-nums"
                  style={{ color: resource.color }}
                >
                  ×{formatNumber(bonus.yieldMultiplier, 2)}
                </span>
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                Tassa vendita{' '}
                <span className="font-semibold text-slate-300">{totalSellTaxPct}</span>{' '}
                · {settings.isPremium ? 'Premium' : 'Standard'}
                {settings.sellOrderFee
                  ? ` (${baseTaxPct} + 2,5% Sell Order)`
                  : ' (vendita diretta)'}
              </p>
            </div>
          </div>

          <div className="hidden h-14 w-px shrink-0 bg-white/[0.07] xl:block" />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <BonusChip
                label={
                  settings.useCityBonus ? `Città · ${resource.city}` : 'Città base'
                }
                value={bonus.cityBonus}
                color={resource.color}
                active
              />
              <BonusChip
                label="Focus"
                value={bonus.focusBonus}
                color="#c084fc"
                active={settings.useFocus}
              />
              <BonusChip
                label="Giornaliero"
                value={bonus.dailyBonus}
                color="#38bdf8"
                active={bonus.dailyBonus > 0}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px] text-slate-500">
              <span>Bonus totale</span>
              <span className="rounded-md border border-white/[0.06] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-200 tabular-nums">
                +{formatFlexiblePercent(bonus.totalProductionBonus * 100)}
              </span>
              <span className="text-slate-600">·</span>
              <span>RRR = 1 − 1 / (1 + bonus)</span>
              <span className="hidden text-slate-600 sm:inline">·</span>
              <span className="hidden sm:inline">
                ogni craft base rende ×
                {formatNumber(bonus.yieldMultiplier, 2)}
              </span>
              <span className="hidden text-slate-600 lg:inline">·</span>
              <span className="hidden lg:inline">
                acquisti {settings.buyOrderFee ? 'Buy Order ×1,025' : 'diretti ×1'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
