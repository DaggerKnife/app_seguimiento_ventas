import { type FormEvent, useEffect, useState } from 'react';
import { saveProducto } from '../db/database';
import type { ProductoCatalogo } from '../types/models';
import { ModalSheet } from './ModalSheet';

interface ProductoModalProps {
  open: boolean;
  editing: ProductoCatalogo | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function ProductoModal({ open, editing, onClose, onSaved }: ProductoModalProps) {
  const [nombre, setNombre] = useState('');
  const [precioSugerido, setPrecioSugerido] = useState('');
  const [categoria, setCategoria] = useState('General');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setNombre(editing.nombre);
      setPrecioSugerido(String(editing.precio_sugerido || ''));
      setCategoria(editing.categoria || 'General');
    } else {
      setNombre('');
      setPrecioSugerido('');
      setCategoria('General');
    }
  }, [open, editing]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    setSaving(true);
    try {
      await saveProducto({
        id: editing?.id,
        nombre: nombre.trim(),
        precio_sugerido: Number(precioSugerido) || 0,
        categoria: categoria.trim() || 'General',
        activo: true,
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
            Nombre del producto *
          </label>
          <input
            type="text"
            required
            placeholder="Ej. Taza personalizada 11oz"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Precio sugerido *
            </label>
            <input
              type="number"
              min="0"
              step="any"
              required
              placeholder="0"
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
              placeholder="Ej. Regalos, Ropa..."
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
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
