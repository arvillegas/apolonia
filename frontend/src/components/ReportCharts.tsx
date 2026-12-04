import type { GrupoEtarioSexoItem } from '../types/clinic';

export const CHART_PALETTE = [
  '#06B6D4', // cyan
  '#10B981', // emerald
  '#6366F1', // indigo
  '#F59E0B', // amber
  '#F43F5E', // rose
  '#A855F7', // purple
  '#3B82F6', // blue
  '#14B8A6', // teal
  '#EC4899', // pink
  '#64748B', // slate
];

export interface BarItem {
  label: string;
  value: number;
  secondaryLabel?: string;
  color?: string;
}

export interface DualBarPoint {
  label: string;
  value1: number;
  value2?: number;
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="h-44 flex items-center justify-center rounded-xl border border-dashed border-white/10 text-xs text-slate-400">
      {message}
    </div>
  );
}

/**
 * Horizontal SVG/Flex ranking bar chart (Top 10 CIE-10, Hallazgos, Tratamientos, Medicamentos).
 * Vector-crisp on screen and in @media print.
 */
export function HorizontalBarChart({
  items,
  emptyText = 'Sin datos en el periodo seleccionado.',
  formatValue = (v: number) => String(v),
  showPercent = true,
}: {
  items: BarItem[];
  emptyText?: string;
  formatValue?: (v: number) => string;
  showPercent?: boolean;
}) {
  if (!items || items.length === 0) return <EmptyChart message={emptyText} />;
  const max = Math.max(...items.map((i) => i.value), 1);
  const total = items.reduce((acc, i) => acc + i.value, 0) || 1;

  return (
    <div className="space-y-2.5">
      {items.map((item, idx) => {
        const pctWidth = Math.max(2, Math.round((item.value / max) * 100));
        const sharePct = Math.round((item.value / total) * 1000) / 10;
        const fill = item.color || CHART_PALETTE[idx % CHART_PALETTE.length];
        return (
          <div key={`${item.label}-${idx}`} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-200 print-dark font-medium truncate" title={item.label}>
                {item.label}
              </span>
              <span className="shrink-0 font-mono text-[11px] font-bold text-white print-dark">
                {formatValue(item.value)}
                {item.secondaryLabel ? (
                  <span className="text-slate-400 font-normal ml-1.5">({item.secondaryLabel})</span>
                ) : showPercent ? (
                  <span className="text-slate-400 font-normal ml-1.5">({sharePct}%)</span>
                ) : null}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-white/10 print-track overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pctWidth}%`, backgroundColor: fill }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Crisp SVG Vertical Bar Chart supporting 1 or 2 series per period (e.g., Citas vs Consultas, Ingresos Mensuales).
 */
export function VerticalBarChart({
  data,
  series1Label,
  series2Label,
  series1Color = '#06B6D4',
  series2Color = '#10B981',
  formatValue = (v: number) => String(v),
  emptyText = 'Sin datos en el periodo seleccionado.',
}: {
  data: DualBarPoint[];
  series1Label: string;
  series2Label?: string;
  series1Color?: string;
  series2Color?: string;
  formatValue?: (v: number) => string;
  emptyText?: string;
}) {
  if (!data || data.length === 0) return <EmptyChart message={emptyText} />;

  const hasTwo = Boolean(series2Label);
  const maxVal = Math.max(
    ...data.flatMap((d) => (hasTwo ? [d.value1, d.value2 || 0] : [d.value1])),
    1
  );

  const viewW = Math.max(460, data.length * 64);
  const viewH = 210;
  const padTop = 24;
  const padBottom = 34;
  const padLeft = 14;
  const padRight = 14;
  const chartH = viewH - padTop - padBottom;
  const slotW = (viewW - padLeft - padRight) / data.length;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-300 print-dark">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: series1Color }} />
          {series1Label}
        </span>
        {hasTwo && series2Label && (
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: series2Color }} />
            {series2Label}
          </span>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${viewW} ${viewH}`}
          className="w-full h-52 min-w-[340px]"
          role="img"
          aria-label={series1Label}
        >
          {/* Horizontal guide lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padTop + chartH * (1 - t);
            return (
              <line
                key={t}
                x1={padLeft}
                x2={viewW - padRight}
                y1={y}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.12"
                strokeDasharray="3 3"
              />
            );
          })}

          {data.map((pt, i) => {
            const xCenter = padLeft + i * slotW + slotW / 2;
            const barW = hasTwo ? Math.min(20, slotW * 0.34) : Math.min(32, slotW * 0.52);
            const h1 = Math.max(2, (pt.value1 / maxVal) * chartH);
            const y1 = padTop + chartH - h1;
            const x1 = hasTwo ? xCenter - barW - 2 : xCenter - barW / 2;

            const v2 = pt.value2 || 0;
            const h2 = Math.max(v2 > 0 ? 2 : 0, (v2 / maxVal) * chartH);
            const y2 = padTop + chartH - h2;
            const x2 = xCenter + 2;

            return (
              <g key={pt.label}>
                <rect x={x1} y={y1} width={barW} height={h1} rx={4} fill={series1Color}>
                  <title>{`${pt.label} · ${series1Label}: ${formatValue(pt.value1)}`}</title>
                </rect>
                <text
                  x={x1 + barW / 2}
                  y={Math.max(12, y1 - 5)}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="currentColor"
                  opacity="0.88"
                >
                  {formatValue(pt.value1)}
                </text>

                {hasTwo && (
                  <>
                    <rect x={x2} y={y2} width={barW} height={h2} rx={4} fill={series2Color}>
                      <title>{`${pt.label} · ${series2Label}: ${formatValue(v2)}`}</title>
                    </rect>
                    {v2 > 0 && (
                      <text
                        x={x2 + barW / 2}
                        y={Math.max(12, y2 - 5)}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontWeight="700"
                        fill="currentColor"
                        opacity="0.88"
                      >
                        {formatValue(v2)}
                      </text>
                    )}
                  </>
                )}

                <text
                  x={xCenter}
                  y={viewH - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fill="currentColor"
                  opacity="0.68"
                >
                  {pt.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/**
 * Pure SVG Donut Chart with centered total and tabular percentage legend.
 */
export function DonutChart({
  items,
  centerLabel,
  formatValue = (v: number) => String(v),
  emptyText = 'Sin datos en el periodo seleccionado.',
}: {
  items: BarItem[];
  centerLabel: string;
  formatValue?: (v: number) => string;
  emptyText?: string;
}) {
  const nonZero = (items || []).filter((i) => i.value > 0);
  if (nonZero.length === 0) return <EmptyChart message={emptyText} />;

  const total = nonZero.reduce((acc, i) => acc + i.value, 0);
  const radius = 56;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const slices = nonZero.map((item, idx) => {
    const fraction = item.value / total;
    const dashLen = fraction * circumference;
    const dashOffset = -cumulative * circumference;
    cumulative += fraction;
    return {
      ...item,
      color: item.color || CHART_PALETTE[idx % CHART_PALETTE.length],
      dashLen,
      dashOffset,
      pct: Math.round(fraction * 1000) / 10,
    };
  });

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative w-40 h-40 shrink-0">
        <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90" role="img" aria-label={centerLabel}>
          <circle cx="80" cy="80" r={radius} fill="none" stroke="currentColor" strokeOpacity="0.1" strokeWidth={strokeWidth} />
          {slices.map((s, idx) => (
            <circle
              key={`${s.label}-${idx}`}
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={s.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${s.dashLen} ${circumference - s.dashLen}`}
              strokeDashoffset={s.dashOffset}
            >
              <title>{`${s.label}: ${formatValue(s.value)} (${s.pct}%)`}</title>
            </circle>
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
          <span className="font-display font-extrabold text-base text-white print-dark leading-tight">
            {formatValue(total)}
          </span>
          <span className="text-[10px] text-slate-400 uppercase tracking-wider">{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-1.5">
        {slices.map((s, idx) => (
          <div key={`${s.label}-${idx}`} className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
              <span className="text-slate-200 print-dark truncate" title={s.label}>
                {s.label}
              </span>
            </div>
            <span className="font-mono text-[11px] font-bold text-white print-dark shrink-0">
              {formatValue(s.value)} <span className="text-slate-400 font-normal">({s.pct}%)</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Grouped horizontal chart for Age Bracket x Sex distribution.
 */
export function AgeSexGroupedChart({
  data,
  isEs,
}: {
  data: GrupoEtarioSexoItem[];
  isEs: boolean;
}) {
  const totalAll = (data || []).reduce((acc, r) => acc + r.femenino + r.masculino + r.otro, 0);
  if (!data || data.length === 0 || totalAll === 0) {
    return <EmptyChart message={isEs ? 'Sin pacientes activos para graficar.' : 'No active patients.'} />;
  }
  const maxBracket = Math.max(...data.map((r) => r.femenino + r.masculino + r.otro), 1);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-300 print-dark">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-sm bg-pink-500" />
          {isEs ? 'Femenino' : 'Female'}
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-sm bg-cyan-500" />
          {isEs ? 'Masculino' : 'Male'}
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" />
          {isEs ? 'Otro / N/E' : 'Other / N/A'}
        </span>
      </div>

      <div className="space-y-2.5">
        {data.map((row) => {
          const rowTotal = row.femenino + row.masculino + row.otro;
          const fPct = Math.round((row.femenino / maxBracket) * 100);
          const mPct = Math.round((row.masculino / maxBracket) * 100);
          const oPct = Math.round((row.otro / maxBracket) * 100);
          return (
            <div key={row.rangoEdad} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200 print-dark">{row.rangoEdad}</span>
                <span className="font-mono text-[11px] text-slate-300 print-dark">
                  <strong className="text-white print-dark">{rowTotal}</strong>{' '}
                  <span className="text-slate-400">
                    (F: {row.femenino} · M: {row.masculino}
                    {row.otro > 0 ? ` · O: ${row.otro}` : ''})
                  </span>
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-white/10 print-track overflow-hidden flex">
                {row.femenino > 0 && (
                  <div className="h-full bg-pink-500" style={{ width: `${Math.max(2, fPct)}%` }} />
                )}
                {row.masculino > 0 && (
                  <div className="h-full bg-cyan-500" style={{ width: `${Math.max(2, mPct)}%` }} />
                )}
                {row.otro > 0 && (
                  <div className="h-full bg-slate-400" style={{ width: `${Math.max(2, oPct)}%` }} />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
