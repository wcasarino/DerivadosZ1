import { useMemo, useState } from 'react';
import { formatIsoToDisplay } from '../services/sheets';
import { DerivadoRow } from '../types/dashboard';

export interface ChartDaySelection {
  chart: 'fechaTur' | 'fechaReg';
  dateIso: string;
}

interface DailyLineChartsProps {
  rows: DerivadoRow[];
  selectedDay?: ChartDaySelection | null;
  onSelectDay?: (chart: 'fechaTur' | 'fechaReg', dateIso: string) => void;
}

interface DailyPoint {
  dateIso: string;
  shortLabel: string;
  fullLabel: string;
  count: number;
}

interface LineChartCardProps {
  title: string;
  subtitle: string;
  points: DailyPoint[];
  accentColor: string;
  accentBgClass: string;
  accentTextClass: string;
  gradientId: string;
  selectedDateIso?: string | null;
  onSelectDate?: (dateIso: string) => void;
}

function toShortDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}`;
}

function buildDailySeries(
  rows: DerivadoRow[],
  getDateIso: (row: DerivadoRow) => string
): DailyPoint[] {
  const counts = new Map<string, number>();

  for (const r of rows) {
    if (!r.fechaRegIso) continue;
    const iso = getDateIso(r);
    if (!iso) continue;
    counts.set(iso, (counts.get(iso) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([dateIso, count]) => ({
      dateIso,
      shortLabel: toShortDate(dateIso),
      fullLabel: formatIsoToDisplay(dateIso),
      count,
    }));
}

function getNiceScale(maxValue: number): { niceMax: number; ticks: number[] } {
  if (maxValue <= 0) {
    return { niceMax: 4, ticks: [0, 1, 2, 3, 4] };
  }
  if (maxValue <= 4) {
    const top = Math.max(2, maxValue);
    const ticks: number[] = [];
    for (let i = 0; i <= top; i++) ticks.push(i);
    return { niceMax: top, ticks };
  }

  const rawStep = maxValue / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  let stepMultiplier = 1;
  if (normalized > 5) stepMultiplier = 10;
  else if (normalized > 2) stepMultiplier = 5;
  else if (normalized > 1) stepMultiplier = 2;

  const step = Math.max(1, stepMultiplier * magnitude);
  const niceMax = Math.ceil(maxValue / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= niceMax; v += step) {
    ticks.push(v);
  }
  return { niceMax, ticks };
}

function LineChartCard({
  title,
  subtitle,
  points,
  accentColor,
  accentBgClass,
  accentTextClass,
  gradientId,
  selectedDateIso,
  onSelectDate,
}: LineChartCardProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const totalCount = useMemo(
    () => points.reduce((sum, p) => sum + p.count, 0),
    [points]
  );

  const maxCount = useMemo(
    () => points.reduce((m, p) => Math.max(m, p.count), 0),
    [points]
  );

  const { niceMax, ticks } = useMemo(() => getNiceScale(maxCount), [maxCount]);

  // SVG layout dimensions
  const width = 640;
  const height = 228;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = useMemo(() => {
    if (points.length === 0) return [];
    return points.map((p, idx) => {
      const x =
        points.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (points.length - 1)) * plotW;
      const y = padTop + plotH - (p.count / niceMax) * plotH;
      return { ...p, x, y, idx };
    });
  }, [points, niceMax, plotW, plotH]);

  const linePath = useMemo(() => {
    if (coords.length === 0) return '';
    return coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
  }, [coords]);

  const areaPath = useMemo(() => {
    if (coords.length < 2) return '';
    const baseY = (padTop + plotH).toFixed(1);
    const first = coords[0];
    const last = coords[coords.length - 1];
    return `${linePath} L ${last.x.toFixed(1)} ${baseY} L ${first.x.toFixed(1)} ${baseY} Z`;
  }, [coords, linePath, plotH]);

  const xTickIndices = useMemo(() => {
    if (coords.length === 0) return [];
    if (coords.length <= 7) return coords.map((c) => c.idx);
    const targetTicks = 6;
    const result = new Set<number>([0, coords.length - 1]);
    const step = (coords.length - 1) / (targetTicks - 1);
    for (let i = 1; i < targetTicks - 1; i++) {
      result.add(Math.round(i * step));
    }
    return Array.from(result).sort((a, b) => a - b);
  }, [coords]);

  const activePoint =
    hoveredIdx !== null && coords[hoveredIdx] ? coords[hoveredIdx] : null;

  const selectedPoint = useMemo(
    () =>
      selectedDateIso
        ? coords.find((c) => c.dateIso === selectedDateIso) ?? null
        : null,
    [coords, selectedDateIso]
  );

  const showPointLabels = coords.length <= 16;

  return (
    <section
      aria-label={`Gráfico ${title}`}
      className="bg-white border border-slate-200 rounded-lg p-4 lg:p-5 flex flex-col"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activePoint ? (
            <div className="text-[11px] font-mono tabular-nums bg-slate-50 border border-slate-200 rounded px-2 py-1 text-slate-700 whitespace-nowrap">
              <span className="font-semibold text-slate-900">
                {activePoint.fullLabel}
              </span>{' '}
              ·{' '}
              <span className={`font-semibold ${accentTextClass}`}>
                {activePoint.count.toLocaleString('es-AR')}
              </span>
            </div>
          ) : selectedPoint ? (
            <button
              type="button"
              onClick={() => onSelectDate?.(selectedPoint.dateIso)}
              title="Clic para quitar filtro de este día"
              className={`text-[11px] font-mono tabular-nums border border-slate-200 rounded px-2 py-1 whitespace-nowrap ${accentBgClass} ${accentTextClass} hover:opacity-85 transition-opacity`}
            >
              <span className="font-semibold">{selectedPoint.fullLabel}</span> ·{' '}
              <span className="font-semibold">
                {selectedPoint.count.toLocaleString('es-AR')}
              </span>{' '}
              ×
            </button>
          ) : (
            <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
              <span
                className={`px-2 py-0.5 rounded font-semibold ${accentBgClass} ${accentTextClass}`}
              >
                {totalCount.toLocaleString('es-AR')} reg.
              </span>
              <span className="text-slate-500">
                {points.length} {points.length === 1 ? 'día' : 'días'}
              </span>
            </div>
          )}
        </div>
      </div>

      {points.length === 0 ? (
        <div className="h-[228px] flex items-center justify-center text-center px-4 border border-dashed border-slate-200 rounded-md bg-slate-50/50">
          <p className="text-xs text-slate-500">
            No hay registros con FechaReg para los filtros seleccionados.
          </p>
        </div>
      ) : (
        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto block select-none"
            role="img"
            aria-label={`Gráfico de línea ${title}`}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accentColor} stopOpacity="0.18" />
                <stop offset="100%" stopColor={accentColor} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal Y gridlines & labels */}
            {ticks.map((tick) => {
              const y = padTop + plotH - (tick / niceMax) * plotH;
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={padLeft + plotW}
                    y2={y}
                    stroke={tick === 0 ? '#cbd5e1' : '#e2e8f0'}
                    strokeDasharray={tick === 0 ? undefined : '3 3'}
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 8}
                    y={y}
                    textAnchor="end"
                    dominantBaseline="central"
                    className="fill-slate-400 font-mono text-[10px]"
                  >
                    {tick.toLocaleString('es-AR')}
                  </text>
                </g>
              );
            })}

            {/* Area fill */}
            {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}

            {/* Line */}
            {coords.length >= 2 && (
              <path
                d={linePath}
                fill="none"
                stroke={accentColor}
                strokeWidth={2.25}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Selected day vertical guide */}
            {selectedPoint && (
              <line
                x1={selectedPoint.x}
                y1={padTop}
                x2={selectedPoint.x}
                y2={padTop + plotH}
                stroke={accentColor}
                strokeOpacity={0.5}
                strokeWidth={1.5}
              />
            )}

            {/* Hover vertical guide */}
            {activePoint && activePoint.idx !== selectedPoint?.idx && (
              <line
                x1={activePoint.x}
                y1={padTop}
                x2={activePoint.x}
                y2={padTop + plotH}
                stroke="#94a3b8"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
            )}

            {/* X-axis tick labels */}
            {xTickIndices.map((idx) => {
              const c = coords[idx];
              if (!c) return null;
              let anchor: 'start' | 'middle' | 'end' = 'middle';
              if (coords.length > 1) {
                if (idx === 0) anchor = 'start';
                else if (idx === coords.length - 1) anchor = 'end';
              }
              const isHighlighted =
                activePoint?.idx === idx || selectedPoint?.idx === idx;
              return (
                <text
                  key={c.dateIso}
                  x={c.x}
                  y={height - 10}
                  textAnchor={anchor}
                  className={`font-mono text-[10px] ${
                    isHighlighted
                      ? 'fill-slate-900 font-semibold'
                      : 'fill-slate-500'
                  }`}
                >
                  {c.shortLabel}
                </text>
              );
            })}

            {/* Points + optional inline counts */}
            {coords.map((c) => {
              const isHovered = activePoint?.idx === c.idx;
              const isSelected = selectedPoint?.idx === c.idx;
              return (
                <g key={c.dateIso}>
                  {isSelected && (
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={9}
                      fill={accentColor}
                      fillOpacity={0.18}
                    />
                  )}
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={
                      isSelected
                        ? 5.5
                        : isHovered
                          ? 5
                          : coords.length > 35
                            ? 2.5
                            : 3.5
                    }
                    fill={isHovered || isSelected ? '#ffffff' : accentColor}
                    stroke={accentColor}
                    strokeWidth={isSelected ? 3 : isHovered ? 2.5 : 1.5}
                  />
                  {(showPointLabels || isHovered || isSelected) && (
                    <text
                      x={c.x}
                      y={Math.max(11, c.y - (isSelected ? 11 : 9))}
                      textAnchor="middle"
                      className={`font-mono text-[10px] font-semibold ${
                        isHovered || isSelected
                          ? 'fill-slate-900'
                          : 'fill-slate-600'
                      }`}
                    >
                      {c.count}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Invisible interactive bands for smooth hover & click filtering */}
            {coords.map((c, idx) => {
              const prevX = idx === 0 ? padLeft : (coords[idx - 1].x + c.x) / 2;
              const nextX =
                idx === coords.length - 1
                  ? padLeft + plotW
                  : (c.x + coords[idx + 1].x) / 2;
              const bandX = Math.max(padLeft, prevX);
              const bandW = Math.max(1, nextX - bandX);
              const isSelected = selectedPoint?.idx === c.idx;
              return (
                <rect
                  key={`hit-${c.dateIso}`}
                  x={bandX}
                  y={padTop}
                  width={bandW}
                  height={plotH + padBottom}
                  fill="transparent"
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`${title} ${c.fullLabel}: ${c.count} registros`}
                  className="cursor-pointer focus:outline-none"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() => onSelectDate?.(c.dateIso)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectDate?.(c.dateIso);
                    }
                  }}
                >
                  <title>{`${c.fullLabel}: ${c.count.toLocaleString('es-AR')} registros (${isSelected ? 'clic para quitar filtro' : 'clic para filtrar tablas y KPIs'})`}</title>
                </rect>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
}

export function DailyLineCharts({
  rows,
  selectedDay,
  onSelectDay,
}: DailyLineChartsProps) {
  const fechaTurSeries = useMemo(
    () => buildDailySeries(rows, (r) => r.fechaTurIso),
    [rows]
  );

  const fechaRegSeries = useMemo(
    () => buildDailySeries(rows, (r) => r.fechaRegIso),
    [rows]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      <LineChartCard
        title="Día del Turno"
        subtitle="Cantidad de FechaTur por día con valor en FechaReg · Clic para filtrar"
        points={fechaTurSeries}
        accentColor="#0f766e"
        accentBgClass="bg-teal-50"
        accentTextClass="text-teal-700"
        gradientId="daily-fechatur-grad"
        selectedDateIso={
          selectedDay?.chart === 'fechaTur' ? selectedDay.dateIso : null
        }
        onSelectDate={(dateIso) => onSelectDay?.('fechaTur', dateIso)}
      />

      <LineChartCard
        title="Día que se Anotó"
        subtitle="Cantidad de FechaReg por día (sin hora) · Clic para filtrar"
        points={fechaRegSeries}
        accentColor="#0284c7"
        accentBgClass="bg-sky-50"
        accentTextClass="text-sky-700"
        gradientId="daily-fechareg-grad"
        selectedDateIso={
          selectedDay?.chart === 'fechaReg' ? selectedDay.dateIso : null
        }
        onSelectDate={(dateIso) => onSelectDay?.('fechaReg', dateIso)}
      />
    </div>
  );
}
