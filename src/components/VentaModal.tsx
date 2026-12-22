import { AlertTriangle, Minus, Plus, ShoppingCart, Trash2, UserPlus } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { saveCliente, saveVenta } from '../db/database';
import type {
  Cliente,
  EstadoVenta,
  Insumo,
  MedioPago,
  ProductoCatalogo,
  Venta,
  VentaItem,
} from '../types/models';
import { formatCurrency, getTodayISO } from '../utils/format';
import {
  consolidateCartConsumption,
  convertQuantity,
  formatCartSummary,
  formatQty,
  roundQty,
  type StockBalance,
} from '../utils/inventory';
import { ModalSheet } from './ModalSheet';

interface VentaModalProps {
  open: boolean;
  editing: Venta | null;
  clientes: Cliente[];
  catalogo: ProductoCatalogo[];
  insumos: Insumo[];
  stockBalanceMap: Map<string, StockBalance>;
  currencyCode: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function VentaModal({
  open,
  editing,
  clientes,
  catalogo,
  insumos,
  stockBalanceMap,
  currencyCode,
  onClose,
  onSaved,
}: VentaModalProps) {
  const [fechaEncargo, setFechaEncargo] = useState(getTodayISO());
  const [clienteId, setClienteId] = useState('');
  const [clienteNombre, setClienteNombre] = useState('');
  const [creatingNewClient, setCreatingNewClient] = useState(false);
  const [newClientPhone, setNewClientPhone] = useState('');

  // Carrito de artículos
  const [cartItems, setCartItems] = useState<VentaItem[]>([]);
  const [showManualItem, setShowManualItem] = useState(false);
  const [manualNombre, setManualNombre] = useState('');
  const [manualCantidad, setManualCantidad] = useState('1');
  const [manualPrecio, setManualPrecio] = useState('');

  const [estado, setEstado] = useState<EstadoVenta>('Pendiente');
  const [medioPago, setMedioPago] = useState<MedioPago>('N/A');
  const [fechaEntrega, setFechaEntrega] = useState('');
  const [fechaPago, setFechaPago] = useState('');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  const activeCatalogo = useMemo(() => catalogo.filter((p) => p.activo), [catalogo]);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setFechaEncargo(editing.fecha_encargo || getTodayISO());
      setClienteId(editing.cliente_id || '');
      setClienteNombre(editing.cliente_nombre || '');
      setCreatingNewClient(false);
      setNewClientPhone('');

      if (editing.items && editing.items.length > 0) {
        setCartItems(editing.items.map((it) => ({ ...it })));
      } else if (editing.producto) {
        setCartItems([
          {
            producto_id: '',
            producto_nombre: editing.producto,
            cantidad: editing.cantidad || 1,
            precio_unitario: editing.precio_unitario || 0,
            subtotal: editing.total || 0,
            consumo_unitario: [],
          },
        ]);
      } else {
        setCartItems([]);
      }

      setShowManualItem(false);
      setManualNombre('');
      setManualCantidad('1');
      setManualPrecio('');
      setEstado(editing.estado);
      setMedioPago(editing.medio_pago);
      setFechaEntrega(editing.fecha_entrega || '');
      setFechaPago(editing.fecha_pago || '');
      setNotas(editing.notas || '');
    } else {
      setFechaEncargo(getTodayISO());
      setClienteId('');
      setClienteNombre('');
      setCreatingNewClient(clientes.length === 0);
      setNewClientPhone('');
      setCartItems([]);
      setShowManualItem(activeCatalogo.length === 0);
      setManualNombre('');
      setManualCantidad('1');
      setManualPrecio('');
      setEstado('Pendiente');
      setMedioPago('N/A');
      setFechaEntrega('');
      setFechaPago('');
      setNotas('');
    }
  }, [open, editing, clientes.length, activeCatalogo.length]);

  const handleAddCatalogProduct = (prod: ProductoCatalogo) => {
    setCartItems((prev) => {
      const idx = prev.findIndex((it) => it.producto_id === prod.id);
      if (idx >= 0) {
        const copy = [...prev];
        const nextQty = copy[idx].cantidad + 1;
        copy[idx] = {
          ...copy[idx],
          cantidad: nextQty,
          subtotal: nextQty * copy[idx].precio_unitario,
        };
        return copy;
      }
      return [
        ...prev,
        {
          producto_id: prod.id,
          producto_nombre: prod.nombre,
          cantidad: 1,
          precio_unitario: prod.precio_sugerido,
          subtotal: prod.precio_sugerido,
          consumo_unitario: prod.receta ? prod.receta.map((r) => ({ ...r })) : [],
        },
      ];
    });
  };

  const handleAddManualItem = () => {
    const name = manualNombre.trim();
    if (!name) return;
    const qty = Math.max(1, Number(manualCantidad) || 1);
    const price = Math.max(0, Number(manualPrecio) || 0);
    setCartItems((prev) => [
      ...prev,
      {
        producto_id: '',
        producto_nombre: name,
        cantidad: qty,
        precio_unitario: price,
        subtotal: qty * price,
        consumo_unitario: [],
      },
    ]);
    setManualNombre('');
    setManualCantidad('1');
    setManualPrecio('');
    if (activeCatalogo.length > 0) setShowManualItem(false);
  };

  const updateCartItem = (index: number, patch: { cantidad?: number; precio_unitario?: number }) => {
    setCartItems((prev) => {
      const copy = [...prev];
      const current = copy[index];
      if (!current) return prev;
      const nextQty = patch.cantidad !== undefined ? Math.max(1, patch.cantidad) : current.cantidad;
      const nextPrice =
        patch.precio_unitario !== undefined ? Math.max(0, patch.precio_unitario) : current.precio_unitario;
      copy[index] = {
        ...current,
        cantidad: nextQty,
        precio_unitario: nextPrice,
        subtotal: nextQty * nextPrice,
      };
      return copy;
    });
  };

  const removeCartItem = (index: number) => {
    setCartItems((prev) => prev.filter((_, i) => i !== index));
  };

  const totalCantidad = useMemo(
    () => cartItems.reduce((acc, it) => acc + it.cantidad, 0),
    [cartItems]
  );

  const totalPedido = useMemo(
    () => cartItems.reduce((acc, it) => acc + it.subtotal, 0),
    [cartItems]
  );

  const consumoConsolidado = useMemo(
    () => consolidateCartConsumption(cartItems, insumos),
    [cartItems, insumos]
  );

  // Impacto neto en stock (si estamos editando una venta activa, sumamos de vuelta su consumo previo)
  const stockImpact = useMemo(() => {
    const prevConsumoMap = new Map<string, number>();
    if (editing && editing.estado !== 'Cancelado') {
      for (const c of editing.consumo_insumos || []) {
        const master = insumos.find((i) => i.id === c.insumo_id);
        const unit = master ? master.unidad : c.unidad;
        const converted = convertQuantity(c.cantidad, c.unidad, unit);
        prevConsumoMap.set(c.insumo_id, (prevConsumoMap.get(c.insumo_id) ?? 0) + converted);
      }
    }

    return consumoConsolidado.map((cons) => {
      const bal = stockBalanceMap.get(cons.insumo_id);
      const currentBase = bal ? bal.stockActual : 0;
      const restored = prevConsumoMap.get(cons.insumo_id) ?? 0;
      const disponibleAntes = roundQty(currentBase + restored);
      const quedaria =
        estado === 'Cancelado' ? disponibleAntes : roundQty(disponibleAntes - cons.cantidad);
      const minimo = bal ? bal.stockMinimo : 0;
      const nivel: 'ok' | 'justo' | 'insuficiente' =
        quedaria < 0 ? 'insuficiente' : minimo > 0 && quedaria <= minimo ? 'justo' : 'ok';

      return {
        ...cons,
        disponibleAntes,
        quedaria,
        nivel,
      };
    });
  }, [consumoConsolidado, stockBalanceMap, editing, insumos, estado]);

  const handleEstadoChange = (next: EstadoVenta) => {
    setEstado(next);
    if (next === 'Pagado') {
      if (medioPago === 'N/A') setMedioPago('Transferencia');
      if (!fechaPago) setFechaPago(getTodayISO());
    } else if (next === 'Entregado') {
      if (!fechaEntrega) setFechaEntrega(getTodayISO());
      setFechaPago('');
    } else if (next === 'Cancelado') {
      setMedioPago('N/A');
      setFechaEntrega('');
      setFechaPago('');
    } else {
      setFechaEntrega('');
      setFechaPago('');
    }
  };

  const handleSelectClient = (selectedId: string) => {
    setClienteId(selectedId);
    const found = clientes.find((c) => c.id === selectedId);
    setClienteNombre(found ? found.nombre : '');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const finalClienteNombre = clienteNombre.trim();
    if (!finalClienteNombre) return;

    // Si escribió un ítem manual pero olvidó pulsar "Agregar", lo incorporamos automáticamente
    let finalItems = [...cartItems];
    if (manualNombre.trim()) {
      const qty = Math.max(1, Number(manualCantidad) || 1);
      const price = Math.max(0, Number(manualPrecio) || 0);
      finalItems.push({
        producto_id: '',
        producto_nombre: manualNombre.trim(),
        cantidad: qty,
        precio_unitario: price,
        subtotal: qty * price,
        consumo_unitario: [],
      });
    }

    if (finalItems.length === 0) return;

    setSaving(true);
    try {
      let finalClienteId = clienteId;

      if (creatingNewClient || (!finalClienteId && finalClienteNombre)) {
        const existingByName = clientes.find(
          (c) => c.nombre.toLowerCase() === finalClienteNombre.toLowerCase()
        );
        if (existingByName) {
          finalClienteId = existingByName.id;
        } else {
          const created = await saveCliente({
            nombre: finalClienteNombre,
            telefono: newClientPhone.trim(),
            contacto_extra: '',
            notas: '',
            activo: true,
          });
          finalClienteId = created.id;
        }
      }

      const finalTotal = finalItems.reduce((acc, it) => acc + it.subtotal, 0);
      const finalQty = finalItems.reduce((acc, it) => acc + it.cantidad, 0);
      const finalConsumo = consolidateCartConsumption(finalItems, insumos);
      const summaryText = formatCartSummary(finalItems);

      await saveVenta({
        id: editing?.id,
        fecha_encargo: fechaEncargo,
        cliente_id: finalClienteId,
        cliente_nombre: finalClienteNombre,
        producto: summaryText,
        cantidad: finalQty,
        precio_unitario:
          finalItems.length === 1 ? finalItems[0].precio_unitario : Math.round(finalTotal / Math.max(1, finalQty)),
        total: finalTotal,
        estado,
        medio_pago: estado === 'Cancelado' ? 'N/A' : medioPago,
        fecha_entrega:
          estado === 'Entregado'
            ? fechaEntrega || getTodayISO()
            : estado === 'Pagado'
              ? fechaEntrega
              : '',
        fecha_pago: estado === 'Pagado' ? fechaPago || getTodayISO() : '',
        notas: notas.trim(),
        items: finalItems,
        consumo_insumos: finalConsumo,
      });

      onSaved(
        editing
          ? 'Pedido actualizado y stock recalculado.'
          : 'Pedido registrado y stock actualizado.'
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet open={open} title={editing ? 'Editar Pedido / Carrito' : 'Nuevo Pedido / Carrito'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Cliente */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Cliente *
            </label>
            {clientes.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCreatingNewClient((v) => !v);
                  setClienteId('');
                  setClienteNombre('');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {creatingNewClient ? 'Elegir existente' : 'Nuevo cliente'}
              </button>
            )}
          </div>

          {!creatingNewClient && clientes.length > 0 ? (
            <select
              value={clienteId}
              onChange={(e) => handleSelectClient(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Selecciona un cliente...</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                  {c.telefono ? ` (${c.telefono})` : ''}
                </option>
              ))}
            </select>
          ) : (
            <div className="space-y-2">
              <input
                type="text"
                required
                placeholder="Nombre del cliente (ej. María Pérez)"
                value={clienteNombre}
                onChange={(e) => setClienteNombre(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="tel"
                placeholder="Teléfono / WhatsApp (opcional)"
                value={newClientPhone}
                onChange={(e) => setNewClientPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Selector rápido de Catálogo para agregar al Carrito */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
              <ShoppingCart className="h-4 w-4 text-indigo-600" />
              Carrito de Artículos ({totalCantidad})
            </span>
            <button
              type="button"
              onClick={() => setShowManualItem((v) => !v)}
              className="text-xs font-semibold text-indigo-600"
            >
              {showManualItem ? 'Ocultar manual' : '+ Artículo libre'}
            </button>
          </div>

          {activeCatalogo.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] text-slate-500">
                Toca para sumar al carrito:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeCatalogo.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => handleAddCatalogProduct(prod)}
                    className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs active:scale-95"
                  >
                    <Plus className="h-3.5 w-3.5 text-indigo-600" />
                    <span>{prod.nombre}</span>
                    <span className="text-[11px] text-indigo-700">
                      {formatCurrency(prod.precio_sugerido, currencyCode)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Agregar ítem manual */}
          {showManualItem && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
              <input
                type="text"
                placeholder="Artículo libre (ej. Bolsa especial 3 kg)"
                value={manualNombre}
                onChange={(e) => setManualNombre(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={manualCantidad}
                  onChange={(e) => setManualCantidad(e.target.value)}
                  placeholder="Cant."
                  className="w-20 rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={manualPrecio}
                  onChange={(e) => setManualPrecio(e.target.value)}
                  placeholder="Precio unit."
                  className="flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddManualItem}
                  className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white"
                >
                  Sumar
                </button>
              </div>
            </div>
          )}

          {/* Ítems actuales en el carrito */}
          {cartItems.length === 0 ? (
            <p className="py-2 text-center text-xs text-slate-400">
              Aún no agregas artículos al pedido.
            </p>
          ) : (
            <div className="space-y-2">
              {cartItems.map((item, idx) => (
                <div
                  key={`${item.producto_id || item.producto_nombre}-${idx}`}
                  className="rounded-xl border border-slate-200 bg-white p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-slate-900">
                      {item.producto_nombre}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeCartItem(idx)}
                      className="text-rose-500 hover:text-rose-700"
                      aria-label="Quitar del carrito"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                      <button
                        type="button"
                        onClick={() => updateCartItem(idx, { cantidad: item.cantidad - 1 })}
                        className="p-1.5 text-slate-600"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-7 text-center text-xs font-bold text-slate-900">
                        {item.cantidad}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartItem(idx, { cantidad: item.cantidad + 1 })}
                        className="p-1.5 text-slate-600"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1 text-xs text-slate-500">
                      <span>×</span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={item.precio_unitario}
                        onChange={(e) =>
                          updateCartItem(idx, { precio_unitario: Number(e.target.value) || 0 })
                        }
                        className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-right text-xs font-semibold text-slate-800"
                      />
                    </div>

                    <span className="text-xs font-extrabold text-indigo-700">
                      {formatCurrency(item.subtotal, currencyCode)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Impacto en Stock de Insumos */}
        {stockImpact.length > 0 && (
          <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-3 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-teal-900">
              {estado === 'Cancelado'
                ? 'Pedido cancelado (no descuenta stock)'
                : 'Descuento automático de insumos'}
            </p>
            {stockImpact.map((st) => (
              <div key={st.insumo_id} className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">
                  {st.insumo_nombre}:{' '}
                  <strong className="text-teal-800">
                    -{formatQty(st.cantidad, st.unidad)}
                  </strong>
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-bold ${
                    st.nivel === 'insuficiente'
                      ? 'text-rose-600'
                      : st.nivel === 'justo'
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                  }`}
                >
                  {st.nivel !== 'ok' && <AlertTriangle className="h-3 w-3" />}
                  Quedan {formatQty(st.quedaria, st.unidad)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Banner Total */}
        <div className="flex items-center justify-between rounded-2xl bg-indigo-50 px-4 py-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
            Total del pedido
          </span>
          <span className="text-lg font-extrabold text-indigo-900">
            {formatCurrency(totalPedido, currencyCode)}
          </span>
        </div>

        {/* Fecha encargo */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Fecha de encargo *
          </label>
          <input
            type="date"
            required
            value={fechaEncargo}
            onChange={(e) => setFechaEncargo(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {/* Estado */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Estado del pedido
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(['Pendiente', 'Entregado', 'Pagado', 'Cancelado'] as EstadoVenta[]).map((opt) => {
              const active = estado === opt;
              const style =
                opt === 'Pagado'
                  ? active
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700'
                  : opt === 'Entregado'
                    ? active
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700'
                    : opt === 'Pendiente'
                      ? active
                        ? 'border-amber-500 bg-amber-500 text-white'
                        : 'border-slate-200 bg-white text-slate-700'
                      : active
                        ? 'border-rose-600 bg-rose-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700';

              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleEstadoChange(opt)}
                  className={`rounded-xl border py-2.5 text-xs font-bold transition-all ${style}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {estado === 'Entregado' && (
            <p className="mt-1.5 text-[11px] text-sky-700">
              Pedido entregado al cliente, aún pendiente de pago (seguirá figurando por cobrar).
            </p>
          )}
        </div>

        {/* Fechas de entrega / pago y Medio de pago */}
        {estado !== 'Cancelado' && (
          <div className="space-y-3">
            {(estado === 'Entregado' || estado === 'Pagado') && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Fecha de entrega{estado === 'Pagado' ? ' (opcional)' : ''}
                  </label>
                  <input
                    type="date"
                    value={fechaEntrega}
                    onChange={(e) => setFechaEntrega(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>

                {estado === 'Pagado' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Fecha de pago
                    </label>
                    <input
                      type="date"
                      value={fechaPago}
                      onChange={(e) => setFechaPago(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Medio de pago
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Efectivo', 'Transferencia', 'N/A'] as MedioPago[]).map((mp) => (
                  <button
                    key={mp}
                    type="button"
                    onClick={() => setMedioPago(mp)}
                    className={`rounded-xl border py-2 text-xs font-semibold ${
                      medioPago === mp
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {mp === 'Transferencia' ? 'Transf.' : mp}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Notas */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Notas (opcional)
          </label>
          <textarea
            rows={2}
            placeholder="Entrega, dirección, detalle..."
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-300 py-3 text-sm font-semibold text-slate-700"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving || (cartItems.length === 0 && !manualNombre.trim())}
            className="flex-1 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
          >
            {saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Registrar pedido'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
