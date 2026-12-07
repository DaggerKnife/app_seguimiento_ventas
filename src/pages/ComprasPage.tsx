import {
  AlertTriangle,
  Boxes,
  Edit3,
  PackagePlus,
  Plus,
  Receipt,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { seedPercarbonatoStarterKit, softDeleteCompra, softDeleteInsumo } from '../db/database';
import type { CompraInsumo, Insumo } from '../types/models';
import { formatCurrency, formatShortDate } from '../utils/format';
import { formatQty, type StockBalance } from '../utils/inventory';

interface ComprasPageProps {
  compras: CompraInsumo[];
  stockBalances: StockBalance[];
  currencyCode: string;
  onNewCompra: (preselectedInsumoId?: string) => void;
  onEditCompra: (compra: CompraInsumo) => void;
  onNewInsumo: () => void;
  onEditInsumo: (insumo: Insumo) => void;
  onChanged: (message: string) => void;
}

export function ComprasPage({
  compras,
  stockBalances,
  currencyCode,
  onNewCompra,
  onEditCompra,
  onNewInsumo,
  onEditInsumo,
  onChanged,
}: ComprasPageProps) {
  const [subTab, setSubTab] = useState<'stock' | 'compras'>('stock');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('Todas');
  const [seeding, setSeeding] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>();
    compras.forEach((c) => set.add(c.categoria || 'Otros'));
    return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))];
  }, [compras]);

  const filteredBalances = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q
      ? stockBalances
      : stockBalances.filter(
          (b) =>
            b.insumo.nombre.toLowerCase().includes(q) ||
            b.insumo.categoria.toLowerCase().includes(q)
        );
    // Mostrar primero críticos, luego justos, luego OK
    const order = { critico: 0, justo: 1, ok: 2 };
    return [...list].sort((a, b) => order[a.estado] - order[b.estado]);
  }, [stockBalances, search]);

  const filteredCompras = useMemo(() => {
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

  const totalFilteredCompras = useMemo(
    () => filteredCompras.reduce((acc, c) => acc + c.total, 0),
    [filteredCompras]
  );

  const criticoCount = stockBalances.filter((b) => b.estado === 'critico').length;
  const justoCount = stockBalances.filter((b) => b.estado === 'justo').length;

  const handleDeleteCompra = async (c: CompraInsumo) => {
    if (!window.confirm(`¿Eliminar la compra de "${c.insumo}"?`)) return;
    await softDeleteCompra(c.id);
    onChanged('Compra eliminada y stock recalculado.');
  };

  const handleDeleteInsumo = async (insumo: Insumo) => {
    if (!window.confirm(`¿Eliminar el insumo "${insumo.nombre}" del inventario?`)) return;
    await softDeleteInsumo(insumo.id);
    onChanged('Insumo eliminado.');
  };

  const handleLoadStarterKit = async () => {
    setSeeding(true);
    try {
      await seedPercarbonatoStarterKit();
      onChanged('Kit inicial de Percarbonato + Bolsas + Catálogo cargado.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-3 pb-16">
      {/* Switch Balance de Stock / Compras */}
      <div className="grid grid-cols-2 rounded-2xl bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => {
            setSubTab('stock');
            setSearch('');
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all ${
            subTab === 'stock' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Boxes className="h-4 w-4" />
          Balance Stock ({stockBalances.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setSubTab('compras');
            setSearch('');
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all ${
            subTab === 'compras' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Receipt className="h-4 w-4" />
          Compras ({compras.length})
        </button>
      </div>

      {/* Buscador */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          placeholder={
            subTab === 'stock'
              ? 'Buscar percarbonato, bolsas, etiquetas...'
              : 'Buscar compra, proveedor, insumo...'
          }
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {subTab === 'stock' ? (
        <>
          {/* Resumen alertas de stock */}
          {stockBalances.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
                <p className="text-[10px] font-semibold uppercase text-slate-500">Insumos</p>
                <p className="text-base font-extrabold text-slate-900">{stockBalances.length}</p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-center">
                <p className="text-[10px] font-semibold uppercase text-amber-700">Justos</p>
                <p className="text-base font-extrabold text-amber-800">{justoCount}</p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-2.5 text-center">
                <p className="text-[10px] font-semibold uppercase text-rose-700">Comprar ya</p>
                <p className="text-base font-extrabold text-rose-800">{criticoCount}</p>
              </div>
            </div>
          )}

          {filteredBalances.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center space-y-3">
              <Boxes className="mx-auto h-9 w-9 text-teal-600" />
              <div>
                <p className="text-sm font-bold text-slate-800">Controla tu stock por kilos y bolsas</p>
                <p className="mt-1 text-xs text-slate-500">
                  Define tus insumos (ej. Percarbonato en kg, Bolsas 1 kg, Etiquetas) para que cada venta descuente stock automáticamente y te avise cuando estés justo.
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={onNewInsumo}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white"
                >
                  <Plus className="h-4 w-4" />
                  Crear primer insumo
                </button>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleLoadStarterKit}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-bold text-indigo-700 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {seeding ? 'Cargando...' : 'Cargar ejemplo Percarbonato'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredBalances.map((b) => {
                const badge =
                  b.estado === 'critico'
                    ? { text: 'Comprar ya', cls: 'bg-rose-100 text-rose-800', bar: 'bg-rose-500' }
                    : b.estado === 'justo'
                      ? { text: 'Stock justo', cls: 'bg-amber-100 text-amber-800', bar: 'bg-amber-500' }
                      : { text: 'Stock OK', cls: 'bg-emerald-100 text-emerald-800', bar: 'bg-emerald-500' };

                return (
                  <article
                    key={b.insumo.id}
                    className={`rounded-2xl border bg-white p-4 shadow-xs ${
                      b.estado === 'critico'
                        ? 'border-rose-300'
                        : b.estado === 'justo'
                          ? 'border-amber-200'
                          : 'border-slate-200/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}>
                            {b.estado !== 'ok' && <AlertTriangle className="h-3 w-3" />}
                            {badge.text}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {b.insumo.categoria}
                          </span>
                        </div>
                        <h3 className="mt-1.5 truncate text-sm font-bold text-slate-900">
                          {b.insumo.nombre}
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Mínimo alerta: {formatQty(b.stockMinimo, b.insumo.unidad)}
                          {b.costoPromedioUnidad > 0
                            ? ` · ≈ ${formatCurrency(b.costoPromedioUnidad, currencyCode)}/${b.insumo.unidad}`
                            : ''}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p
                          className={`text-lg font-extrabold ${
                            b.stockActual <= 0
                              ? 'text-rose-600'
                              : b.estado === 'critico'
                                ? 'text-rose-700'
                                : b.estado === 'justo'
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                          }`}
                        >
                          {formatQty(b.stockActual, b.insumo.unidad)}
                        </p>
                        <p className="text-[10px] text-slate-400">disponible</p>
                      </div>
                    </div>

                    {/* Barra visual de nivel */}
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${badge.bar}`}
                        style={{ width: `${Math.max(4, b.porcentajeBarra)}%` }}
                      />
                    </div>

                    {/* Movimientos resumidos */}
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span>Inicial: {formatQty(b.stockInicial, b.insumo.unidad)}</span>
                      <span className="text-emerald-700">
                        +Compras: {formatQty(b.comprado, b.insumo.unidad)}
                      </span>
                      <span className="text-indigo-700">
                        -Ventas: {formatQty(b.consumido, b.insumo.unidad)}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                      <button
                        type="button"
                        onClick={() => onNewCompra(b.insumo.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700"
                      >
                        <PackagePlus className="h-3.5 w-3.5" />
                        Reponer / Comprar
                      </button>

                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditInsumo(b.insumo)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteInsumo(b.insumo)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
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
            <span className="font-medium text-emerald-800">{filteredCompras.length} compras</span>
            <span className="font-bold text-emerald-950">
              Total gastado: {formatCurrency(totalFilteredCompras, currencyCode)}
            </span>
          </div>

          {filteredCompras.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-semibold text-slate-700">Sin compras de insumos</p>
              <p className="mt-1 text-xs text-slate-500">
                Registra tus sacos de 25 kg, bolsas y etiquetas con el botón +.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredCompras.map((c) => (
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
                        {c.insumo_id && (
                          <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                            +{formatQty(c.cantidad_stock || c.cantidad, c.unidad_stock || 'unid')}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">
                          {formatShortDate(c.fecha_compra)}
                        </span>
                      </div>
                      <h3 className="mt-1.5 truncate text-sm font-bold text-slate-900">
                        {c.insumo}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {c.cantidad} × {c.contenido_por_empaque || 1} {c.unidad_stock || 'unid'}
                        {c.proveedor ? ` · ${c.proveedor}` : ''}
                      </p>
                      {c.notas && (
                        <p className="mt-1 text-[11px] italic text-slate-500">{c.notas}</p>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-base font-extrabold text-slate-900">
                        {formatCurrency(c.total, currencyCode)}
                      </p>
                      <p className="text-[10px] text-slate-400">{c.medio_pago}</p>
                    </div>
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
                      onClick={() => handleDeleteCompra(c)}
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
        </>
      )}

      {/* Botón flotante contextual */}
      <button
        type="button"
        onClick={() => (subTab === 'stock' ? onNewInsumo() : onNewCompra())}
        aria-label={subTab === 'stock' ? 'Nuevo insumo' : 'Nueva compra'}
        className={`fixed bottom-20 right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg active:scale-95 ${
          subTab === 'stock' ? 'bg-teal-700' : 'bg-emerald-600'
        }`}
      >
        <Plus className="h-7 w-7" />
      </button>
    </div>
  );
}
