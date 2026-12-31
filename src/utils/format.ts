const MINUS = '-';

/** Numero formattato in italiano (punto per le migliaia, virgola per i decimali). */
export function formatNumber(value: number, maxDecimals = 2, minDecimals = 0): string {
  if (!Number.isFinite(value)) return '—';
  const safeMax = Math.max(0, maxDecimals);
  const safeMin = Math.min(Math.max(0, minDecimals), safeMax);
  return new Intl.NumberFormat('it-IT', {
    minimumFractionDigits: safeMin,
    maximumFractionDigits: safeMax,
    useGrouping: true,
  }).format(value);
}

/** Valore in argento senza suffisso (es. "12.054,5"). */
export function formatSilver(value: number, maxDecimals = 2): string {
  return formatNumber(value, maxDecimals, 0);
}

/** Valore in argento con segno esplicito (es. "+1.234,5" / "-4.258,8"). */
export function formatSignedSilver(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  const threshold = 0.5 * 10 ** -maxDecimals;
  if (Math.abs(value) < threshold) return formatNumber(0, maxDecimals, 0);
  const sign = value > 0 ? '+' : MINUS;
  return `${sign}${formatNumber(Math.abs(value), maxDecimals, 0)}`;
}

/** Percentuale con decimali fissi (es. "36,71%"). */
export function formatPercent(value: number, decimals = 2): string {
  return `${formatNumber(value, decimals, decimals)}%`;
}

/** Percentuale senza decimali superflui (es. "58%" oppure "12,5%"). */
export function formatFlexiblePercent(value: number, maxDecimals = 2): string {
  return `${formatNumber(value, maxDecimals, 0)}%`;
}

/** Percentuale con segno esplicito (es. "+24,7%" / "-18,3%"). */
export function formatSignedPercent(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '—';
  const threshold = 0.5 * 10 ** -decimals;
  if (Math.abs(value) < threshold) return formatPercent(0, decimals);
  const sign = value > 0 ? '+' : MINUS;
  return `${sign}${formatPercent(Math.abs(value), decimals)}`;
}

/** Quantità di Focus: fino a un decimale, sufficiente per mostrare i costi attesi esatti. */
export function formatFocus(value: number): string {
  return formatNumber(value, 1, 0);
}

/** Tasso con segno come Argento / Focus, con maggiore precisione per valori molto piccoli. */
export function formatSignedRate(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const decimals = abs > 0 && abs < 0.01 ? 4 : maxDecimals;
  const threshold = 0.5 * 10 ** -decimals;
  if (abs < threshold) return formatNumber(0, decimals, decimals);
  const sign = value > 0 ? '+' : MINUS;
  return `${sign}${formatNumber(abs, decimals, decimals)}`;
}
