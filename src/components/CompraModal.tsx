import { type FormEvent, useEffect, useState } from 'react';
import { saveCompra } from '../db/database';
import {
  CATEGORIAS_INSUMO_SUGERIDAS,
  type CompraInsumo,
  type MedioPagoCompra,
} from '../types/models';
import { formatCurrency, getTodayISO } from '../utils/format';
import { ModalSheet } from './ModalSheet';

interface CompraModalProps {
  open: boolean;
  editing: CompraInsumo | null;
  currencyCode: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function CompraModal({ open, editing, currencyCode, onClose, onSaved }: CompraModalProps) {
  const [fechaCompra, setFechaCompra] = useState(getTodayISO());
  const [insumo, setInsumo] = useState('');
  const [categoria, setCategoria] = useState<string>(CATEGORIAS_INSUMO_SUGERIDAS[0]);
  const [cantidad, setCantidad] = useState('1');
  const [costoUnitario, setCostoUnitario] = useState('');
  const [proveedor, setProveedor] = useState('');
  const [medioPago, setMedioPago] = useState<MedioPagoCompra>('Transferencia');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setFechaCompra(editing.fecha_compra || getTodayISO());
      setInsumo(editing.insumo);
      setCategoria(editing.categoria || 'Otros');
      setCantidad(String(editing.cantidad || 1));
      setCostoUnitario(String(editing.costo_unitario || ''));
      setProveedor(editing.proveedor || '');
      setMedioPago(editing.medio_pago || 'Transferencia');
      setNotas(editing.notas || '');
    } else {
      setFechaCompra(getTodayISO());
      setInsumo('');
      setCategoria(CATEGORIAS_INSUMO_SUGERIDAS[0]);
      setCantidad('1');
      setCostoUnitario('');
      setProveedor('');
      setMedioPago('Transferencia');
      setNotas('');
    }
  }, [open, editing]);

  const numCantidad = Math.max(1, Number(cantidad) || 1);
  const numCosto = Math.max(0, Number(costoUnitario) || 0);
  const totalCalculado = numCantidad * numCosto;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!insumo.trim()) return;
    setSaving(true);
    try {
      await saveCompra({
        id: editing?.id,
        fecha_compra: fechaCompra,
        insumo: insumo.trim(),
        categoria: categoria.trim() || 'Otros',
        cantidad: numCantidad,
        costo_unitario: numCosto,
        total: totalCalculado,
        proveedor: proveedor.trim(),
        medio_pago: medioPago,
        notas: notas.trim(),
      });
      onSaved(editing ? 'Compra actualizada.' : 'Compra de insumo registrada.');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet open={open} title={editing ? 'Editar Compra de Insumo' : 'Nueva Compra de Insumo'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Insumo / Artículo comprado *
          </label>
          <input
            type="text"
            required
            placeholder="Ej. Pack 100 bolsas kraft, Rollo etiquetas adhesivas..."
            value={insumo}
            onChange={(e) => setInsumo(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
          />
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
              Cantidad
            </label>
            <input
              type="number"
              min="1"
              step="1"
              required
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Costo unitario *
            </label>
            <input
              type="number"
              min="0"
              step="any"
              required
              placeholder="0"
              value={costoUnitario}
              onChange={(e) => setCostoUnitario(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Total de compra
          </span>
          <span className="text-lg font-extrabold text-emerald-900">
            {formatCurrency(totalCalculado, currencyCode)}
          </span>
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
            placeholder="Ej. MercadoLibre, Librería Nacional, Meiggs..."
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
            placeholder="Boleta, medidas, observaciones..."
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
            className="flex-1 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm active:scale-98 disabled:opacity-60"
          >
            {saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Registrar compra'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
