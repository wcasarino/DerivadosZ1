import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Download } from 'lucide-react';
import { DerivadoRow, PivotDimension } from '../types/dashboard';
import { downloadXlsx } from '../utils/analytics';

interface UsuarioTableProps {
  rows: DerivadoRow[];
  onDrillDown?: (dim: PivotDimension, rawKey: string) => void;
}

type UsuarioSortCol = 'usuario' | 'caps' | 'otroCaps';

interface UsuarioStats {
  otroCaps: number;
  anotadores: Set<string>;
}

interface UsuarioRow {
  key: string;
  label: string;
  caps: string;
  singleCaps: string | null;
  otroCaps: number;
}

function createStats(): UsuarioStats {
  return {
    otroCaps: 0,
    anotadores: new Set<string>(),
  };
}

function fmtInt(n: number): string {
  return n.toLocaleString('es-AR');
}

function fmtRoundedPct(part: number, total: number): string {
  if (total <= 0) return '0%';
  return `${Math.round((part / total) * 100)}%`;
}

function truncateChars(text: string, maxChars = 20): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars).trimEnd()}…`;
}

export function UsuarioTable({ rows, onDrillDown }: UsuarioTableProps) {
  const [sortCol, setSortCol] = useState<UsuarioSortCol>('usuario');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const summary = useMemo(() => {
    let grandOtroCaps = 0;
    const map = new Map<string, UsuarioStats>();

    for (const r of rows) {
      const slotNorm = r.estadoSlot.trim().toLowerCase();
      const capsNorm = r.caps.trim().toLowerCase();
      const anotNorm = r.anotador.trim().toLowerCase();
      const hasCapsAndAnotador =
        r.caps !== 'Sin CAPS' && r.anotador !== 'Sin anotador';
      const isSameCaps = hasCapsAndAnotador && anotNorm === capsNorm;
      const isDerivado = slotNorm === 'asignado' && !isSameCaps;

      if (isDerivado) {
        grandOtroCaps++;
      }

      const rawUsuario = r.usuario.trim();
      if (!rawUsuario && !isDerivado) {
        continue;
      }

      const key = rawUsuario || 'Sin usuario';
      let s = map.get(key);
      if (!s) {
        s = createStats();
        map.set(key, s);
      }
      if (isDerivado) {
        s.otroCaps++;
      }
      if (r.anotador && r.anotador !== 'Sin anotador') {
        s.anotadores.add(r.anotador);
      }
    }

    const builtRows: UsuarioRow[] = [];
    for (const [usuario, s] of map.entries()) {
      const sortedAnotadores = Array.from(s.anotadores).sort((a, b) =>
        a.localeCompare(b, 'es')
      );
      builtRows.push({
        key: usuario,
        label: usuario,
        caps:
          sortedAnotadores.length > 0
            ? sortedAnotadores.join(', ')
            : 'Sin anotador',
        singleCaps: sortedAnotadores.length === 1 ? sortedAnotadores[0] : null,
        otroCaps: s.otroCaps,
      });
    }

    return {
      rows: builtRows,
      grandOtroCaps,
    };
  }, [rows]);

  const sortedRows = useMemo(() => {
    const copy = [...summary.rows];
    copy.sort((a, b) => {
      if (sortCol === 'usuario') {
        const cmp = a.label.localeCompare(b.label, 'es');
        return sortDir === 'asc' ? cmp : -cmp;
      }

      if (sortCol === 'caps') {
        const cmp = a.caps.localeCompare(b.caps, 'es');
        if (cmp !== 0) return sortDir === 'asc' ? cmp : -cmp;
        return a.label.localeCompare(b.label, 'es');
      }

      const va = a.otroCaps;
      const vb = b.otroCaps;
      if (va !== vb) return sortDir === 'asc' ? va - vb : vb - va;
      return a.label.localeCompare(b.label, 'es');
    });
    return copy;
  }, [summary.rows, sortCol, sortDir]);

  const toggleSort = (target: UsuarioSortCol) => {
    if (sortCol === target) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(target);
      setSortDir(target === 'otroCaps' ? 'desc' : 'asc');
    }
  };

  const renderSortIcon = (target: UsuarioSortCol) => {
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
    const headers = ['Usuario', 'CAPS', 'Derivados'];
    const totalDerivados = summary.grandOtroCaps;

    const exportRows: (string | number)[][] = [];
    for (const row of sortedRows) {
      exportRows.push([
        row.label,
        row.caps,
        `${row.otroCaps} (${fmtRoundedPct(row.otroCaps, totalDerivados)})`,
      ]);
    }

    exportRows.push([
      'Total General',
      '',
      `${totalDerivados} (${fmtRoundedPct(totalDerivados, totalDerivados)})`,
    ]);

    downloadXlsx(
      'por-usuario.xlsx',
      'Por Usuario',
      headers,
      exportRows
    );
  };

  return (
    <section
      aria-label="Por Usuario"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Por Usuario
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Usuario · CAPS (Anotador) · Derivados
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
                <th className="sticky left-0 z-30 bg-slate-100 px-3.5 py-2.5 text-xs font-semibold text-slate-700 border-r border-slate-200 min-w-[125px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('usuario')}
                    className="group inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
                  >
                    <span>Usuario</span>
                    {renderSortIcon('usuario')}
                  </button>
                </th>
                <th className="px-3.5 py-2.5 text-xs font-semibold text-slate-700 border-r border-slate-200 whitespace-nowrap min-w-[115px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('caps')}
                    className="group inline-flex items-center gap-1 hover:text-teal-700 transition-colors"
                  >
                    <span>CAPS</span>
                    {renderSortIcon('caps')}
                  </button>
                </th>
                <th className="px-3.5 py-2.5 text-right text-xs font-semibold text-sky-800 bg-sky-50/60 whitespace-nowrap min-w-[100px]">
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
                  <td className="sticky left-0 z-10 bg-white px-3.5 py-2 border-r border-slate-200 font-medium text-slate-900 whitespace-nowrap">
                    {onDrillDown ? (
                      <button
                        type="button"
                        onClick={() => onDrillDown('usuario', row.key)}
                        title={`${row.label} (clic para filtrar)`}
                        className="text-left hover:text-teal-700 hover:underline transition-colors block"
                      >
                        {truncateChars(row.label, 20)}
                      </button>
                    ) : (
                      <span title={row.label} className="block">
                        {truncateChars(row.label, 20)}
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-2 border-r border-slate-200 text-slate-700 whitespace-nowrap">
                    {onDrillDown && row.singleCaps ? (
                      <button
                        type="button"
                        onClick={() => onDrillDown('anotador', row.singleCaps!)}
                        title={`${row.caps} (clic para filtrar)`}
                        className="text-left hover:text-teal-700 hover:underline transition-colors block"
                      >
                        {truncateChars(row.caps, 18)}
                      </button>
                    ) : (
                      <span title={row.caps} className="block">
                        {truncateChars(row.caps, 18)}
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-2 text-right font-mono tabular-nums font-medium text-sky-800 bg-sky-50/30 whitespace-nowrap">
                    <span>{fmtInt(row.otroCaps)}</span>{' '}
                    <span className="text-[11px] font-normal text-sky-700/80">
                      ({fmtRoundedPct(row.otroCaps, summary.grandOtroCaps)})
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>

            <tfoot className="sticky bottom-0 z-20 bg-slate-100 border-t-2 border-slate-300 text-xs font-semibold text-slate-900">
              <tr>
                <td className="sticky left-0 z-30 bg-slate-100 px-3.5 py-2.5 border-r border-slate-200">
                  Total General ({sortedRows.length.toLocaleString('es-AR')} usuarios)
                </td>
                <td className="px-3.5 py-2.5 border-r border-slate-200 text-slate-500">
                  —
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-sky-800 bg-sky-50/40 whitespace-nowrap">
                  <span>{fmtInt(summary.grandOtroCaps)}</span>{' '}
                  <span className="text-[11px] font-medium text-sky-700/80">
                    ({fmtRoundedPct(summary.grandOtroCaps, summary.grandOtroCaps)})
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
