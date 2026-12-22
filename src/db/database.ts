import Dexie, { type Table } from 'dexie';
import type {
  AppSettings,
  Cliente,
  CompraInsumo,
  EntityType,
  Insumo,
  ProductoCatalogo,
  SyncQueueItem,
  Venta,
} from '../types/models';
import { generateId } from '../utils/format';

const SETTINGS_STORAGE_KEY = 'app_seguimiento_ventas_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  scriptUrl: (import.meta.env.VITE_GSHEET_URL as string | undefined)?.trim() || '',
  apiToken: (import.meta.env.VITE_GSHEET_TOKEN as string | undefined)?.trim() || '',
  autoSync: true,
  biometricLock: true,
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
  insumos!: Table<Insumo, string>;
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

    this.version(2).stores({
      ventas: 'id, fecha_encargo, cliente_id, estado, medio_pago, updated_at, deleted',
      compras: 'id, fecha_compra, insumo_id, categoria, updated_at, deleted',
      clientes: 'id, nombre, activo, updated_at, deleted',
      catalogo: 'id, nombre, categoria, activo, updated_at, deleted',
      insumos: 'id, nombre, categoria, unidad, activo, updated_at, deleted',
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
    fecha_entrega:
      input.estado === 'Entregado'
        ? input.fecha_entrega || input.fecha_encargo
        : input.estado === 'Pagado'
          ? input.fecha_entrega || ''
          : '',
    fecha_pago: input.estado === 'Pagado' ? input.fecha_pago || input.fecha_encargo : '',
    notas: input.notas.trim(),
    items: input.items || [],
    consumo_insumos: input.consumo_insumos || [],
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

// --- INSUMOS (MAESTRO DE STOCK) ---
export type InsumoInput = Omit<Insumo, 'id' | 'updated_at' | 'deleted'> & {
  id?: string;
};

export async function saveInsumo(input: InsumoInput): Promise<Insumo> {
  const now = new Date().toISOString();
  const id = input.id || generateId();
  const record: Insumo = {
    id,
    nombre: input.nombre.trim(),
    categoria: input.categoria.trim() || 'Otros',
    unidad: input.unidad,
    stock_inicial: Number(input.stock_inicial) || 0,
    stock_minimo: Math.max(0, Number(input.stock_minimo) || 0),
    costo_referencia: Math.max(0, Number(input.costo_referencia) || 0),
    notas: input.notas.trim(),
    activo: input.activo ?? true,
    updated_at: now,
    deleted: false,
  };

  await db.transaction('rw', db.insumos, db.syncQueue, async () => {
    await db.insumos.put(record);
    await enqueueChange('insumos', id, now);
  });

  return record;
}

export async function softDeleteInsumo(id: string): Promise<void> {
  const existing = await db.insumos.get(id);
  if (!existing) return;
  const now = new Date().toISOString();
  await db.transaction('rw', db.insumos, db.syncQueue, async () => {
    await db.insumos.put({ ...existing, deleted: true, activo: false, updated_at: now });
    await enqueueChange('insumos', id, now);
  });
}

// --- COMPRAS DE INSUMOS ---
export type CompraInput = Omit<CompraInsumo, 'id' | 'updated_at' | 'deleted' | 'total' | 'cantidad_stock'> & {
  id?: string;
  total?: number;
  cantidad_stock?: number;
};

export async function saveCompra(input: CompraInput): Promise<CompraInsumo> {
  const now = new Date().toISOString();
  const id = input.id || generateId();
  const cantidad = Number(input.cantidad) || 1;
  const contenidoPorEmpaque = Math.max(0.001, Number(input.contenido_por_empaque) || 1);
  const cantidadStock =
    input.cantidad_stock !== undefined
      ? Number(input.cantidad_stock)
      : cantidad * contenidoPorEmpaque;
  const costoUnitario = Number(input.costo_unitario) || 0;
  const total = input.total !== undefined ? Number(input.total) : cantidad * costoUnitario;

  const record: CompraInsumo = {
    id,
    fecha_compra: input.fecha_compra,
    insumo_id: input.insumo_id || '',
    insumo: input.insumo.trim(),
    categoria: input.categoria.trim() || 'Otros',
    cantidad,
    contenido_por_empaque: contenidoPorEmpaque,
    unidad_stock: input.unidad_stock || 'unid',
    cantidad_stock: cantidadStock,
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
    receta: input.receta || [],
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

/**
 * Carga un kit editable de ejemplo (Percarbonato + bolsas + etiquetas + catálogo con recetas)
 * para probar el flujo completo de stock, compras a granel y ventas fraccionadas.
 */
export async function seedPercarbonatoStarterKit(): Promise<void> {
  const percarbonato = await saveInsumo({
    nombre: 'Percarbonato de Sodio',
    categoria: 'Materia Prima',
    unidad: 'kg',
    stock_inicial: 25,
    stock_minimo: 5,
    costo_referencia: 1600,
    notas: 'Saco a granel de 25 kg',
    activo: true,
  });

  const bolsa1kg = await saveInsumo({
    nombre: 'Bolsa 1 kg',
    categoria: 'Bolsas y Empaque',
    unidad: 'unid',
    stock_inicial: 50,
    stock_minimo: 15,
    costo_referencia: 80,
    notas: 'Bolsa ziploc / doypack 1 kg',
    activo: true,
  });

  const bolsa500g = await saveInsumo({
    nombre: 'Bolsa 500 g',
    categoria: 'Bolsas y Empaque',
    unidad: 'unid',
    stock_inicial: 50,
    stock_minimo: 15,
    costo_referencia: 60,
    notas: 'Bolsa ziploc / doypack 500 g',
    activo: true,
  });

  const etiqueta = await saveInsumo({
    nombre: 'Etiquetas adhesivas',
    categoria: 'Etiquetas y Stickers',
    unidad: 'unid',
    stock_inicial: 100,
    stock_minimo: 25,
    costo_referencia: 40,
    notas: 'Etiqueta con logo e instrucciones',
    activo: true,
  });

  await saveProducto({
    nombre: 'Percarbonato 1 kg',
    precio_sugerido: 4500,
    categoria: 'Limpieza',
    activo: true,
    receta: [
      { insumo_id: percarbonato.id, insumo_nombre: percarbonato.nombre, cantidad: 1, unidad: 'kg' },
      { insumo_id: bolsa1kg.id, insumo_nombre: bolsa1kg.nombre, cantidad: 1, unidad: 'unid' },
      { insumo_id: etiqueta.id, insumo_nombre: etiqueta.nombre, cantidad: 1, unidad: 'unid' },
    ],
  });

  await saveProducto({
    nombre: 'Percarbonato 500 g',
    precio_sugerido: 2500,
    categoria: 'Limpieza',
    activo: true,
    receta: [
      { insumo_id: percarbonato.id, insumo_nombre: percarbonato.nombre, cantidad: 500, unidad: 'g' },
      { insumo_id: bolsa500g.id, insumo_nombre: bolsa500g.nombre, cantidad: 1, unidad: 'unid' },
      { insumo_id: etiqueta.id, insumo_nombre: etiqueta.nombre, cantidad: 1, unidad: 'unid' },
    ],
  });

  await saveProducto({
    nombre: 'Percarbonato 2 kg',
    precio_sugerido: 8500,
    categoria: 'Limpieza',
    activo: true,
    receta: [
      { insumo_id: percarbonato.id, insumo_nombre: percarbonato.nombre, cantidad: 2, unidad: 'kg' },
      { insumo_id: bolsa1kg.id, insumo_nombre: bolsa1kg.nombre, cantidad: 2, unidad: 'unid' },
      { insumo_id: etiqueta.id, insumo_nombre: etiqueta.nombre, cantidad: 2, unidad: 'unid' },
    ],
  });
}

export async function exportAllDataSnapshot() {
  const [ventas, compras, insumos, clientes, catalogo] = await Promise.all([
    db.ventas.filter((v) => !v.deleted).toArray(),
    db.compras.filter((c) => !c.deleted).toArray(),
    db.insumos.filter((i) => !i.deleted).toArray(),
    db.clientes.filter((c) => !c.deleted).toArray(),
    db.catalogo.filter((p) => !p.deleted).toArray(),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    insumos,
    ventas,
    compras,
    clientes,
    catalogo,
  };
}
