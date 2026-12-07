import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { softDeleteCompra } from '../db/database';
import type { CompraInsumo } from '../types/models';
import { formatCurrency, formatShortDate } from '../utils/format';

interface ComprasPageProps {
  compras: CompraInsumo[];
  currencyCode: string;
  onNewCompra: () => void;
  onEditCompra: (compra: CompraInsumo) => void;
  onChanged: (message: string) => void;
}

export function ComprasPage({
  compras,
  currencyCode,
  onNewCompra,
  onEditCompra,
  onChanged,
}: ComprasPageProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('Todas');

  const categories = useMemo(() => {
    const set = new Set<string>();
    compras.forEach((c) => set.add(c.categoria || 'Otros'));
    return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))];
  }, [compras]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return compras.filter((c) => {
      if (catFilter !== 'Todas' && c.categoria !== catFilter) return false;
      if (!q) return true;
      return (
        c.insumo.toLowerCase().includes(q) ||
        c.proveedor.toLowerCase().includes(q) ||
        c.categoria.toLowerCase().includes(q) ||
        c.notas.toLowerCase().includes(q)
      );
    });
  }, [compras, search, catFilter]);

  const totalFiltered = useMemo(
    () => filtered.reduce((acc, c) => acc + c.total, 0),
    [filtered]
  );

  const handleDelete = async (c: CompraInsumo) => {
    const confirmed = window.confirm(`¿Eliminar la compra de "${c.insumo}"?`);
    if (!confirmed) return;
    await softDeleteCompra(c.id);
    onChanged('Compra eliminada.');
  };

  return (
    <div className="space-y-3 pb-16">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          placeholder="Buscar bolsas, etiquetas, proveedor..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {/* Categorías */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
              catFilter === cat
                ? 'bg-emerald-700 text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between rounded-xl bg-emerald-50/90 px-3.5 py-2 text-xs">
        <span className="font-medium text-emerald-800">{filtered.length} compras</span>
        <span className="font-bold text-emerald-950">
          Total gastado: {formatCurrency(totalFiltered, currencyCode)}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">Sin compras de insumos</p>
          <p className="mt-1 text-xs text-slate-500">
            Registra tus bolsas, etiquetas y materiales con el botón +.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((c) => (
            <article
              key={c.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      {c.categoria}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {c.medio_pago}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatShortDate(c.fecha_compra)}
                    </span>
                  </div>
                  <h3 className="mt-1.5 truncate text-sm font-bold text-slate-900">{c.insumo}</h3>
                  <p className="text-xs text-slate-600">
                    {c.cantidad}x {formatCurrency(c.costo_unitario, currencyCode)}
                    {c.proveedor ? ` · ${c.proveedor}` : ''}
                  </p>
                  {c.notas && <p className="mt-1 text-[11px] italic text-slate-500">{c.notas}</p>}
                </div>

                <p className="shrink-0 text-base font-extrabold text-slate-900">
                  {formatCurrency(c.total, currencyCode)}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-100 pt-2.5">
                <button
                  type="button"
                  onClick={() => onEditCompra(c)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(c)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={onNewCompra}
        aria-label="Nueva compra de insumo"
        className="fixed bottom-20 right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg active:scale-95"
      >
        <Plus className="h-7 w-7" />
      </button>
    </div>
  );
}
