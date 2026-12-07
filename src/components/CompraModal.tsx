import { type FormEvent, useEffect, useState } from 'react';
import { saveCompra } from '../db/database';
import {
  CATEGORIAS_INSUMO_SUGERIDAS,
  UNIDAD_OPTIONS,
  type CompraInsumo,
  type Insumo,
  type MedioPagoCompra,
  type UnidadMedida,
} from '../types/models';
import { formatCurrency, getTodayISO } from '../utils/format';
import { formatQty } from '../utils/inventory';
import { ModalSheet } from './ModalSheet';

interface CompraModalProps {
  open: boolean;
  editing: CompraInsumo | null;
  preselectedInsumoId?: string | null;
  insumos: Insumo[];
  currencyCode: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function CompraModal({
  open,
  editing,
  preselectedInsumoId,
  insumos,
  currencyCode,
  onClose,
  onSaved,
}: CompraModalProps) {
  const [fechaCompra, setFechaCompra] = useState(getTodayISO());
  const [insumoId, setInsumoId] = useState('');
  const [insumoNombre, setInsumoNombre] = useState('');
  const [categoria, setCategoria] = useState<string>(CATEGORIAS_INSUMO_SUGERIDAS[0]);
  const [cantidad, setCantidad] = useState('1');
  const [contenidoPorEmpaque, setContenidoPorEmpaque] = useState('1');
  const [unidadStock, setUnidadStock] = useState<UnidadMedida>('kg');
  const [costoUnitario, setCostoUnitario] = useState('');
  const [proveedor, setProveedor] = useState('');
  const [medioPago, setMedioPago] = useState<MedioPagoCompra>('Transferencia');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setFechaCompra(editing.fecha_compra || getTodayISO());
      setInsumoId(editing.insumo_id || '');
      setInsumoNombre(editing.insumo);
      setCategoria(editing.categoria || 'Otros');
      setCantidad(String(editing.cantidad || 1));
      setContenidoPorEmpaque(String(editing.contenido_por_empaque || 1));
      setUnidadStock(editing.unidad_stock || 'unid');
      setCostoUnitario(String(editing.costo_unitario || ''));
      setProveedor(editing.proveedor || '');
      setMedioPago(editing.medio_pago || 'Transferencia');
      setNotas(editing.notas || '');
    } else if (preselectedInsumoId) {
      const found = insumos.find((i) => i.id === preselectedInsumoId);
      setFechaCompra(getTodayISO());
      setInsumoId(found ? found.id : '');
      setInsumoNombre(found ? found.nombre : '');
      setCategoria(found ? found.categoria : CATEGORIAS_INSUMO_SUGERIDAS[0]);
      setCantidad('1');
      setUnidadStock(found ? found.unidad : 'unid');
      setContenidoPorEmpaque(found?.unidad === 'kg' ? '25' : found?.unidad === 'unid' ? '100' : '1');
      setCostoUnitario('');
      setProveedor('');
      setMedioPago('Transferencia');
      setNotas('');
    } else {
      setFechaCompra(getTodayISO());
      setInsumoId('');
      setInsumoNombre('');
      setCategoria(CATEGORIAS_INSUMO_SUGERIDAS[0]);
      setCantidad('1');
      setContenidoPorEmpaque('1');
      setUnidadStock('unid');
      setCostoUnitario('');
      setProveedor('');
      setMedioPago('Transferencia');
      setNotas('');
    }
  }, [open, editing, preselectedInsumoId, insumos]);

  const handleSelectInsumo = (selectedId: string) => {
    setInsumoId(selectedId);
    const found = insumos.find((i) => i.id === selectedId);
    if (found) {
      setInsumoNombre(found.nombre);
      setCategoria(found.categoria);
      setUnidadStock(found.unidad);
      if (found.unidad === 'kg' && contenidoPorEmpaque === '1') {
        setContenidoPorEmpaque('25');
      }
    }
  };

  const numCantidad = Math.max(0.01, Number(cantidad) || 1);
  const numContenido = Math.max(0.001, Number(contenidoPorEmpaque) || 1);
  const totalStockIngresado = numCantidad * numContenido;
  const numCosto = Math.max(0, Number(costoUnitario) || 0);
  const totalCalculado = numCantidad * numCosto;
  const costoPorUnidadBase = totalStockIngresado > 0 ? totalCalculado / totalStockIngresado : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!insumoNombre.trim()) return;
    setSaving(true);
    try {
      await saveCompra({
        id: editing?.id,
        fecha_compra: fechaCompra,
        insumo_id: insumoId,
        insumo: insumoNombre.trim(),
        categoria: categoria.trim() || 'Otros',
        cantidad: numCantidad,
        contenido_por_empaque: numContenido,
        unidad_stock: unidadStock,
        cantidad_stock: totalStockIngresado,
        costo_unitario: numCosto,
        total: totalCalculado,
        proveedor: proveedor.trim(),
        medio_pago: medioPago,
        notas: notas.trim(),
      });
      onSaved(
        editing
          ? 'Compra actualizada.'
          : insumoId
            ? `Compra registrada (+${formatQty(totalStockIngresado, unidadStock)} al stock).`
            : 'Compra de insumo registrada.'
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet open={open} title={editing ? 'Editar Compra de Insumo' : 'Nueva Compra de Insumo'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Vincular a Insumo del Stock */}
        {insumos.length > 0 && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Sumar al inventario de (recomendado)
            </label>
            <select
              value={insumoId}
              onChange={(e) => handleSelectInsumo(e.target.value)}
              className="w-full rounded-xl border border-teal-300 bg-teal-50/40 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-teal-500 focus:outline-none"
            >
              <option value="">-- Compra libre (no suma a un stock específico) --</option>
              {insumos.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.nombre} ({i.unidad})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Descripción de lo comprado *
          </label>
          <input
            type="text"
            required
            placeholder="Ej. Saco Percarbonato 25 kg, Pack 100 bolsas..."
            value={insumoNombre}
            onChange={(e) => setInsumoNombre(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>

        {/* Empaques x Contenido (para sacos de 25 kg o packs de 100 bolsas) */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Cantidad comprada y stock que ingresa
          </p>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Sacos / Packs
              </label>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Trae c/u
              </label>
              <input
                type="number"
                min="0.001"
                step="any"
                required
                value={contenidoPorEmpaque}
                onChange={(e) => setContenidoPorEmpaque(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Unidad
              </label>
              <select
                value={unidadStock}
                onChange={(e) => setUnidadStock(e.target.value as UnidadMedida)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                {UNIDAD_OPTIONS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.value}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-teal-800">
            <span>Stock que se sumará:</span>
            <span className="font-extrabold">+{formatQty(totalStockIngresado, unidadStock)}</span>
          </div>
        </div>

        {/* Precio por saco/pack */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Costo por saco / pack *
          </label>
          <input
            type="number"
            min="0"
            step="any"
            required
            placeholder="Ej. 40000"
            value={costoUnitario}
            onChange={(e) => setCostoUnitario(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Total pagado
            </p>
            {costoPorUnidadBase > 0 && (
              <p className="text-[11px] text-emerald-700/80">
                ≈ {formatCurrency(costoPorUnidadBase, currencyCode)} / {unidadStock}
              </p>
            )}
          </div>
          <span className="text-lg font-extrabold text-emerald-900">
            {formatCurrency(totalCalculado, currencyCode)}
          </span>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Categoría
          </label>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIAS_INSUMO_SUGERIDAS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoria(cat)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  categoria === cat
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Fecha *
            </label>
            <input
              type="date"
              required
              value={fechaCompra}
              onChange={(e) => setFechaCompra(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Medio de pago
            </label>
            <select
              value={medioPago}
              onChange={(e) => setMedioPago(e.target.value as MedioPagoCompra)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            >
              <option value="Transferencia">Transferencia</option>
              <option value="Efectivo">Efectivo</option>
              <option value="Tarjeta">Tarjeta</option>
              <option value="Otro">Otro</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Proveedor / Tienda (opcional)
          </label>
          <input
            type="text"
            placeholder="Ej. Distribuidora Química, MercadoLibre..."
            value={proveedor}
            onChange={(e) => setProveedor(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Notas (opcional)
          </label>
          <textarea
            rows={2}
            placeholder="Factura, lote, observaciones..."
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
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
            disabled={saving}
            className="flex-1 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-60"
          >
            {saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Registrar compra'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
