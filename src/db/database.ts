import Dexie, { type Table } from 'dexie';
import type {
  AppSettings,
  Cliente,
  CompraInsumo,
  EntityType,
  ProductoCatalogo,
  SyncQueueItem,
  Venta,
} from '../types/models';
import { generateId } from '../utils/format';

const SETTINGS_STORAGE_KEY = 'app_seguimiento_ventas_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  scriptUrl: '',
  apiToken: '',
  autoSync: true,
  currencyCode: 'CLP',
  currencySymbol: '$',
  lastSyncAt: null,
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(partial: Partial<AppSettings>): AppSettings {
  const updated = { ...loadSettings(), ...partial };
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
  return updated;
}

class SeguimientoVentasDB extends Dexie {
  ventas!: Table<Venta, string>;
  compras!: Table<CompraInsumo, string>;
  clientes!: Table<Cliente, string>;
  catalogo!: Table<ProductoCatalogo, string>;
  syncQueue!: Table<SyncQueueItem, string>;

  constructor() {
    super('SeguimientoVentasDB');
    this.version(1).stores({
      ventas: 'id, fecha_encargo, cliente_id, estado, medio_pago, updated_at, deleted',
      compras: 'id, fecha_compra, categoria, updated_at, deleted',
      clientes: 'id, nombre, activo, updated_at, deleted',
      catalogo: 'id, nombre, categoria, activo, updated_at, deleted',
      syncQueue: 'key, entity, entityId, updatedAt',
    });
  }
}

export const db = new SeguimientoVentasDB();

async function enqueueChange(entity: EntityType, entityId: string, updatedAt: string): Promise<void> {
  await db.syncQueue.put({
    key: `${entity}:${entityId}`,
    entity,
    entityId,
    updatedAt,
  });
}

// --- VENTAS ---
export type VentaInput = Omit<Venta, 'id' | 'updated_at' | 'deleted' | 'total'> & {
  id?: string;
  total?: number;
};

export async function saveVenta(input: VentaInput): Promise<Venta> {
  const now = new Date().toISOString();
  const id = input.id || generateId();
  const cantidad = Number(input.cantidad) || 1;
  const precioUnitario = Number(input.precio_unitario) || 0;
  const total = input.total !== undefined ? Number(input.total) : cantidad * precioUnitario;

  const record: Venta = {
    id,
    fecha_encargo: input.fecha_encargo,
    cliente_id: input.cliente_id || '',
    cliente_nombre: input.cliente_nombre.trim(),
    producto: input.producto.trim(),
    cantidad,
    precio_unitario: precioUnitario,
    total,
    estado: input.estado,
    medio_pago: input.estado === 'Cancelado' ? 'N/A' : input.medio_pago,
    fecha_pago: input.estado === 'Pagado' ? input.fecha_pago || input.fecha_encargo : '',
    notas: input.notas.trim(),
    updated_at: now,
    deleted: false,
  };

  await db.transaction('rw', db.ventas, db.syncQueue, async () => {
    await db.ventas.put(record);
    await enqueueChange('ventas', id, now);
  });

  return record;
}

export async function softDeleteVenta(id: string): Promise<void> {
  const existing = await db.ventas.get(id);
  if (!existing) return;
  const now = new Date().toISOString();
  await db.transaction('rw', db.ventas, db.syncQueue, async () => {
    await db.ventas.put({ ...existing, deleted: true, updated_at: now });
    await enqueueChange('ventas', id, now);
  });
}

// --- COMPRAS DE INSUMOS ---
export type CompraInput = Omit<CompraInsumo, 'id' | 'updated_at' | 'deleted' | 'total'> & {
  id?: string;
  total?: number;
};

