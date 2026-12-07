import { type FormEvent, useEffect, useState } from 'react';
import { saveCliente } from '../db/database';
import type { Cliente } from '../types/models';
import { ModalSheet } from './ModalSheet';

interface ClienteModalProps {
  open: boolean;
  editing: Cliente | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function ClienteModal({ open, editing, onClose, onSaved }: ClienteModalProps) {
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [contactoExtra, setContactoExtra] = useState('');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setNombre(editing.nombre);
      setTelefono(editing.telefono);
      setContactoExtra(editing.contacto_extra);
      setNotas(editing.notas);
    } else {
      setNombre('');
      setTelefono('');
      setContactoExtra('');
      setNotas('');
    }
  }, [open, editing]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    setSaving(true);
    try {
      await saveCliente({
        id: editing?.id,
        nombre: nombre.trim(),
        telefono: telefono.trim(),
        contacto_extra: contactoExtra.trim(),
        notas: notas.trim(),
        activo: true,
      });
      onSaved(editing ? 'Cliente actualizado.' : 'Cliente agregado.');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet open={open} title={editing ? 'Editar Cliente' : 'Nuevo Cliente'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Nombre *
          </label>
          <input
            type="text"
            required
            placeholder="Ej. Camila Soto"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Teléfono / WhatsApp
          </label>
          <input
            type="tel"
            placeholder="Ej. +56 9 1234 5678"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Instagram / Dirección (opcional)
          </label>
          <input
            type="text"
            placeholder="Ej. @camila.s / Providencia"
            value={contactoExtra}
            onChange={(e) => setContactoExtra(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Notas
          </label>
          <textarea
            rows={2}
            placeholder="Preferencias de entrega, horario..."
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
            disabled={saving}
            className="flex-1 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-60"
          >
            {saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Agregar cliente'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
