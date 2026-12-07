import { UserPlus } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { saveCliente, saveVenta } from '../db/database';
import type { Cliente, EstadoVenta, MedioPago, ProductoCatalogo, Venta } from '../types/models';
import { formatCurrency, getTodayISO } from '../utils/format';
import { ModalSheet } from './ModalSheet';

interface VentaModalProps {
  open: boolean;
  editing: Venta | null;
  clientes: Cliente[];
  catalogo: ProductoCatalogo[];
  currencyCode: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function VentaModal({
  open,
  editing,
  clientes,
  catalogo,
  currencyCode,
  onClose,
  onSaved,
}: VentaModalProps) {
  const [fechaEncargo, setFechaEncargo] = useState(getTodayISO());
  const [clienteId, setClienteId] = useState('');
  const [clienteNombre, setClienteNombre] = useState('');
  const [creatingNewClient, setCreatingNewClient] = useState(false);
  const [newClientPhone, setNewClientPhone] = useState('');

  const [producto, setProducto] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [precioUnitario, setPrecioUnitario] = useState('');
  const [estado, setEstado] = useState<EstadoVenta>('Pendiente');
  const [medioPago, setMedioPago] = useState<MedioPago>('N/A');
  const [fechaPago, setFechaPago] = useState('');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setFechaEncargo(editing.fecha_encargo || getTodayISO());
      setClienteId(editing.cliente_id || '');
      setClienteNombre(editing.cliente_nombre || '');
      setCreatingNewClient(false);
      setNewClientPhone('');
      setProducto(editing.producto || '');
      setCantidad(String(editing.cantidad || 1));
      setPrecioUnitario(String(editing.precio_unitario || ''));
      setEstado(editing.estado);
      setMedioPago(editing.medio_pago);
      setFechaPago(editing.fecha_pago || '');
      setNotas(editing.notas || '');
    } else {
      setFechaEncargo(getTodayISO());
      setClienteId('');
      setClienteNombre('');
      setCreatingNewClient(clientes.length === 0);
      setNewClientPhone('');
      setProducto('');
      setCantidad('1');
      setPrecioUnitario('');
      setEstado('Pendiente');
      setMedioPago('N/A');
      setFechaPago('');
      setNotas('');
    }
  }, [open, editing, clientes.length]);

  const numCantidad = Math.max(1, Number(cantidad) || 1);
  const numPrecio = Math.max(0, Number(precioUnitario) || 0);
  const totalCalculado = numCantidad * numPrecio;

  const handleEstadoChange = (next: EstadoVenta) => {
    setEstado(next);
    if (next === 'Pagado') {
      if (medioPago === 'N/A') setMedioPago('Transferencia');
      if (!fechaPago) setFechaPago(getTodayISO());
    } else if (next === 'Cancelado') {
      setMedioPago('N/A');
      setFechaPago('');
    } else {
      setFechaPago('');
    }
  };

  const handleSelectClient = (selectedId: string) => {
    setClienteId(selectedId);
    const found = clientes.find((c) => c.id === selectedId);
    setClienteNombre(found ? found.nombre : '');
  };

  const handlePickCatalogo = (prodId: string) => {
    const found = catalogo.find((p) => p.id === prodId);
    if (!found) return;
    setProducto(found.nombre);
    if (found.precio_sugerido > 0) {
      setPrecioUnitario(String(found.precio_sugerido));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const finalClienteNombre = clienteNombre.trim();
    if (!finalClienteNombre || !producto.trim()) return;

    setSaving(true);
    try {
      let finalClienteId = clienteId;

      // Si es un cliente nuevo escrito al vuelo, lo creamos automáticamente en la tabla Clientes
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

      await saveVenta({
        id: editing?.id,
        fecha_encargo: fechaEncargo,
        cliente_id: finalClienteId,
        cliente_nombre: finalClienteNombre,
        producto: producto.trim(),
        cantidad: numCantidad,
        precio_unitario: numPrecio,
        total: totalCalculado,
        estado,
        medio_pago: estado === 'Cancelado' ? 'N/A' : medioPago,
        fecha_pago: estado === 'Pagado' ? fechaPago || getTodayISO() : '',
        notas: notas.trim(),
      });

      onSaved(editing ? 'Pedido actualizado.' : 'Pedido registrado correctamente.');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const activeCatalogo = catalogo.filter((p) => p.activo);

  return (
    <ModalSheet open={open} title={editing ? 'Editar Pedido / Venta' : 'Nuevo Pedido / Venta'} onClose={onClose}>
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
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
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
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

        {/* Producto / Artículo */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Artículo / Producto *
          </label>
          {activeCatalogo.length > 0 && (
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handlePickCatalogo(e.target.value);
              }}
              className="mb-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Elegir desde mi catálogo rápido (opcional)...</option>
              {activeCatalogo.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} — {formatCurrency(p.precio_sugerido, currencyCode)}
                </option>
              ))}
            </select>
          )}
          <input
            type="text"
            required
            placeholder="Ej. Polera personalizada talla M, Taza sublimada..."
            value={producto}
            onChange={(e) => setProducto(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        {/* Cantidad y Precio */}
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
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Precio unitario *
            </label>
            <input
              type="number"
              min="0"
              step="any"
              required
              placeholder="0"
              value={precioUnitario}
              onChange={(e) => setPrecioUnitario(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Banner Total */}
        <div className="flex items-center justify-between rounded-2xl bg-indigo-50 px-4 py-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
            Total del pedido
          </span>
          <span className="text-lg font-extrabold text-indigo-900">
            {formatCurrency(totalCalculado, currencyCode)}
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
          <div className="grid grid-cols-3 gap-2">
            {(['Pendiente', 'Pagado', 'Cancelado'] as EstadoVenta[]).map((opt) => {
              const active = estado === opt;
              const style =
                opt === 'Pagado'
                  ? active
                    ? 'border-emerald-600 bg-emerald-600 text-white'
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
        </div>

        {/* Medio de pago (cuando no está Cancelado) */}
        {estado !== 'Cancelado' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

        {/* Notas */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Notas (opcional)
          </label>
          <textarea
            rows={2}
            placeholder="Detalles del pedido, entrega, personalización..."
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
            className="flex-1 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm active:scale-98 disabled:opacity-60"
          >
            {saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Registrar pedido'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
