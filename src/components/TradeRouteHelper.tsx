import { ArrowRight, Flame, MapPin, ShoppingBag } from 'lucide-react';
import type { ResourceDefinition } from '../data/recipes';

interface TradeRouteHelperProps {
  resource: ResourceDefinition;
}

interface StepProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  color: string;
}

function Step({ icon, label, value, sub, color }: StepProps) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span
        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg"
        style={{ backgroundColor: `${color}18`, color }}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">
          {label}
        </span>
        <span className="block truncate text-[12px] font-semibold leading-tight text-slate-100">
          {value}
          {sub ? (
            <span className="ml-1.5 text-[10px] font-normal text-slate-500">
              {sub}
            </span>
          ) : null}
        </span>
      </span>
    </span>
  );
}

function Chevron({ color }: { color: string }) {
  return (
    <ArrowRight
      size={13}
      strokeWidth={2.5}
      className="mx-1 shrink-0 sm:mx-2"
      style={{ color: `${color}60` }}
    />
  );
}

export function TradeRouteHelper({ resource }: TradeRouteHelperProps) {
  const { tradeRoute, color } = resource;

  return (
    <div
      className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-2.5 overflow-hidden rounded-xl border px-3.5 py-2.5 sm:gap-x-0"
      style={{
        borderColor: `${color}28`,
        background: `linear-gradient(90deg, ${color}0a 0%, transparent 70%)`,
      }}
      aria-label="Trade Route Helper"
    >
      {/* Label banner */}
      <span
        className="mr-3 shrink-0 rounded-md px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.18em]"
        style={{ backgroundColor: `${color}18`, color }}
      >
        Trade Route Helper
      </span>

      {/* Step 1 — Buy Raw */}
      <Step
        icon={<ShoppingBag size={13} strokeWidth={2.2} />}
        label="Buy Raw"
        value={tradeRoute.buyRaw}
        sub={tradeRoute.buyBiome}
        color={color}
      />

      <Chevron color={color} />

      {/* Step 2 — Refine */}
      <Step
        icon={<Flame size={13} strokeWidth={2.2} />}
        label="Refine"
        value={tradeRoute.refineCity}
        sub={tradeRoute.refineBonus}
        color={color}
      />

      <Chevron color={color} />

      {/* Step 3 — Sell */}
      <Step
        icon={<MapPin size={13} strokeWidth={2.2} />}
        label="Sell"
        value={tradeRoute.sellCities}
        color={color}
      />
    </div>
  );
}
