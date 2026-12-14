import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Download } from 'lucide-react';
import { DerivadoRow, PivotDimension } from '../types/dashboard';
import { downloadXlsx } from '../utils/analytics';

interface AnotadorTableProps {
  rows: DerivadoRow[];
  onDrillDown?: (dim: PivotDimension, rawKey: string) => void;
}

type AnotadorSortCol = 'anotador' | 'otroCaps';

interface AnotadorStats {
  otroCaps: number;
}

interface AnotadorRow extends AnotadorStats {
  key: string;
  label: string;
}

function createStats(): AnotadorStats {
  return {
    otroCaps: 0,
  };
}

function fmtInt(n: number): string {
  return n.toLocaleString('es-AR');
}

function fmtRoundedPct(part: number, total: number): string {
  if (total <= 0) return '0%';
  return `${Math.round((part / total) * 100)}%`;
}

export function AnotadorTable({ rows, onDrillDown }: AnotadorTableProps) {
  const [sortCol, setSortCol] = useState<AnotadorSortCol>('anotador');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const summary = useMemo(() => {
    const grand = createStats();
    const map = new Map<string, AnotadorStats>();

    for (const r of rows) {
      const slotNorm = r.estadoSlot.trim().toLowerCase();
      const capsNorm = r.caps.trim().toLowerCase();
      const anotNorm = r.anotador.trim().toLowerCase();
      const hasCapsAndAnotador =
        r.caps !== 'Sin CAPS' && r.anotador !== 'Sin anotador';
      const isSameCaps = hasCapsAndAnotador && anotNorm === capsNorm;
      const isDerivado = slotNorm === 'asignado' && !isSameCaps;

      if (isDerivado) {
        grand.otroCaps++;
      }

      if (r.anotador === 'Sin anotador' && !isDerivado) {
        continue;
      }

      let s = map.get(r.anotador);
      if (!s) {
        s = createStats();
        map.set(r.anotador, s);
      }
      if (isDerivado) {
        s.otroCaps++;
      }
    }

    const builtRows: AnotadorRow[] = [];
    for (const [anotador, s] of map.entries()) {
      builtRows.push({
        ...s,
        key: anotador,
        label: anotador,
      });
    }

    return {
      rows: builtRows,
      grand,
    };
  }, [rows]);

  const sortedRows = useMemo(() => {
    const copy = [...summary.rows];
    copy.sort((a, b) => {
      if (sortCol === 'anotador') {
        const cmp = a.label.localeCompare(b.label, 'es');
        return sortDir === 'asc' ? cmp : -cmp;
      }

      const va = a.otroCaps;
      const vb = b.otroCaps;
      if (va !== vb) return sortDir === 'asc' ? va - vb : vb - va;
      return a.label.localeCompare(b.label, 'es');
    });
    return copy;
  }, [summary.rows, sortCol, sortDir]);

  const toggleSort = (target: AnotadorSortCol) => {
    if (sortCol === target) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(target);
      setSortDir(target === 'anotador' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (target: AnotadorSortCol) => {
    if (sortCol === target) {
      return sortDir === 'asc' ? (
        <ArrowUp className="w-3 h-3 text-teal-700 shrink-0" />
      ) : (
        <ArrowDown className="w-3 h-3 text-teal-700 shrink-0" />
      );
    }
    return (
      <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
    );
  };

  const handleExportXlsx = () => {
    const headers = ['CAPS Anotador', 'Derivados'];
    const totalDerivados = summary.grand.otroCaps;

    const exportRows: (string | number)[][] = [];
    for (const row of sortedRows) {
      exportRows.push([
        row.label,
        `${row.otroCaps} (${fmtRoundedPct(row.otroCaps, totalDerivados)})`,
      ]);
    }

    exportRows.push([
      'Total General',
      `${totalDerivados} (${fmtRoundedPct(totalDerivados, totalDerivados)})`,
    ]);

    downloadXlsx(
      'por-caps-anotador.xlsx',
      'Por CAPS Anotador',
      headers,
      exportRows
    );
  };

  return (
    <section
      aria-label="Por CAPS Anotador"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Por CAPS Anotador
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            CAPS Anotador · Derivados
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportXlsx}
            disabled={sortedRows.length === 0}
            data-pdf-ignore="true"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar XLSX
          </button>
        </div>
      </div>

      {/* Table */}
      {sortedRows.length === 0 ? (
        <div className="py-16 px-4 text-center">
          <p className="text-sm font-medium text-slate-700">
            No hay registros que coincidan con los filtros seleccionados.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Ajusta o limpia los filtros en el panel lateral para recalcular la tabla.
          </p>
        </div>
      ) : (
        <div
          data-pdf-scroll="true"
          className="overflow-x-auto max-h-[600px] overflow-y-auto"
        >
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-20 bg-slate-100 border-b border-slate-200">
              <tr>
                <th className="sticky left-0 z-30 bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-700 border-r border-slate-200 min-w-[140px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('anotador')}
                    className="group inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
                  >
                    <span>CAPS Anotador</span>
                    {renderSortIcon('anotador')}
                  </button>
                </th>
                <th className="px-3.5 py-2.5 text-right text-xs font-semibold text-sky-800 bg-sky-50/60 whitespace-nowrap min-w-[105px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('otroCaps')}
                    className="group inline-flex items-center justify-end gap-1 w-full hover:text-sky-950 transition-colors"
                  >
                    {renderSortIcon('otroCaps')}
                    <span>Derivados</span>
                  </button>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 text-xs">
              {sortedRows.map((row) => (
                <tr
                  key={row.key}
                  className="hover:bg-slate-50 transition-colors"
                >
                  <td className="sticky left-0 z-10 bg-white px-4 py-2 border-r border-slate-200 font-medium text-slate-900">
                    {onDrillDown ? (
                      <button
                        type="button"
                        onClick={() => onDrillDown('anotador', row.key)}
                        title="Filtrar tablero por este CAPS Anotador"
                        className="truncate text-left hover:text-teal-700 hover:underline transition-colors max-w-full block"
                      >
                        {row.label}
                      </button>
                    ) : (
                      <span className="truncate block">{row.label}</span>
                    )}
                  </td>
                  <td className="px-3.5 py-2 text-right font-mono tabular-nums font-medium text-sky-800 bg-sky-50/30 whitespace-nowrap">
                    <span>{fmtInt(row.otroCaps)}</span>{' '}
                    <span className="text-[11px] font-normal text-sky-700/80">
                      ({fmtRoundedPct(row.otroCaps, summary.grand.otroCaps)})
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>

            <tfoot className="sticky bottom-0 z-20 bg-slate-100 border-t-2 border-slate-300 text-xs font-semibold text-slate-900">
              <tr>
                <td className="sticky left-0 z-30 bg-slate-100 px-4 py-2.5 border-r border-slate-200">
                  Total General ({sortedRows.length.toLocaleString('es-AR')} CAPS)
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-sky-800 bg-sky-50/40 whitespace-nowrap">
                  <span>{fmtInt(summary.grand.otroCaps)}</span>{' '}
                  <span className="text-[11px] font-medium text-sky-700/80">
                    ({fmtRoundedPct(summary.grand.otroCaps, summary.grand.otroCaps)})
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
