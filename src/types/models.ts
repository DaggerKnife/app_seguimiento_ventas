export type EstadoVenta = 'Pendiente' | 'Entregado' | 'Pagado' | 'Cancelado';
export type MedioPago = 'Efectivo' | 'Transferencia' | 'N/A';
export type MedioPagoCompra = 'Efectivo' | 'Transferencia' | 'Tarjeta' | 'Otro';
export type EntityType = 'ventas' | 'compras' | 'clientes' | 'catalogo' | 'insumos';
export type UnidadMedida = 'kg' | 'g' | 'unid' | 'L' | 'ml';

export interface BaseEntity {
  id: string;
  updated_at: string; // ISO 8601
  deleted: boolean;
}

export interface Insumo extends BaseEntity {
  nombre: string;
  categoria: string;
  unidad: UnidadMedida;
  stock_inicial: number;
  stock_minimo: number;
  costo_referencia: number; // Costo por 1 unidad base (ej. $/kg o $/bolsa)
  notas: string;
  activo: boolean;
}

export interface RecetaItem {
  insumo_id: string;
  insumo_nombre: string;
  cantidad: number;
  unidad: UnidadMedida;
}

export interface VentaItem {
  producto_id: string;
  producto_nombre: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  consumo_unitario: RecetaItem[];
}

export interface ConsumoInsumoResumen {
  insumo_id: string;
  insumo_nombre: string;
  cantidad: number; // En la unidad base del insumo
  unidad: UnidadMedida;
}

export interface Venta extends BaseEntity {
  fecha_encargo: string; // YYYY-MM-DD
  cliente_id: string;
  cliente_nombre: string;
  producto: string; // Texto resumen legible para UI y Google Sheets
  cantidad: number;
  precio_unitario: number;
  total: number;
  estado: EstadoVenta;
  medio_pago: MedioPago;
  fecha_entrega?: string; // YYYY-MM-DD or ''
  fecha_pago: string; // YYYY-MM-DD or ''
  notas: string;
  items?: VentaItem[];
  consumo_insumos?: ConsumoInsumoResumen[];
}

export interface CompraInsumo extends BaseEntity {
  fecha_compra: string; // YYYY-MM-DD
  insumo_id: string; // Enlace opcional al maestro Insumo para sumar stock
  insumo: string;
  categoria: string;
  cantidad: number; // Ej. 1 saco, 2 packs
  contenido_por_empaque: number; // Ej. 25 (kg por saco) o 100 (bolsas por pack)
  unidad_stock: UnidadMedida; // Ej. 'kg', 'unid'
  cantidad_stock: number; // cantidad * contenido_por_empaque
  costo_unitario: number; // Costo por empaque/saco/pack
  total: number; // cantidad * costo_unitario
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
  receta?: RecetaItem[];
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
  biometricLock: boolean;
  currencyCode: string;
  currencySymbol: string;
  lastSyncAt: string | null;
}

export interface SyncPayload {
  ventas: Venta[];
  compras: CompraInsumo[];
  clientes: Cliente[];
  catalogo: ProductoCatalogo[];
  insumos: Insumo[];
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
  'Materia Prima',
  'Bolsas y Empaque',
  'Etiquetas y Stickers',
  'Envíos y Despacho',
  'Herramientas',
  'Otros',
] as const;

export const UNIDAD_OPTIONS: { value: UnidadMedida; label: string }[] = [
  { value: 'kg', label: 'Kilogramos (kg)' },
  { value: 'g', label: 'Gramos (g)' },
  { value: 'unid', label: 'Unidades (unid)' },
  { value: 'L', label: 'Litros (L)' },
  { value: 'ml', label: 'Mililitros (ml)' },
];

export const CURRENCY_OPTIONS = [
  { code: 'CLP', symbol: '$', label: 'Peso Chileno (CLP $)', decimals: 0 },
  { code: 'USD', symbol: 'US$', label: 'Dólar (USD US$)', decimals: 2 },
  { code: 'ARS', symbol: '$', label: 'Peso Argentino (ARS $)', decimals: 0 },
  { code: 'MXN', symbol: '$', label: 'Peso Mexicano (MXN $)', decimals: 2 },
  { code: 'PEN', symbol: 'S/', label: 'Sol Peruano (PEN S/)', decimals: 2 },
  { code: 'COP', symbol: '$', label: 'Peso Colombiano (COP $)', decimals: 0 },
] as const;
