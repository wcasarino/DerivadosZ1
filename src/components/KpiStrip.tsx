import { KpiMetrics } from '../types/dashboard';

interface KpiStripProps {
  kpis: KpiMetrics;
  loading?: boolean;
}

function fmtInt(n: number): string {
  return n.toLocaleString('es-AR');
}

export function KpiStrip({ kpis, loading = false }: KpiStripProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="bg-white border border-slate-200 rounded-lg p-4 h-[108px] animate-pulse"
          >
            <div className="h-3 w-24 bg-slate-200 rounded mb-4" />
            <div className="h-7 w-28 bg-slate-200 rounded mb-3" />
            <div className="h-3 w-32 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <section
      aria-label="Indicadores clave de rendimiento"
      className="grid grid-cols-1 sm:grid-cols-2 gap-4"
    >
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
        <span className="text-xs font-medium text-slate-500">
          Turnos Derivados
        </span>
        <div className="mt-2 font-mono text-2xl font-semibold text-sky-700 tabular-nums tracking-tight">
          {fmtInt(kpis.otroCaps)}
        </div>
        <div className="mt-2 h-4" aria-hidden="true" />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
        <span className="text-xs font-medium text-slate-500">
          Asistencia
        </span>
        <div className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums tracking-tight">
          {kpis.asistenciaPct}%
        </div>
        <div className="mt-2 text-xs text-slate-600 font-mono tabular-nums truncate">
          {fmtInt(kpis.asistenciaAdmisionados)} de {fmtInt(kpis.asistenciaAsignados)} asignados (&lt; lectura)
        </div>
      </div>
    </section>
  );
}
