export type EstadoVenta = 'Pendiente' | 'Pagado' | 'Cancelado';
export type MedioPago = 'Efectivo' | 'Transferencia' | 'N/A';
export type MedioPagoCompra = 'Efectivo' | 'Transferencia' | 'Tarjeta' | 'Otro';
export type EntityType = 'ventas' | 'compras' | 'clientes' | 'catalogo';

export interface BaseEntity {
  id: string;
  updated_at: string; // ISO 8601
  deleted: boolean;
}

export interface Venta extends BaseEntity {
  fecha_encargo: string; // YYYY-MM-DD
  cliente_id: string;
  cliente_nombre: string;
  producto: string;
  cantidad: number;
  precio_unitario: number;
  total: number;
  estado: EstadoVenta;
  medio_pago: MedioPago;
  fecha_pago: string; // YYYY-MM-DD or ''
  notas: string;
}

export interface CompraInsumo extends BaseEntity {
  fecha_compra: string; // YYYY-MM-DD
  insumo: string;
  categoria: string;
  cantidad: number;
  costo_unitario: number;
  total: number;
  proveedor: string;
  medio_pago: MedioPagoCompra;
  notas: string;
}

export interface Cliente extends BaseEntity {
  nombre: string;
  telefono: string;
  contacto_extra: string;
  notas: string;
  activo: boolean;
}

export interface ProductoCatalogo extends BaseEntity {
  nombre: string;
  precio_sugerido: number;
  categoria: string;
  activo: boolean;
}

export interface SyncQueueItem {
  key: string; // `${entity}:${entityId}`
  entity: EntityType;
  entityId: string;
  updatedAt: string;
}

export interface AppSettings {
  scriptUrl: string;
  apiToken: string;
  autoSync: boolean;
  currencyCode: string; // 'CLP' | 'USD' | 'ARS' | 'MXN' | 'PEN' | 'COP'
  currencySymbol: string; // '$' | 'US$' | 'S/'
  lastSyncAt: string | null;
}

export interface SyncPayload {
  ventas: Venta[];
  compras: CompraInsumo[];
  clientes: Cliente[];
  catalogo: ProductoCatalogo[];
}

export interface SyncResponse {
  ok: boolean;
  error?: string;
  serverTime?: string;
  sheetName?: string;
  data?: SyncPayload;
  stats?: {
    pushed: number;
    pulled: number;
  };
}

export const CATEGORIAS_INSUMO_SUGERIDAS = [
  'Bolsas y Empaque',
  'Etiquetas y Stickers',
  'Materia Prima',
  'Envíos y Despacho',
  'Herramientas',
  'Otros',
] as const;

export const CURRENCY_OPTIONS = [
  { code: 'CLP', symbol: '$', label: 'Peso Chileno (CLP $)', decimals: 0 },
  { code: 'USD', symbol: 'US$', label: 'Dólar (USD US$)', decimals: 2 },
  { code: 'ARS', symbol: '$', label: 'Peso Argentino (ARS $)', decimals: 0 },
  { code: 'MXN', symbol: '$', label: 'Peso Mexicano (MXN $)', decimals: 2 },
  { code: 'PEN', symbol: 'S/', label: 'Sol Peruano (PEN S/)', decimals: 2 },
  { code: 'COP', symbol: '$', label: 'Peso Colombiano (COP $)', decimals: 0 },
] as const;
