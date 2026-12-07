import { Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { saveProducto } from '../db/database';
import type { Insumo, ProductoCatalogo, RecetaItem, UnidadMedida } from '../types/models';
import { formatCurrency } from '../utils/format';
import {
  estimateRecipeCost,
  formatQty,
  getCompatibleUnits,
  type StockBalance,
} from '../utils/inventory';
import { ModalSheet } from './ModalSheet';

interface ProductoModalProps {
  open: boolean;
  editing: ProductoCatalogo | null;
  insumos: Insumo[];
  stockBalanceMap: Map<string, StockBalance>;
  currencyCode: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function ProductoModal({
  open,
  editing,
  insumos,
  stockBalanceMap,
  currencyCode,
  onClose,
  onSaved,
}: ProductoModalProps) {
  const [nombre, setNombre] = useState('');
  const [precioSugerido, setPrecioSugerido] = useState('');
  const [categoria, setCategoria] = useState('General');
  const [receta, setReceta] = useState<RecetaItem[]>([]);

  // Campos para agregar un ingrediente a la receta
  const [selInsumoId, setSelInsumoId] = useState('');
  const [ingQty, setIngQty] = useState('1');
  const [ingUnit, setIngUnit] = useState<UnidadMedida>('kg');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setNombre(editing.nombre);
      setPrecioSugerido(String(editing.precio_sugerido || ''));
      setCategoria(editing.categoria || 'General');
      setReceta(editing.receta ? [...editing.receta] : []);
    } else {
      setNombre('');
      setPrecioSugerido('');
      setCategoria('General');
      setReceta([]);
    }
    setSelInsumoId('');
    setIngQty('1');
  }, [open, editing]);

  const selectedInsumo = insumos.find((i) => i.id === selInsumoId);
  const compatibleUnits = selectedInsumo ? getCompatibleUnits(selectedInsumo.unidad) : (['unid'] as UnidadMedida[]);

  const handleSelectInsumo = (id: string) => {
    setSelInsumoId(id);
    const found = insumos.find((i) => i.id === id);
    if (found) {
      setIngUnit(found.unidad);
    }
  };

  const handleAddIngrediente = () => {
    if (!selectedInsumo) return;
    const qty = Number(ingQty);
    if (!Number.isFinite(qty) || qty <= 0) return;

    setReceta((prev) => {
      const idx = prev.findIndex((r) => r.insumo_id === selectedInsumo.id);
      const nextItem: RecetaItem = {
        insumo_id: selectedInsumo.id,
        insumo_nombre: selectedInsumo.nombre,
        cantidad: qty,
        unidad: ingUnit,
      };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = nextItem;
        return copy;
      }
      return [...prev, nextItem];
    });
    setSelInsumoId('');
    setIngQty('1');
  };

  const handleRemoveIngrediente = (insumoId: string) => {
    setReceta((prev) => prev.filter((r) => r.insumo_id !== insumoId));
  };

  const costoEstimado = estimateRecipeCost(receta, stockBalanceMap);
  const precioNum = Number(precioSugerido) || 0;
  const margenEstimado = precioNum - costoEstimado;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    setSaving(true);
    try {
      await saveProducto({
        id: editing?.id,
        nombre: nombre.trim(),
        precio_sugerido: precioNum,
        categoria: categoria.trim() || 'General',
        activo: true,
        receta,
      });
      onSaved(editing ? 'Producto actualizado.' : 'Producto agregado al catálogo.');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet open={open} title={editing ? 'Editar Producto' : 'Nuevo Producto al Catálogo'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Nombre del formato / artículo *
          </label>
          <input
            type="text"
            required
            placeholder="Ej. Percarbonato 1 kg, Percarbonato 500 g..."
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Precio venta *
            </label>
            <input
              type="number"
              min="0"
              step="any"
              required
              placeholder="Ej. 4500"
              value={precioSugerido}
              onChange={(e) => setPrecioSugerido(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Categoría
            </label>
            <input
              type="text"
              placeholder="Ej. Limpieza"
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Receta / Fraccionamiento de Insumos */}
        <div className="rounded-2xl border border-teal-200 bg-teal-50/40 p-3.5 space-y-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-teal-900">
              Insumos que descuenta por unidad vendida
            </p>
            <p className="text-[11px] text-slate-500">
              Ej: 1 kg (o 500 g) de Percarbonato + 1 Bolsa + 1 Etiqueta.
            </p>
          </div>

          {insumos.length === 0 ? (
            <p className="rounded-xl bg-white p-2.5 text-xs text-slate-500">
              Crea primero tus insumos en la pestaña <strong>Insumos → Balance Stock</strong> para asociarlos aquí.
            </p>
          ) : (
            <div className="space-y-2">
              <select
                value={selInsumoId}
                onChange={(e) => handleSelectInsumo(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-500 focus:outline-none"
              >
                <option value="">Selecciona un insumo para agregar...</option>
                {insumos.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nombre} (stock en {i.unidad})
                  </option>
                ))}
              </select>

              {selectedInsumo && (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0.001"
                    step="any"
                    value={ingQty}
                    onChange={(e) => setIngQty(e.target.value)}
                    placeholder="Cant."
                    className="w-24 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-teal-500 focus:outline-none"
                  />
                  <select
                    value={ingUnit}
                    onChange={(e) => setIngUnit(e.target.value as UnidadMedida)}
                    className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-teal-500 focus:outline-none"
                  >
                    {compatibleUnits.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddIngrediente}
                    className="ml-auto inline-flex items-center gap-1 rounded-xl bg-teal-700 px-3 py-2 text-xs font-bold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar
                  </button>
                </div>
              )}
            </div>
          )}

          {receta.length > 0 && (
            <div className="space-y-1.5">
              {receta.map((item) => (
                <div
                  key={item.insumo_id}
                  className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs shadow-2xs"
                >
                  <span className="font-medium text-slate-800">
                    {item.insumo_nombre}{' '}
                    <strong className="text-teal-700">
                      ({formatQty(item.cantidad, item.unidad)})
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveIngrediente(item.insumo_id)}
                    className="text-rose-500 hover:text-rose-700"
                    aria-label="Quitar insumo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {receta.length > 0 && costoEstimado > 0 && (
            <div className="flex items-center justify-between border-t border-teal-200/70 pt-2 text-xs">
              <span className="text-slate-600">
                Costo insumos: <strong>{formatCurrency(costoEstimado, currencyCode)}</strong>
              </span>
              {precioNum > 0 && (
                <span className={margenEstimado >= 0 ? 'font-bold text-emerald-700' : 'font-bold text-rose-600'}>
                  Margen: {formatCurrency(margenEstimado, currencyCode)}
                </span>
              )}
            </div>
          )}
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
            className="flex-1 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-60"
          >
            {saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Agregar'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
