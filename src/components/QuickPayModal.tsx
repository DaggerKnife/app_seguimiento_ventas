import { Banknote, Landmark } from 'lucide-react';
import { useEffect, useState } from 'react';
import { saveVenta } from '../db/database';
import type { MedioPago, Venta } from '../types/models';
import { formatCurrency, formatShortDate, getTodayISO } from '../utils/format';
import { ModalSheet } from './ModalSheet';

interface QuickPayModalProps {
  venta: Venta | null;
  currencyCode: string;
  onClose: () => void;
  onPaid: (message: string) => void;
}

export function QuickPayModal({ venta, currencyCode, onClose, onPaid }: QuickPayModalProps) {
  const [medioPago, setMedioPago] = useState<MedioPago>('Transferencia');
  const [fechaPago, setFechaPago] = useState(getTodayISO());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!venta) return;
    setMedioPago(venta.medio_pago !== 'N/A' ? venta.medio_pago : 'Transferencia');
    setFechaPago(getTodayISO());
  }, [venta]);

  if (!venta) return null;

  const handleConfirm = async () => {
    setSaving(true);
    try {
      await saveVenta({
        ...venta,
        estado: 'Pagado',
        medio_pago: medioPago,
        fecha_pago: fechaPago || getTodayISO(),
      });
      onPaid(`Pago de ${venta.cliente_nombre} registrado (${medioPago}).`);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet open={Boolean(venta)} title="Registrar Pago" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-2xl bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">{venta.cliente_nombre}</p>
            {venta.estado === 'Entregado' && (
              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                Entregado{venta.fecha_entrega ? ` · ${formatShortDate(venta.fecha_entrega)}` : ''}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm font-bold text-slate-900">
            {venta.cantidad}x {venta.producto}
          </p>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">
            {formatCurrency(venta.total, currencyCode)}
          </p>
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            ¿Cómo pagó el cliente?
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMedioPago('Transferencia')}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-4 text-sm font-bold transition-all ${
                medioPago === 'Transferencia'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Landmark className="h-6 w-6" />
              Transferencia
            </button>
            <button
              type="button"
              onClick={() => setMedioPago('Efectivo')}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-4 text-sm font-bold transition-all ${
                medioPago === 'Efectivo'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Banknote className="h-6 w-6" />
              Efectivo
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Fecha de pago
          </label>
          <input
            type="date"
            value={fechaPago}
            onChange={(e) => setFechaPago(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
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
            type="button"
            disabled={saving}
            onClick={handleConfirm}
            className="flex-1 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-60"
          >
            {saving ? 'Guardando...' : 'Confirmar Pago'}
          </button>
        </div>
      </div>
    </ModalSheet>
  );
}
