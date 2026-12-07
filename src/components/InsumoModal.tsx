import { type FormEvent, useEffect, useState } from 'react';
import { saveInsumo } from '../db/database';
import {
  CATEGORIAS_INSUMO_SUGERIDAS,
  UNIDAD_OPTIONS,
  type Insumo,
  type UnidadMedida,
} from '../types/models';
import { ModalSheet } from './ModalSheet';

interface InsumoModalProps {
  open: boolean;
  editing: Insumo | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function InsumoModal({ open, editing, onClose, onSaved }: InsumoModalProps) {
  const [nombre, setNombre] = useState('');
  const [categoria, setCategoria] = useState<string>(CATEGORIAS_INSUMO_SUGERIDAS[0]);
  const [unidad, setUnidad] = useState<UnidadMedida>('kg');
  const [stockInicial, setStockInicial] = useState('0');
  const [stockMinimo, setStockMinimo] = useState('5');
  const [costoReferencia, setCostoReferencia] = useState('');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setNombre(editing.nombre);
      setCategoria(editing.categoria || 'Otros');
      setUnidad(editing.unidad);
      setStockInicial(String(editing.stock_inicial ?? 0));
      setStockMinimo(String(editing.stock_minimo ?? 0));
      setCostoReferencia(editing.costo_referencia ? String(editing.costo_referencia) : '');
      setNotas(editing.notas || '');
    } else {
      setNombre('');
      setCategoria(CATEGORIAS_INSUMO_SUGERIDAS[0]);
      setUnidad('kg');
      setStockInicial('0');
      setStockMinimo('5');
      setCostoReferencia('');
      setNotas('');
    }
  }, [open, editing]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    setSaving(true);
    try {
      await saveInsumo({
        id: editing?.id,
        nombre: nombre.trim(),
        categoria: categoria.trim() || 'Otros',
        unidad,
        stock_inicial: Number(stockInicial) || 0,
        stock_minimo: Math.max(0, Number(stockMinimo) || 0),
        costo_referencia: Math.max(0, Number(costoReferencia) || 0),
        notas: notas.trim(),
        activo: true,
      });
      onSaved(editing ? 'Insumo actualizado.' : 'Insumo agregado al inventario.');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet open={open} title={editing ? 'Editar Insumo' : 'Nuevo Insumo en Inventario'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Nombre del insumo *
          </label>
          <input
            type="text"
            required
            placeholder="Ej. Percarbonato de Sodio, Bolsa 1 kg, Etiquetas..."
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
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
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                  categoria === cat
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-600'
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
              Unidad de stock *
            </label>
            <select
              value={unidad}
              onChange={(e) => setUnidad(e.target.value as UnidadMedida)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
            >
              {UNIDAD_OPTIONS.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Alerta mínimo ({unidad})
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={stockMinimo}
              onChange={(e) => setStockMinimo(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Stock inicial / ajuste ({unidad})
            </label>
            <input
              type="number"
              step="any"
              value={stockInicial}
              onChange={(e) => setStockInicial(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
            />
            <p className="mt-1 text-[10px] text-slate-400">
              Lo que ya tienes hoy antes de registrar compras nuevas.
            </p>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Costo ref. por {unidad}
            </label>
            <input
              type="number"
              min="0"
              step="any"
              placeholder="Ej. 1600"
              value={costoReferencia}
              onChange={(e) => setCostoReferencia(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
            />
            <p className="mt-1 text-[10px] text-slate-400">
              Se recalcula luego con tus compras reales.
            </p>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Notas (opcional)
          </label>
          <textarea
            rows={2}
            placeholder="Ej. Saco de 25 kg, proveedor habitual..."
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-500 focus:outline-none"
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
            className="flex-1 rounded-xl bg-teal-700 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-60"
          >
            {saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Crear insumo'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
