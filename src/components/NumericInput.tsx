import { useState, type ChangeEvent, type KeyboardEvent } from 'react';

interface NumericInputProps {
  value: number;
  onChange: (value: number) => void;
  ariaLabel: string;
  suffix?: string;
  placeholder?: string;
  /** Se true accetta solo numeri interi (es. quantità in inventario). */
  integer?: boolean;
  /** Decimali massimi per i numeri non interi. Default: 2. */
  maxDecimals?: number;
  /** Incremento con frecce su/giù; Shift moltiplica l'incremento per 10. */
  step?: number;
  className?: string;
}

function formatValue(value: number, integer: boolean, maxDecimals: number): string {
  if (!Number.isFinite(value) || value === 0) return '';
  const normalized = integer
    ? Math.round(value)
    : Number(value.toFixed(Math.max(0, maxDecimals)));
  if (normalized === 0) return '';
  // Formato decimale italiano senza separatore delle migliaia, facile da modificare.
  return integer ? String(normalized) : String(normalized).replace('.', ',');
}

function parseValue(text: string): number {
  if (text === '') return 0;
  // Accetta sia la virgola sia il punto come separatore decimale durante la digitazione.
  const parsed = Number(text.replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function NumericInput({
  value,
  onChange,
  ariaLabel,
  suffix,
  placeholder = '0',
  integer = false,
  maxDecimals = 2,
  step = 1,
  className = '',
}: NumericInputProps) {
  const decimalsLimit = Math.max(0, Math.floor(maxDecimals));
  const format = (nextValue: number) =>
    formatValue(nextValue, integer, decimalsLimit);

  /**
   * Lo stato locale conserva il testo esattamente mentre l'utente lo digita
   * (es. "12,") insieme al relativo valore numerico. Quando il valore arriva
   * dall'esterno (reset, preset +10/+20, cambio risorsa/incantamento,
   * normalizzazione), il testo viene riallineato durante il render: nessun
   * effetto ritardato e nessun valore obsoleto dopo il cambio tabella.
   */
  const [local, setLocal] = useState(() => ({ text: format(value), value }));
  const isExternalUpdate = local.value !== value;
  const text = isExternalUpdate ? format(value) : local.text;

  if (isExternalUpdate) {
    setLocal({ text, value });
  }

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    let cleaned: string;

    if (integer) {
      cleaned = raw.replace(/\D+/g, '').replace(/^0+(?=\d)/, '');
    } else {
      // Normalizza la virgola in punto e mantiene un solo separatore decimale.
      cleaned = raw.replace(/,/g, '.').replace(/[^\d.]/g, '');
      const firstDot = cleaned.indexOf('.');
      if (firstDot !== -1) {
        const whole = cleaned.slice(0, firstDot);
        const decimals = cleaned
          .slice(firstDot + 1)
          .replace(/\./g, '')
          .slice(0, decimalsLimit);
        cleaned = `${whole}.${decimals}`;
      }
      if (cleaned.startsWith('.')) cleaned = `0${cleaned}`;
      cleaned = cleaned.replace(/^0+(?=\d)/, '');
    }

    const parsed = parseValue(cleaned);
    const displayText = integer ? cleaned : cleaned.replace('.', ',');
    setLocal({ text: displayText, value: parsed });
    onChange(parsed);
  };

  const handleBlur = () => {
    const parsed = parseValue(text);
    const normalized = integer
      ? Math.round(parsed)
      : Number(parsed.toFixed(decimalsLimit));

    setLocal({ text: format(normalized), value: normalized });
    if (normalized !== value) onChange(normalized);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.currentTarget.blur();
      return;
    }

    if (event.key === 'Escape') {
      setLocal({ text: format(value), value });
      return;
    }

    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;

    event.preventDefault();
    const delta = step * (event.shiftKey ? 10 : 1);
    const current = parseValue(text);
    const rawNext = event.key === 'ArrowUp' ? current + delta : current - delta;
    const next = Math.max(
      0,
      integer ? Math.round(rawNext) : Number(rawNext.toFixed(decimalsLimit)),
    );

    setLocal({ text: format(next), value: next });
    onChange(next);
  };

  return (
    <div
      className={`flex h-9 w-full items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#080b10] px-2.5 transition-colors focus-within:border-amber-300/50 focus-within:bg-[#0a0e14] focus-within:ring-2 focus-within:ring-amber-300/10 hover:border-white/[0.16] ${className}`}
    >
      <input
        type="text"
        inputMode={integer ? 'numeric' : 'decimal'}
        autoComplete="off"
        spellCheck={false}
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={text}
        onChange={handleChange}
        onBlur={handleBlur}
        onFocus={(event) => event.currentTarget.select()}
        onKeyDown={handleKeyDown}
        className="w-full min-w-0 bg-transparent text-right text-base font-semibold tabular-nums text-slate-100 outline-none placeholder:font-normal placeholder:text-slate-600 sm:text-sm"
      />
      {suffix ? (
        <span className="shrink-0 select-none text-[10px] font-semibold uppercase tracking-wide text-slate-500">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}
