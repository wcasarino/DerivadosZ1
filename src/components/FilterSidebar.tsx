import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { DerivadoRow, FilterState } from '../types/dashboard';
import {
  FacetOption,
  FacetRowKey,
  getCrossFilteredDateBounds,
  getCrossFilteredFacetOptions,
} from '../utils/analytics';

interface FilterSidebarProps {
  allRows: DerivadoRow[];
  filters: FilterState;
  onChange: (next: FilterState) => void;
  onReset: () => void;
  activeFilterCount: number;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  desktopCollapsed?: boolean;
  onToggleDesktopCollapse?: () => void;
}

interface FacetSectionProps {
  title: string;
  options: FacetOption[];
  selected: string[];
  onToggle: (value: string) => void;
  onClearSection: () => void;
  searchable?: boolean;
  defaultOpen?: boolean;
  compact?: boolean;
}

function FacetSection({
  title,
  options,
  selected,
  onToggle,
  onClearSection,
  searchable = false,
  defaultOpen = false,
  compact = false,
}: FacetSectionProps) {
  const [open, setOpen] = useState(defaultOpen || selected.length > 0);
  const [query, setQuery] = useState('');

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.value.toLowerCase().includes(q));
  }, [options, query]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  return (
    <div
      className={
        compact
          ? 'rounded-md border border-slate-200/80 bg-slate-50/40 p-2 min-w-0'
          : 'border-b border-slate-200 py-3'
      }
    >
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`flex items-center gap-1 text-left font-semibold text-slate-800 hover:text-teal-700 transition-colors min-w-0 flex-1 ${
            compact ? 'text-[11px] py-0.5' : 'text-xs py-1'
          }`}
        >
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          )}
          <span className="truncate">{title}</span>
          {selected.length > 0 && (
            <span className="ml-0.5 font-mono text-[10px] text-teal-700 tabular-nums shrink-0">
              ({selected.length})
            </span>
          )}
        </button>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={onClearSection}
            className="text-[10px] text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0 px-1 py-0.5"
          >
            Limpiar
          </button>
        )}
      </div>

      {open && (
        <div className="mt-2 space-y-1.5">
          {searchable && options.length > 6 && (
            <div className="relative">
              <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={compact ? 'Filtrar...' : `Filtrar ${title.toLowerCase()}...`}
                className={`w-full pr-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600 text-slate-800 ${
                  compact ? 'pl-6 py-1 text-[11px]' : 'pl-7 py-1.5'
                }`}
              />
            </div>
          )}

          <div className="max-h-48 overflow-y-auto space-y-0.5 pr-0.5">
            {filteredOptions.length === 0 ? (
              <p className="text-[11px] text-slate-400 py-2 px-1">
                Sin coincidencias
              </p>
            ) : (
              filteredOptions.map((opt) => {
                const checked = selectedSet.has(opt.value);
                const disabled = opt.count === 0 && !checked;
                return (
                  <label
                    key={opt.value}
                    className={`flex items-center justify-between gap-1.5 rounded transition-colors ${
                      compact ? 'px-1 py-1 text-[11px]' : 'px-1.5 py-1.5 text-xs'
                    } ${
                      disabled
                        ? 'opacity-45 cursor-not-allowed text-slate-400'
                        : checked
                          ? 'bg-teal-50/70 text-teal-900 font-medium cursor-pointer'
                          : 'text-slate-700 hover:bg-slate-100/80 cursor-pointer'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => {
                          if (!disabled) onToggle(opt.value);
                        }}
                        className="rounded border-slate-300 text-teal-700 focus:ring-teal-600 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                      />
                      <span className="truncate" title={opt.value}>
                        {opt.value}
                      </span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                      {opt.count.toLocaleString('es-AR')}
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface DateRangeSectionProps {
  title: string;
  desde: string;
  hasta: string;
  minDate?: string;
  maxDate?: string;
  onChangeDesde: (value: string) => void;
  onChangeHasta: (value: string) => void;
  onClear: () => void;
  defaultOpen?: boolean;
}

function DateRangeSection({
  title,
  desde,
  hasta,
  minDate,
  maxDate,
  onChangeDesde,
  onChangeHasta,
  onClear,
  defaultOpen = true,
}: DateRangeSectionProps) {
  const hasValue = Boolean(desde || hasta);
  const [open, setOpen] = useState(defaultOpen || hasValue);

  return (
    <div className="rounded-md border border-slate-200/80 bg-slate-50/40 p-2 min-w-0">
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-1 text-left text-[11px] font-semibold text-slate-800 hover:text-teal-700 transition-colors min-w-0 flex-1 py-0.5"
        >
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          )}
          <span className="truncate">{title}</span>
          {hasValue && (
            <span className="ml-0.5 font-mono text-[10px] text-teal-700 tabular-nums shrink-0">
              ({(desde ? 1 : 0) + (hasta ? 1 : 0)})
            </span>
          )}
        </button>
        {hasValue && (
          <button
            type="button"
            onClick={onClear}
            className="text-[10px] text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0 px-1 py-0.5"
          >
            Limpiar
          </button>
        )}
      </div>

      {open && (
        <div className="mt-1.5 space-y-1.5">
          <label className="block text-[10px] text-slate-500">
            <span className="block mb-0.5">Desde</span>
            <input
              type="date"
              aria-label={`${title} desde`}
              value={desde}
              min={minDate || undefined}
              max={maxDate || undefined}
              onChange={(e) => onChangeDesde(e.target.value)}
              className="w-full min-w-0 px-1.5 py-1 text-[11px] font-mono bg-white border border-slate-200 rounded focus:outline-none focus:border-teal-600 text-slate-800"
            />
          </label>
          <label className="block text-[10px] text-slate-500">
            <span className="block mb-0.5">Hasta</span>
            <input
              type="date"
              aria-label={`${title} hasta`}
              value={hasta}
              min={minDate || undefined}
              max={maxDate || undefined}
              onChange={(e) => onChangeHasta(e.target.value)}
              className="w-full min-w-0 px-1.5 py-1 text-[11px] font-mono bg-white border border-slate-200 rounded focus:outline-none focus:border-teal-600 text-slate-800"
            />
          </label>
        </div>
      )}
    </div>
  );
}

export function FilterSidebar({
  allRows,
  filters,
  onChange,
  onReset,
  activeFilterCount,
  mobileOpen = false,
  onCloseMobile,
  desktopCollapsed = false,
  onToggleDesktopCollapse,
}: FilterSidebarProps) {
  const masterValues = useMemo(() => {
    const collect = (key: FacetRowKey) => {
      const set = new Set<string>();
      for (const r of allRows) {
        set.add(r[key]);
      }
      return Array.from(set);
    };
    return {
      dpto: collect('dpto'),
      caps: collect('caps'),
      anotador: collect('anotador'),
      especialidad: collect('especialidad'),
      profesional: collect('profesional'),
    };
  }, [allRows]);

  const facets = useMemo(() => {
    return {
      dpto: getCrossFilteredFacetOptions(
        allRows,
        masterValues.dpto,
        filters,
        'dpto',
        'dptos'
      ),
      caps: getCrossFilteredFacetOptions(
        allRows,
        masterValues.caps,
        filters,
        'caps',
        'caps'
      ),
      anotador: getCrossFilteredFacetOptions(
        allRows,
        masterValues.anotador,
        filters,
        'anotador',
        'anotadores'
      ),
      especialidad: getCrossFilteredFacetOptions(
        allRows,
        masterValues.especialidad,
        filters,
        'especialidad',
        'especialidades'
      ),
      profesional: getCrossFilteredFacetOptions(
        allRows,
        masterValues.profesional,
        filters,
        'profesional',
        'profesionales'
      ),
    };
  }, [allRows, masterValues, filters]);

  const dateBounds = useMemo(() => {
    return {
      fechaTur: getCrossFilteredDateBounds(allRows, filters, 'fechaTur'),
      fechaReg: getCrossFilteredDateBounds(allRows, filters, 'fechaReg'),
    };
  }, [allRows, filters]);

  const toggleItem = (
    field: keyof Pick<
      FilterState,
      'dptos' | 'caps' | 'anotadores' | 'especialidades' | 'profesionales'
    >,
    value: string
  ) => {
    const current = filters[field];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    onChange({ ...filters, [field]: next });
  };

  const content = (
    <div className="flex flex-col h-full bg-white">
      <div className="flex items-center justify-between px-3.5 py-3.5 border-b border-slate-200">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">Filtros</h2>
          {activeFilterCount > 0 && (
            <span className="font-mono text-xs text-teal-700 tabular-nums">
              · {activeFilterCount} activos
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              Limpiar
            </button>
          )}
          {onToggleDesktopCollapse && (
            <button
              type="button"
              onClick={onToggleDesktopCollapse}
              title="Colapsar filtros"
              aria-label="Colapsar filtros"
              className="hidden lg:inline-flex items-center justify-center p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Cerrar panel de filtros"
              className="lg:hidden p-1 text-slate-500 hover:text-slate-900 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 pb-6">
        {/* FechaTur y FechaReg uno al lado del otro */}
        <div className="border-b border-slate-200 py-3">
          <div className="grid grid-cols-2 gap-2 items-start">
            <DateRangeSection
              title="FechaTur"
              desde={filters.fechaDesde}
              hasta={filters.fechaHasta}
              minDate={dateBounds.fechaTur.min}
              maxDate={dateBounds.fechaTur.max}
              onChangeDesde={(v) => onChange({ ...filters, fechaDesde: v })}
              onChangeHasta={(v) => onChange({ ...filters, fechaHasta: v })}
              onClear={() =>
                onChange({ ...filters, fechaDesde: '', fechaHasta: '' })
              }
              defaultOpen={true}
            />

            <DateRangeSection
              title="FechaReg"
              desde={filters.fechaRegDesde}
              hasta={filters.fechaRegHasta}
              minDate={dateBounds.fechaReg.min}
              maxDate={dateBounds.fechaReg.max}
              onChangeDesde={(v) => onChange({ ...filters, fechaRegDesde: v })}
              onChangeHasta={(v) => onChange({ ...filters, fechaRegHasta: v })}
              onClear={() =>
                onChange({ ...filters, fechaRegDesde: '', fechaRegHasta: '' })
              }
              defaultOpen={true}
            />
          </div>
        </div>

        <FacetSection
          title="Departamento (DPTO)"
          options={facets.dpto}
          selected={filters.dptos}
          onToggle={(v) => toggleItem('dptos', v)}
          onClearSection={() => onChange({ ...filters, dptos: [] })}
          defaultOpen={true}
        />

        {/* Dos filtros CAPS uno al lado del otro: DESTINO (col B) y ANOTADOR (col H) */}
        <div className="border-b border-slate-200 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
            CAPS
          </div>
          <div className="grid grid-cols-2 gap-2 items-start">
            <FacetSection
              title="DESTINO"
              options={facets.caps}
              selected={filters.caps}
              onToggle={(v) => toggleItem('caps', v)}
              onClearSection={() => onChange({ ...filters, caps: [] })}
              searchable
              compact
            />

            <FacetSection
              title="ANOTADOR"
              options={facets.anotador}
              selected={filters.anotadores}
              onToggle={(v) => toggleItem('anotadores', v)}
              onClearSection={() => onChange({ ...filters, anotadores: [] })}
              searchable
              compact
            />
          </div>
        </div>

        <FacetSection
          title="Especialidad"
          options={facets.especialidad}
          selected={filters.especialidades}
          onToggle={(v) => toggleItem('especialidades', v)}
          onClearSection={() => onChange({ ...filters, especialidades: [] })}
          searchable
        />

        <FacetSection
          title="Profesional"
          options={facets.profesional}
          selected={filters.profesionales}
          onToggle={(v) => toggleItem('profesionales', v)}
          onClearSection={() => onChange({ ...filters, profesionales: [] })}
          searchable
        />
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent / collapsible sidebar */}
      {desktopCollapsed ? (
        <aside className="hidden lg:flex w-11 shrink-0 border-r border-slate-200 bg-white flex-col items-center py-3">
          <div className="sticky top-20 flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={onToggleDesktopCollapse}
              title="Mostrar filtros"
              aria-label="Mostrar filtros"
              className="p-2 rounded-md text-slate-600 hover:text-teal-700 hover:bg-teal-50 border border-slate-200 transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
            {activeFilterCount > 0 && (
              <span
                title={`${activeFilterCount} filtros activos`}
                className="font-mono text-[11px] font-semibold text-teal-700 tabular-nums"
              >
                {activeFilterCount}
              </span>
            )}
          </div>
        </aside>
      ) : (
        <aside className="hidden lg:block w-[348px] shrink-0 border-r border-slate-200 bg-white">
          <div className="sticky top-0 h-[calc(100vh-57px)]">{content}</div>
        </aside>
      )}

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
          />
          <aside className="relative w-[356px] max-w-[92vw] h-full bg-white border-r border-slate-200 z-10 shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