export async function saveCompra(input: CompraInput): Promise<CompraInsumo> {
  const now = new Date().toISOString();
  const id = input.id || generateId();
  const cantidad = Number(input.cantidad) || 1;
  const costoUnitario = Number(input.costo_unitario) || 0;
  const total = input.total !== undefined ? Number(input.total) : cantidad * costoUnitario;

  const record: CompraInsumo = {
    id,
    fecha_compra: input.fecha_compra,
    insumo: input.insumo.trim(),
    categoria: input.categoria.trim() || 'Otros',
    cantidad,
    costo_unitario: costoUnitario,
    total,
    proveedor: input.proveedor.trim(),
    medio_pago: input.medio_pago,
    notas: input.notas.trim(),
    updated_at: now,
    deleted: false,
  };

  await db.transaction('rw', db.compras, db.syncQueue, async () => {
    await db.compras.put(record);
    await enqueueChange('compras', id, now);
  });

  return record;
}

export async function softDeleteCompra(id: string): Promise<void> {
  const existing = await db.compras.get(id);
  if (!existing) return;
  const now = new Date().toISOString();
  await db.transaction('rw', db.compras, db.syncQueue, async () => {
    await db.compras.put({ ...existing, deleted: true, updated_at: now });
    await enqueueChange('compras', id, now);
  });
}

// --- CLIENTES ---
export type ClienteInput = Omit<Cliente, 'id' | 'updated_at' | 'deleted'> & {
  id?: string;
};

export async function saveCliente(input: ClienteInput): Promise<Cliente> {
  const now = new Date().toISOString();
  const id = input.id || generateId();
  const record: Cliente = {
    id,
    nombre: input.nombre.trim(),
    telefono: input.telefono.trim(),
    contacto_extra: input.contacto_extra.trim(),
    notas: input.notas.trim(),
    activo: input.activo ?? true,
    updated_at: now,
    deleted: false,
  };

  await db.transaction('rw', db.clientes, db.syncQueue, async () => {
    await db.clientes.put(record);
    await enqueueChange('clientes', id, now);
  });

  return record;
}

export async function softDeleteCliente(id: string): Promise<void> {
  const existing = await db.clientes.get(id);
  if (!existing) return;
  const now = new Date().toISOString();
  await db.transaction('rw', db.clientes, db.syncQueue, async () => {
    await db.clientes.put({ ...existing, deleted: true, activo: false, updated_at: now });
    await enqueueChange('clientes', id, now);
  });
}

// --- CATÁLOGO DE PRODUCTOS ---
export type ProductoInput = Omit<ProductoCatalogo, 'id' | 'updated_at' | 'deleted'> & {
  id?: string;
};

export async function saveProducto(input: ProductoInput): Promise<ProductoCatalogo> {
  const now = new Date().toISOString();
  const id = input.id || generateId();
  const record: ProductoCatalogo = {
    id,
    nombre: input.nombre.trim(),
    precio_sugerido: Number(input.precio_sugerido) || 0,
    categoria: input.categoria.trim() || 'General',
    activo: input.activo ?? true,
    updated_at: now,
    deleted: false,
  };

  await db.transaction('rw', db.catalogo, db.syncQueue, async () => {
    await db.catalogo.put(record);
    await enqueueChange('catalogo', id, now);
  });

  return record;
}

export async function softDeleteProducto(id: string): Promise<void> {
  const existing = await db.catalogo.get(id);
  if (!existing) return;
  const now = new Date().toISOString();
  await db.transaction('rw', db.catalogo, db.syncQueue, async () => {
    await db.catalogo.put({ ...existing, deleted: true, activo: false, updated_at: now });
    await enqueueChange('catalogo', id, now);
  });
}

export async function exportAllDataSnapshot() {
  const [ventas, compras, clientes, catalogo] = await Promise.all([
    db.ventas.filter((v) => !v.deleted).toArray(),
    db.compras.filter((c) => !c.deleted).toArray(),
    db.clientes.filter((c) => !c.deleted).toArray(),
    db.catalogo.filter((p) => !p.deleted).toArray(),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    ventas,
    compras,
    clientes,
    catalogo,
  };
}
