import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { fetchSpreadsheetData, formatIsoToDisplay } from './services/sheets';
import {
  DerivadoRow,
  FilterState,
  LecturaInfo,
  PivotDimension,
} from './types/dashboard';
import {
  computeKpis,
  filterRows,
  INITIAL_FILTERS,
} from './utils/analytics';
import { exportElementToPdf } from './utils/pdfExport';
import { AnotadorTable } from './components/AnotadorTable';
import { ChartsPanel } from './components/ChartsPanel';
import {
  ChartDaySelection,
  DailyLineCharts,
} from './components/DailyLineCharts';
import { FilterSidebar } from './components/FilterSidebar';
import { KpiStrip } from './components/KpiStrip';
import { PivotTableBuilder } from './components/PivotTableBuilder';
import { ProfessionalTable } from './components/ProfessionalTable';
import { RecordsTable } from './components/RecordsTable';
import { SpecialtyTable } from './components/SpecialtyTable';
import { UsuarioTable } from './components/UsuarioTable';

type ActiveTab = 'resumen' | 'registros' | 'graficos';

export default function App() {
  const [loading, setLoading] = useState<boolean>(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [lectura, setLectura] = useState<LecturaInfo | null>(null);
  const [rows, setRows] = useState<DerivadoRow[]>([]);

  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [selectedDayFilter, setSelectedDayFilter] =
    useState<ChartDaySelection | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('resumen');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);
  const [desktopFiltersCollapsed, setDesktopFiltersCollapsed] =
    useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const handleSelectChartDay = useCallback(
    (chart: 'fechaTur' | 'fechaReg', dateIso: string) => {
      setSelectedDayFilter((prev) =>
        prev && prev.chart === chart && prev.dateIso === dateIso
          ? null
          : { chart, dateIso }
      );
    },
    []
  );

  const handleResetAllFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
    setSelectedDayFilter(null);
  }, []);

  const canExportPdf = activeTab === 'resumen' || activeTab === 'graficos';

  const handleDownloadDashboardPdf = useCallback(async () => {
    if (!canExportPdf || !reportRef.current || exportingPdf) {
      return;
    }
    setExportingPdf(true);
    try {
      const filename =
        activeTab === 'resumen'
          ? 'tablero-derivados-por-caps.pdf'
          : 'tablero-derivados-graficos.pdf';
      await exportElementToPdf(reportRef.current, filename, '#f8fafc');
    } finally {
      setExportingPdf(false);
    }
  }, [activeTab, canExportPdf, exportingPdf]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setDataError(null);
    try {
      const result = await fetchSpreadsheetData();
      setLectura(result.lectura);
      setRows(result.derivados);
    } catch (err) {
      setDataError(
        err instanceof Error
          ? err.message
          : 'Ocurrió un error al consultar Google Sheets.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredRows = useMemo(
    () => filterRows(rows, filters),
    [rows, filters]
  );

  const tableRows = useMemo(() => {
    if (!selectedDayFilter) return filteredRows;
    if (selectedDayFilter.chart === 'fechaTur') {
      return filteredRows.filter(
        (r) => r.fechaTurIso === selectedDayFilter.dateIso
      );
    }
    return filteredRows.filter(
      (r) => r.fechaRegIso === selectedDayFilter.dateIso
    );
  }, [filteredRows, selectedDayFilter]);

  const hasFechaRegFilter = Boolean(
    filters.fechaRegDesde || filters.fechaRegHasta
  );

  const kpiRows = useMemo(() => {
    if (selectedDayFilter) {
      return tableRows;
    }
    if (!hasFechaRegFilter) return filteredRows;
    const kpiFilters: FilterState = {
      ...filters,
      fechaDesde: filters.fechaRegDesde,
      fechaHasta: filters.fechaRegHasta,
      fechaRegDesde: '',
      fechaRegHasta: '',
    };
    return filterRows(rows, kpiFilters);
  }, [
    selectedDayFilter,
    tableRows,
    hasFechaRegFilter,
    filteredRows,
    filters,
    rows,
  ]);

  const kpis = useMemo(
    () => computeKpis(kpiRows, lectura?.fechaIso),
    [kpiRows, lectura?.fechaIso]
  );

  const fechaTurRange = useMemo(() => {
    let minIso = '';
    let maxIso = '';
    for (const r of rows) {
      if (!r.fechaTurIso) continue;
      if (!minIso || r.fechaTurIso < minIso) minIso = r.fechaTurIso;
      if (!maxIso || r.fechaTurIso > maxIso) maxIso = r.fechaTurIso;
    }
    return {
      minDisplay: minIso ? formatIsoToDisplay(minIso) : loading ? '...' : '—',
      maxDisplay: maxIso ? formatIsoToDisplay(maxIso) : loading ? '...' : '—',
    };
  }, [rows, loading]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.search.trim()) count++;
    if (filters.fechaDesde) count++;
    if (filters.fechaHasta) count++;
    if (filters.fechaRegDesde) count++;
    if (filters.fechaRegHasta) count++;
    if (selectedDayFilter) count++;
    count += filters.dptos.length;
    count += filters.caps.length;
    count += filters.especialidades.length;
    count += filters.profesionales.length;
    count += filters.estadosSlot.length;
    count += filters.estadosTurno.length;
    count += filters.anotadores.length;
    count += filters.usuarios.length;
    return count;
  }, [filters, selectedDayFilter]);

  const handlePivotDrillDown = useCallback(
    (dim: PivotDimension, rawKey: string) => {
      setFilters((prev) => {
        const toggle = (arr: string[]) =>
          arr.includes(rawKey)
            ? arr.filter((v) => v !== rawKey)
            : [...arr, rawKey];

        switch (dim) {
          case 'dpto':
            return { ...prev, dptos: toggle(prev.dptos) };
          case 'caps':
            return { ...prev, caps: toggle(prev.caps) };
          case 'especialidad':
            return { ...prev, especialidades: toggle(prev.especialidades) };
          case 'profesional':
            return { ...prev, profesionales: toggle(prev.profesionales) };
          case 'estadoSlot':
            return { ...prev, estadosSlot: toggle(prev.estadosSlot) };
          case 'estadoTurno':
            return { ...prev, estadosTurno: toggle(prev.estadosTurno) };
          case 'anotador':
            return { ...prev, anotadores: toggle(prev.anotadores) };
          case 'usuario':
            return { ...prev, usuarios: toggle(prev.usuarios) };
          case 'fechaTurIso':
            return prev.fechaDesde === rawKey && prev.fechaHasta === rawKey
              ? { ...prev, fechaDesde: '', fechaHasta: '' }
              : { ...prev, fechaDesde: rawKey, fechaHasta: rawKey };
          default:
            return prev;
        }
      });
    },
    []
  );

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ label: string; onRemove: () => void }> = [];
    if (filters.search.trim()) {
      chips.push({
        label: `Búsqueda: "${filters.search.trim()}"`,
        onRemove: () => setFilters((f) => ({ ...f, search: '' })),
      });
    }
    if (filters.fechaDesde || filters.fechaHasta) {
      chips.push({
        label: `FechaTur: ${filters.fechaDesde || '...'} → ${filters.fechaHasta || '...'}`,
        onRemove: () =>
          setFilters((f) => ({ ...f, fechaDesde: '', fechaHasta: '' })),
      });
    }
    if (filters.fechaRegDesde || filters.fechaRegHasta) {
      chips.push({
        label: `FechaReg: ${filters.fechaRegDesde || '...'} → ${filters.fechaRegHasta || '...'}`,
        onRemove: () =>
          setFilters((f) => ({ ...f, fechaRegDesde: '', fechaRegHasta: '' })),
      });
    }
    const pushList = (
      prefix: string,
      items: string[],
      key: keyof Pick<
        FilterState,
        | 'dptos'
        | 'caps'
        | 'especialidades'
        | 'profesionales'
        | 'estadosSlot'
        | 'estadosTurno'
        | 'anotadores'
        | 'usuarios'
      >
    ) => {
      for (const val of items) {
        chips.push({
          label: `${prefix}: ${val}`,
          onRemove: () =>
            setFilters((f) => ({
              ...f,
              [key]: f[key].filter((x) => x !== val),
            })),
        });
      }
    };

    pushList('DPTO', filters.dptos, 'dptos');
    pushList('DESTINO', filters.caps, 'caps');
    pushList('ANOTADOR', filters.anotadores, 'anotadores');
    pushList('Usuario', filters.usuarios, 'usuarios');
    pushList('Esp.', filters.especialidades, 'especialidades');
    pushList('Prof.', filters.profesionales, 'profesionales');
    pushList('Slot', filters.estadosSlot, 'estadosSlot');
    pushList('Turno', filters.estadosTurno, 'estadosTurno');

    if (selectedDayFilter) {
      chips.push({
        label: `${
          selectedDayFilter.chart === 'fechaTur'
            ? 'Día del Turno'
            : 'Día que se Anotó'
        }: ${formatIsoToDisplay(selectedDayFilter.dateIso)}`,
        onRemove: () => setSelectedDayFilter(null),
      });
    }

    return chips;
  }, [filters, selectedDayFilter]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 min-h-16 py-2 px-4 lg:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-4 lg:gap-8">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filtros
            {activeFilterCount > 0 && (
              <span className="font-mono text-teal-700">
                ({activeFilterCount})
              </span>
            )}
          </button>

          {desktopFiltersCollapsed && (
            <button
              type="button"
              onClick={() => setDesktopFiltersCollapsed(false)}
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Filtros
              {activeFilterCount > 0 && (
                <span className="font-mono text-teal-700">
                  ({activeFilterCount})
                </span>
              )}
            </button>
          )}

          <a href="#top" className="min-w-0 flex items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt="Turnos Derivados entre clínicas"
              className="w-9 h-9 shrink-0 rounded-lg"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 leading-tight">
                  Tablero Derivados
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-100/85 border border-emerald-200 text-[11px] font-medium text-emerald-900 leading-tight whitespace-nowrap">
                  Desarrollado por Ing. Walter Casarino
                </span>
              </div>
            <div className="text-[11px] font-sans text-slate-500 leading-tight mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
              <span>
                Lectura:{' '}
                <span className="font-mono font-medium text-slate-700">
                  {lectura?.fechaRaw || (loading ? '...' : '—')}
                </span>
              </span>
              <span className="text-slate-300" aria-hidden="true">
                -
              </span>
              <span>
                Desde:{' '}
                <span className="font-mono font-medium text-slate-700">
                  {fechaTurRange.minDisplay}
                </span>
              </span>
              <span className="text-slate-300" aria-hidden="true">
                -
              </span>
              <span>
                Hasta:{' '}
                <span className="font-mono font-medium text-slate-700">
                  {fechaTurRange.maxDisplay}
                </span>
              </span>
            </div>
            </div>
          </a>
        </div>

        <nav
          aria-label="Vistas principales"
          className="hidden md:flex items-center gap-6 self-stretch -my-2"
        >
          {(
            [
              { id: 'resumen', label: 'Por CAPS' },
              { id: 'registros', label: 'Registros' },
              { id: 'graficos', label: 'Gráficos' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-full inline-flex items-center text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-teal-700 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            {loading ? 'Actualizando...' : 'Actualizar'}
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadDashboardPdf()}
            disabled={!canExportPdf || loading || exportingPdf}
            title={
              activeTab === 'resumen'
                ? 'Descargar tablero Por CAPS en PDF'
                : activeTab === 'graficos'
                  ? 'Descargar KPIs y Gráficos en PDF'
                  : 'Disponible en las secciones Por CAPS y Gráficos'
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            {exportingPdf ? 'Generando PDF...' : 'Descargar PDF'}
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-w-0">
        <FilterSidebar
          allRows={rows}
          filters={filters}
          onChange={setFilters}
          onReset={handleResetAllFilters}
          activeFilterCount={activeFilterCount}
          mobileOpen={mobileFiltersOpen}
          onCloseMobile={() => setMobileFiltersOpen(false)}
          desktopCollapsed={desktopFiltersCollapsed}
          onToggleDesktopCollapse={() =>
            setDesktopFiltersCollapsed((c) => !c)
          }
        />

        <main className="flex-1 min-w-0 p-4 lg:p-6 space-y-5">
          {/* Mobile view switcher */}
          <div className="flex md:hidden items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
            {(
              [
                { id: 'resumen', label: 'Por CAPS' },
                { id: 'registros', label: 'Registros' },
                { id: 'graficos', label: 'Gráficos' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Active Filter Controls (outside report capture for Registros / Gráficos) */}
          {activeTab !== 'resumen' && activeFilterChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 mr-1">
                Filtros aplicados:
              </span>
              {activeFilterChips.map((chip, i) => (
                <button
                  key={`${chip.label}-${i}`}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 hover:border-slate-300 text-slate-800 rounded-md transition-colors whitespace-nowrap"
                >
                  <span>{chip.label}</span>
                  <X className="w-3 h-3 text-slate-400 hover:text-slate-700" />
                </button>
              ))}
              <button
                type="button"
                onClick={handleResetAllFilters}
                className="text-xs font-medium text-teal-700 hover:text-teal-900 px-2 py-1"
              >
                Limpiar todos
              </button>
            </div>
          )}

          {/* Error Banner */}
          {dataError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-4 p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{dataError}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadData()}
                className="px-3 py-1.5 bg-white border border-rose-200 rounded text-rose-800 font-medium hover:bg-rose-100 whitespace-nowrap shrink-0"
              >
                Reintentar
              </button>
            </div>
          )}

          {/* KPI Strip + View Content */}
          {activeTab === 'graficos' && (
            <div ref={reportRef} className="space-y-5">
              <KpiStrip kpis={kpis} loading={loading && rows.length === 0} />
              <ChartsPanel
                rows={tableRows}
                lecturaFechaIso={lectura?.fechaIso}
                onDrillDown={handlePivotDrillDown}
              />
            </div>
          )}

          {activeTab === 'resumen' && (
            <div ref={reportRef} className="space-y-5">
              {activeFilterChips.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-slate-500 mr-1">
                    Filtros aplicados:
                  </span>
                  {activeFilterChips.map((chip, i) => (
                    <button
                      key={`${chip.label}-${i}`}
                      type="button"
                      onClick={chip.onRemove}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 hover:border-slate-300 text-slate-800 rounded-md transition-colors whitespace-nowrap"
                    >
                      <span>{chip.label}</span>
                      <X
                        data-pdf-ignore="true"
                        className="w-3 h-3 text-slate-400 hover:text-slate-700"
                      />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleResetAllFilters}
                    data-pdf-ignore="true"
                    className="text-xs font-medium text-teal-700 hover:text-teal-900 px-2 py-1"
                  >
                    Limpiar todos
                  </button>
                </div>
              )}
              <KpiStrip kpis={kpis} loading={loading && rows.length === 0} />
              <DailyLineCharts
                rows={filteredRows}
                selectedDay={selectedDayFilter}
                onSelectDay={handleSelectChartDay}
              />
              <PivotTableBuilder
                rows={tableRows}
                onDrillDown={handlePivotDrillDown}
              />
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
                <div className="space-y-5 min-w-0">
                  <AnotadorTable
                    rows={tableRows}
                    onDrillDown={handlePivotDrillDown}
                  />
                  <UsuarioTable
                    rows={tableRows}
                    onDrillDown={handlePivotDrillDown}
                  />
                </div>
                <SpecialtyTable
                  rows={tableRows}
                  onDrillDown={handlePivotDrillDown}
                />
                <ProfessionalTable
                  rows={tableRows}
                  onDrillDown={handlePivotDrillDown}
                />
              </div>
            </div>
          )}

          {activeTab === 'registros' && (
            <>
              <KpiStrip kpis={kpis} loading={loading && rows.length === 0} />
              <div className="space-y-5">
                <DailyLineCharts
                  rows={filteredRows}
                  selectedDay={selectedDayFilter}
                  onSelectDay={handleSelectChartDay}
                />
                <RecordsTable
                  rows={tableRows}
                  lecturaFechaIso={lectura?.fechaIso}
                />
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
