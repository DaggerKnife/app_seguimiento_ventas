import {
  ChevronDown,
  ChevronUp,
  Edit3,
  Phone,
  Plus,
  Search,
  Tag,
  Trash2,
  User,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { softDeleteCliente, softDeleteProducto } from '../db/database';
import type { Cliente, ProductoCatalogo, Venta } from '../types/models';
import { formatCurrency, formatShortDate } from '../utils/format';
import { estimateRecipeCost, formatQty, type StockBalance } from '../utils/inventory';

interface ClientesCatalogoPageProps {
  clientes: Cliente[];
  catalogo: ProductoCatalogo[];
  ventas: Venta[];
  stockBalanceMap: Map<string, StockBalance>;
  currencyCode: string;
  onNewCliente: () => void;
  onEditCliente: (cliente: Cliente) => void;
  onNewProducto: () => void;
  onEditProducto: (producto: ProductoCatalogo) => void;
  onChanged: (message: string) => void;
}

export function ClientesCatalogoPage({
  clientes,
  catalogo,
  ventas,
  stockBalanceMap,
  currencyCode,
  onNewCliente,
  onEditCliente,
  onNewProducto,
  onEditProducto,
  onChanged,
}: ClientesCatalogoPageProps) {
  const [subTab, setSubTab] = useState<'clientes' | 'catalogo'>('clientes');
  const [search, setSearch] = useState('');
  const [expandedClientId, setExpandedClientId] = useState<string | null>(null);

  const clientStatsMap = useMemo(() => {
    const map = new Map<
      string,
      { totalPagado: number; totalPendiente: number; pedidos: Venta[] }
    >();
    for (const v of ventas) {
      const key = v.cliente_id || `name:${v.cliente_nombre.toLowerCase()}`;
      const entry = map.get(key) ?? { totalPagado: 0, totalPendiente: 0, pedidos: [] };
      entry.pedidos.push(v);
      if (v.estado === 'Pagado') entry.totalPagado += v.total;
      if (v.estado === 'Pendiente' || v.estado === 'Entregado') entry.totalPendiente += v.total;
      map.set(key, entry);
    }
    return map;
  }, [ventas]);

  const filteredClientes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clientes;
    return clientes.filter(
      (c) =>
        c.nombre.toLowerCase().includes(q) ||
        c.telefono.toLowerCase().includes(q) ||
        c.contacto_extra.toLowerCase().includes(q)
    );
  }, [clientes, search]);

  const filteredCatalogo = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return catalogo;
    return catalogo.filter(
      (p) => p.nombre.toLowerCase().includes(q) || p.categoria.toLowerCase().includes(q)
    );
  }, [catalogo, search]);

  const handleDeleteCliente = async (c: Cliente) => {
    if (!window.confirm(`¿Eliminar al cliente "${c.nombre}"? Sus ventas históricas se mantendrán.`)) {
      return;
    }
    await softDeleteCliente(c.id);
    onChanged('Cliente eliminado.');
  };

  const handleDeleteProducto = async (p: ProductoCatalogo) => {
    if (!window.confirm(`¿Eliminar "${p.nombre}" del catálogo?`)) return;
    await softDeleteProducto(p.id);
    onChanged('Producto eliminado del catálogo.');
  };

  return (
    <div className="space-y-3 pb-16">
      <div className="grid grid-cols-2 rounded-2xl bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => {
            setSubTab('clientes');
            setSearch('');
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all ${
            subTab === 'clientes' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <User className="h-4 w-4" />
          Clientes ({clientes.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setSubTab('catalogo');
            setSearch('');
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all ${
            subTab === 'catalogo' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Tag className="h-4 w-4" />
          Catálogo ({catalogo.length})
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          placeholder={
            subTab === 'clientes'
              ? 'Buscar cliente por nombre o teléfono...'
              : 'Buscar producto del catálogo...'
          }
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>

      {subTab === 'clientes' ? (
        filteredClientes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">Sin clientes registrados</p>
            <p className="mt-1 text-xs text-slate-500">
              Puedes agregarlos aquí o directo al registrar una venta.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredClientes.map((c) => {
              const stats = clientStatsMap.get(c.id) ?? {
                totalPagado: 0,
                totalPendiente: 0,
                pedidos: [],
              };
              const isExpanded = expandedClientId === c.id;

              return (
                <article
                  key={c.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-slate-900">{c.nombre}</h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {c.telefono && (
                          <a
                            href={`tel:${c.telefono}`}
                            className="inline-flex items-center gap-1 text-indigo-600"
                          >
                            <Phone className="h-3 w-3" />
                            {c.telefono}
                          </a>
                        )}
                        {c.contacto_extra && <span>{c.contacto_extra}</span>}
                      </div>
                      {c.notas && <p className="mt-1 text-[11px] italic text-slate-500">{c.notas}</p>}
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-xs font-semibold text-emerald-700">
                        {formatCurrency(stats.totalPagado, currencyCode)}
                      </p>
                      {stats.totalPendiente > 0 && (
                        <p className="text-[11px] font-bold text-amber-600">
                          Debe: {formatCurrency(stats.totalPendiente, currencyCode)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      onClick={() => setExpandedClientId(isExpanded ? null : c.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                      {stats.pedidos.length} pedido(s)
                    </button>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onEditCliente(c)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCliente(c)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Eliminar
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-2.5 space-y-1.5 rounded-xl bg-slate-50 p-2.5">
                      {stats.pedidos.length === 0 ? (
                        <p className="text-xs text-slate-400">Aún no tiene pedidos registrados.</p>
                      ) : (
                        stats.pedidos.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between text-xs text-slate-700"
                          >
                            <div className="min-w-0">
                              <span className="font-medium">{p.producto}</span>{' '}
                              <span className="text-[11px] text-slate-400">
                                ({formatShortDate(p.fecha_encargo)})
                              </span>
                            </div>
                            <span
                              className={`shrink-0 font-bold ${
                                p.estado === 'Pagado'
                                  ? 'text-emerald-700'
                                  : p.estado === 'Entregado'
                                    ? 'text-sky-700'
                                    : p.estado === 'Pendiente'
                                      ? 'text-amber-700'
                                      : 'text-rose-500 line-through'
                              }`}
                            >
                              {formatCurrency(p.total, currencyCode)}
                              {p.estado === 'Entregado' ? ' (Entr.)' : ''}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )
      ) : filteredCatalogo.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">Catálogo vacío</p>
          <p className="mt-1 text-xs text-slate-500">
            Crea tus formatos de venta (ej. Percarbonato 1 kg, 500 g) y vincula los insumos que
            consume cada bolsa.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredCatalogo.map((p) => {
            const costo = estimateRecipeCost(p.receta, stockBalanceMap);
            const margen = p.precio_sugerido - costo;
            return (
              <article
                key={p.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {p.categoria}
                    </span>
                    <h3 className="mt-1 truncate text-sm font-bold text-slate-900">{p.nombre}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-indigo-700">
                        {formatCurrency(p.precio_sugerido, currencyCode)}
                      </span>
                      {costo > 0 && (
                        <span className="text-[11px] text-slate-500">
                          Costo: {formatCurrency(costo, currencyCode)} ·{' '}
                          <strong className={margen >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
                            +{formatCurrency(margen, currencyCode)}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => onEditProducto(p)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                      aria-label="Editar producto"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProducto(p)}
                      className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                      aria-label="Eliminar producto"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {p.receta && p.receta.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
                    {p.receta.map((r) => (
                      <span
                        key={r.insumo_id}
                        className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-medium text-teal-800"
                      >
                        {formatQty(r.cantidad, r.unidad)} {r.insumo_nombre}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={subTab === 'clientes' ? onNewCliente : onNewProducto}
        aria-label={subTab === 'clientes' ? 'Nuevo cliente' : 'Nuevo producto'}
        className="fixed bottom-20 right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg active:scale-95"
      >
        <Plus className="h-7 w-7" />
      </button>
    </div>
  );
}
