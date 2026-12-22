import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Banknote,
  CheckCircle2,
  Clock,
  Landmark,
  PackageCheck,
  PackagePlus,
  PlusCircle,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CompraInsumo, Venta } from '../types/models';
import {
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  getCurrentMonthKey,
} from '../utils/format';
import { formatQty, type StockBalance } from '../utils/inventory';

interface DashboardPageProps {
  ventas: Venta[];
  compras: CompraInsumo[];
  stockBalances: StockBalance[];
  currencyCode: string;
  onNewVenta: () => void;
  onNewCompra: (preselectedInsumoId?: string) => void;
  onQuickDeliver: (venta: Venta) => void;
  onQuickPay: (venta: Venta) => void;
  onEditVenta: (venta: Venta) => void;
  onGoToStock: () => void;
}

export function DashboardPage({
  ventas,
  compras,
  stockBalances,
  currencyCode,
  onNewVenta,
  onNewCompra,
  onQuickDeliver,
  onQuickPay,
  onEditVenta,
  onGoToStock,
}: DashboardPageProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());

  const availableMonths = useMemo(() => {
    const set = new Set<string>([getCurrentMonthKey()]);
    ventas.forEach((v) => {
      if (v.fecha_encargo.length >= 7) set.add(v.fecha_encargo.slice(0, 7));
    });
    compras.forEach((c) => {
      if (c.fecha_compra.length >= 7) set.add(c.fecha_compra.slice(0, 7));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [ventas, compras]);

  const filteredVentas = useMemo(() => {
    if (selectedMonth === 'ALL') return ventas;
    return ventas.filter((v) => v.fecha_encargo.startsWith(selectedMonth));
  }, [ventas, selectedMonth]);

  const filteredCompras = useMemo(() => {
    if (selectedMonth === 'ALL') return compras;
    return compras.filter((c) => c.fecha_compra.startsWith(selectedMonth));
  }, [compras, selectedMonth]);

  const metrics = useMemo(() => {
    let pagado = 0;
    let pagadoCount = 0;
    let pendiente = 0;
    let pendienteCount = 0;
    let entregado = 0;
    let entregadoCount = 0;
    let efectivo = 0;
    let transferencia = 0;

    for (const v of filteredVentas) {
      if (v.estado === 'Pagado') {
        pagado += v.total;
        pagadoCount += 1;
        if (v.medio_pago === 'Efectivo') efectivo += v.total;
        if (v.medio_pago === 'Transferencia') transferencia += v.total;
      } else if (v.estado === 'Entregado') {
        entregado += v.total;
        entregadoCount += 1;
      } else if (v.estado === 'Pendiente') {
        pendiente += v.total;
        pendienteCount += 1;
      }
    }

    const totalCompras = filteredCompras.reduce((acc, c) => acc + c.total, 0);
    const balance = pagado - totalCompras;
    const porCobrar = pendiente + entregado;
    const porCobrarCount = pendienteCount + entregadoCount;

    return {
      pagado,
      pagadoCount,
      pendiente,
      pendienteCount,
      entregado,
      entregadoCount,
      porCobrar,
      porCobrarCount,
      efectivo,
      transferencia,
      totalCompras,
      comprasCount: filteredCompras.length,
      balance,
    };
  }, [filteredVentas, filteredCompras]);

  const allPendingVentas = useMemo(
    () =>
      ventas
        .filter((v) => v.estado === 'Pendiente' || v.estado === 'Entregado')
        .sort((a, b) => {
          if (a.estado !== b.estado) {
            return a.estado === 'Entregado' ? -1 : 1;
          }
          return b.fecha_encargo.localeCompare(a.fecha_encargo);
        }),
    [ventas]
  );

  const deliveredUnpaidCount = useMemo(
    () => allPendingVentas.filter((v) => v.estado === 'Entregado').length,
    [allPendingVentas]
  );

  const alertStockItems = useMemo(
    () =>
      stockBalances
        .filter((b) => b.estado === 'critico' || b.estado === 'justo')
        .sort((a, b) => (a.estado === 'critico' ? -1 : b.estado === 'critico' ? 1 : 0)),
    [stockBalances]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Período
        </span>
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-xs focus:border-indigo-500 focus:outline-none"
        >
          <option value="ALL">Todo el historial</option>
          {availableMonths.map((m) => (
            <option key={m} value={m}>
              {formatMonthLabel(m)}
            </option>
          ))}
        </select>
      </div>

      {/* Accesos rápidos */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onNewVenta}
          className="flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm active:scale-[0.98]"
        >
          <PlusCircle className="h-5 w-5" />
          Nueva Venta
        </button>
        <button
          type="button"
          onClick={() => onNewCompra()}
          className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm active:scale-[0.98]"
        >
          <PackagePlus className="h-5 w-5" />
          Compra Insumo
        </button>
      </div>

      {/* Alertas de Stock Bajo / Justo */}
      {alertStockItems.length > 0 && (
        <section className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-rose-800">
              <AlertTriangle className="h-4 w-4" />
              <h2 className="text-xs font-bold uppercase tracking-wide">
                Insumos por reponer ({alertStockItems.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={onGoToStock}
              className="text-xs font-bold text-rose-700 underline"
            >
              Ver stock
            </button>
          </div>
          <div className="space-y-1.5">
            {alertStockItems.slice(0, 4).map((b) => (
              <div
                key={b.insumo.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 shadow-2xs"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">{b.insumo.nombre}</p>
                  <p className="text-[11px] text-slate-500">
                    Quedan{' '}
                    <strong className={b.estado === 'critico' ? 'text-rose-600' : 'text-amber-700'}>
                      {formatQty(b.stockActual, b.insumo.unidad)}
                    </strong>{' '}
                    (mín. {formatQty(b.stockMinimo, b.insumo.unidad)})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNewCompra(b.insumo.id)}
                  className="shrink-0 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                >
                  Reponer
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tarjeta Balance Principal */}
      <div className="rounded-2xl bg-slate-900 p-4 text-white shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-300">
            Balance Neto ({formatMonthLabel(selectedMonth)})
          </span>
          <Wallet className="h-4 w-4 text-indigo-400" />
        </div>
        <p
          className={`mt-1 text-3xl font-extrabold tracking-tight ${
            metrics.balance >= 0 ? 'text-emerald-400' : 'text-rose-400'
          }`}
        >
          {formatCurrency(metrics.balance, currencyCode)}
        </p>
        <p className="mt-1 text-[11px] text-slate-400">
          Ventas pagadas menos compras de insumos del período
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-800 pt-3">
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-indigo-400" />
            <div>
              <p className="text-[10px] uppercase text-slate-400">Transferencia</p>
              <p className="text-xs font-bold text-white">
                {formatCurrency(metrics.transferencia, currencyCode)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Banknote className="h-4 w-4 text-emerald-400" />
            <div>
              <p className="text-[10px] uppercase text-slate-400">Efectivo</p>
              <p className="text-xs font-bold text-white">
                {formatCurrency(metrics.efectivo, currencyCode)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 3 KPIs secundarios */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-emerald-100 bg-white p-3 shadow-xs">
          <div className="flex items-center gap-1 text-emerald-600">
            <ArrowUpCircle className="h-4 w-4" />
            <span className="text-[11px] font-semibold">Pagado</span>
          </div>
          <p className="mt-1.5 truncate text-sm font-extrabold text-slate-900">
            {formatCurrency(metrics.pagado, currencyCode)}
          </p>
          <p className="text-[11px] text-slate-400">{metrics.pagadoCount} ped.</p>
        </div>

        <div className="rounded-2xl border border-amber-100 bg-white p-3 shadow-xs">
          <div className="flex items-center gap-1 text-amber-600">
            <Clock className="h-4 w-4" />
            <span className="text-[11px] font-semibold">Por cobrar</span>
          </div>
          <p className="mt-1.5 truncate text-sm font-extrabold text-slate-900">
            {formatCurrency(metrics.porCobrar, currencyCode)}
          </p>
          <p className="truncate text-[11px] text-slate-400">
            {metrics.entregadoCount > 0
              ? `${metrics.entregadoCount} entr. · ${metrics.pendienteCount} pend.`
              : `${metrics.porCobrarCount} ped.`}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-100 bg-white p-3 shadow-xs">
          <div className="flex items-center gap-1 text-rose-600">
            <ArrowDownCircle className="h-4 w-4" />
            <span className="text-[11px] font-semibold">Insumos</span>
          </div>
          <p className="mt-1.5 truncate text-sm font-extrabold text-slate-900">
            {formatCurrency(metrics.totalCompras, currencyCode)}
          </p>
          <p className="text-[11px] text-slate-400">{metrics.comprasCount} comp.</p>
        </div>
      </div>

      {/* Pedidos Pendientes de Pago */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">
            Pedidos Por Cobrar ({allPendingVentas.length})
          </h2>
          {deliveredUnpaidCount > 0 && (
            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
              {deliveredUnpaidCount} entregado{deliveredUnpaidCount === 1 ? '' : 's'}
            </span>
          )}
        </div>

        {allPendingVentas.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
            <p className="mt-2 text-sm font-semibold text-slate-700">¡Todo al día!</p>
            <p className="text-xs text-slate-500">No tienes pedidos pendientes por cobrar.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {allPendingVentas.slice(0, 10).map((venta) => {
              const isDelivered = venta.estado === 'Entregado';
              return (
                <div
                  key={venta.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border bg-white p-3.5 shadow-xs ${
                    isDelivered ? 'border-sky-200/90' : 'border-amber-200/70'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onEditVenta(venta)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isDelivered
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {venta.estado}
                      </span>
                      <span className="truncate text-sm font-bold text-slate-900">
                        {venta.cliente_nombre}
                      </span>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {formatShortDate(
                          isDelivered && venta.fecha_entrega
                            ? venta.fecha_entrega
                            : venta.fecha_encargo
                        )}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-600">{venta.producto}</p>
                    <p
                      className={`mt-1 text-sm font-extrabold ${
                        isDelivered ? 'text-sky-700' : 'text-amber-700'
                      }`}
                    >
                      {formatCurrency(venta.total, currencyCode)}
                    </p>
                  </button>

                  <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                    {!isDelivered && (
                      <button
                        type="button"
                        onClick={() => onQuickDeliver(venta)}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-sky-100 px-2.5 py-2 text-xs font-bold text-sky-800 active:scale-95"
                      >
                        <PackageCheck className="h-3.5 w-3.5" />
                        Entregar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onQuickPay(venta)}
                      className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-xs active:scale-95"
                    >
                      Cobrar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
