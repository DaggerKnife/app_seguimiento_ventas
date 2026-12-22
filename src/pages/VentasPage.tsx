import { CheckCircle2, Edit3, PackageCheck, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { softDeleteVenta } from '../db/database';
import type { EstadoVenta, Venta } from '../types/models';
import { formatCurrency, formatShortDate } from '../utils/format';
import { formatQty } from '../utils/inventory';

interface VentasPageProps {
  ventas: Venta[];
  currencyCode: string;
  onNewVenta: () => void;
  onEditVenta: (venta: Venta) => void;
  onQuickDeliver: (venta: Venta) => void;
  onQuickPay: (venta: Venta) => void;
  onChanged: (message: string) => void;
}

export function VentasPage({
  ventas,
  currencyCode,
  onNewVenta,
  onEditVenta,
  onQuickDeliver,
  onQuickPay,
  onChanged,
}: VentasPageProps) {
  const [search, setSearch] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<'Todos' | EstadoVenta>('Todos');
  const [medioFilter, setMedioFilter] = useState<'Todos' | 'Efectivo' | 'Transferencia'>('Todos');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ventas.filter((v) => {
      if (estadoFilter !== 'Todos' && v.estado !== estadoFilter) return false;
      if (medioFilter !== 'Todos' && v.medio_pago !== medioFilter) return false;
      if (!q) return true;
      return (
        v.cliente_nombre.toLowerCase().includes(q) ||
        v.producto.toLowerCase().includes(q) ||
        v.notas.toLowerCase().includes(q)
      );
    });
  }, [ventas, search, estadoFilter, medioFilter]);

  const totalFiltered = useMemo(
    () =>
      filtered
        .filter((v) => v.estado !== 'Cancelado')
        .reduce((acc, v) => acc + v.total, 0),
    [filtered]
  );

  const handleDelete = async (v: Venta) => {
    const confirmed = window.confirm(
      `¿Eliminar el pedido de "${v.cliente_nombre}" (${v.producto})? El stock descontado se devolverá.`
    );
    if (!confirmed) return;
    await softDeleteVenta(v.id);
    onChanged('Pedido eliminado y stock devuelto.');
  };

  return (
    <div className="space-y-3 pb-16">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          placeholder="Buscar cliente, artículo o nota..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {(['Todos', 'Pendiente', 'Entregado', 'Pagado', 'Cancelado'] as const).map((est) => (
          <button
            key={est}
            type="button"
            onClick={() => setEstadoFilter(est)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              estadoFilter === est
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {est}
          </button>
        ))}

        <select
          value={medioFilter}
          onChange={(e) =>
            setMedioFilter(e.target.value as 'Todos' | 'Efectivo' | 'Transferencia')
          }
          className="ml-auto rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none"
        >
          <option value="Todos">Pago: Todos</option>
          <option value="Transferencia">Transferencia</option>
          <option value="Efectivo">Efectivo</option>
        </select>
      </div>

      <div className="flex items-center justify-between rounded-xl bg-indigo-50/80 px-3.5 py-2 text-xs">
        <span className="font-medium text-indigo-800">{filtered.length} pedidos mostrados</span>
        <span className="font-bold text-indigo-950">
          Subtotal activo: {formatCurrency(totalFiltered, currencyCode)}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">No hay ventas para mostrar</p>
          <p className="mt-1 text-xs text-slate-500">
            Toca el botón + para registrar tu primer pedido.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((v) => {
            const badgeClass =
              v.estado === 'Pagado'
                ? 'bg-emerald-100 text-emerald-800'
                : v.estado === 'Entregado'
                  ? 'bg-sky-100 text-sky-800'
                  : v.estado === 'Pendiente'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-700';

            return (
              <article
                key={v.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeClass}`}>
                        {v.estado}
                      </span>
                      {v.medio_pago !== 'N/A' && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          {v.medio_pago}
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400">
                        {formatShortDate(v.fecha_encargo)}
                      </span>
                    </div>
                    <h3 className="mt-1.5 truncate text-sm font-bold text-slate-900">
                      {v.cliente_nombre}
                    </h3>
                    <p className="text-xs font-medium text-slate-700">{v.producto}</p>

                    {v.consumo_insumos && v.consumo_insumos.length > 0 && v.estado !== 'Cancelado' && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {v.consumo_insumos.map((c) => (
                          <span
                            key={c.insumo_id}
                            className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800"
                          >
                            -{formatQty(c.cantidad, c.unidad)} {c.insumo_nombre}
                          </span>
                        ))}
                      </div>
                    )}

                    {v.notas && (
                      <p className="mt-1 text-[11px] italic text-slate-500">{v.notas}</p>
                    )}
                  </div>

                  <div className="shrink-0 text-right">
                    <p
                      className={`text-base font-extrabold ${
                        v.estado === 'Cancelado'
                          ? 'text-slate-400 line-through'
                          : 'text-slate-900'
                      }`}
                    >
                      {formatCurrency(v.total, currencyCode)}
                    </p>
                    {v.fecha_entrega && v.estado !== 'Cancelado' && (
                      <p className="text-[10px] text-sky-600">
                        Entr. {formatShortDate(v.fecha_entrega)}
                      </p>
                    )}
                    {v.estado === 'Pagado' && v.fecha_pago && (
                      <p className="text-[10px] text-emerald-600">
                        Pag. {formatShortDate(v.fecha_pago)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5">
                  {(v.estado === 'Pendiente' || v.estado === 'Entregado') && (
                    <div className="mr-auto flex flex-wrap items-center gap-1.5">
                      {v.estado === 'Pendiente' && (
                        <button
                          type="button"
                          onClick={() => onQuickDeliver(v)}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1.5 text-xs font-bold text-sky-700"
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          Entregar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onQuickPay(v)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {v.estado === 'Entregado' ? 'Marcar pagado' : 'Cobrar'}
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditVenta(v)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(v)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Eliminar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={onNewVenta}
        aria-label="Nueva venta"
        className="fixed bottom-20 right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg active:scale-95"
      >
        <Plus className="h-7 w-7" />
      </button>
    </div>
  );
}
