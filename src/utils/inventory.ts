import type {
  CompraInsumo,
  ConsumoInsumoResumen,
  Insumo,
  RecetaItem,
  UnidadMedida,
  Venta,
  VentaItem,
} from '../types/models';

export type EstadoStock = 'ok' | 'justo' | 'critico';

export interface StockBalance {
  insumo: Insumo;
  stockInicial: number;
  comprado: number;
  consumido: number;
  stockActual: number;
  stockMinimo: number;
  costoPromedioUnidad: number;
  estado: EstadoStock;
  porcentajeBarra: number;
}

export function roundQty(val: number): number {
  return Math.round((val + Number.EPSILON) * 1000) / 1000;
}

export function formatQty(val: number, unit: UnidadMedida): string {
  const clean = roundQty(val);
  const formatted = new Intl.NumberFormat('es-CL', {
    minimumFractionDigits: 0,
    maximumFractionDigits: unit === 'unid' ? 0 : 2,
  }).format(clean);
  return `${formatted} ${unit}`;
}

export function getCompatibleUnits(baseUnit: UnidadMedida): UnidadMedida[] {
  if (baseUnit === 'kg' || baseUnit === 'g') return ['kg', 'g'];
  if (baseUnit === 'L' || baseUnit === 'ml') return ['L', 'ml'];
  return ['unid'];
}

export function convertQuantity(qty: number, fromUnit: UnidadMedida, toUnit: UnidadMedida): number {
  if (fromUnit === toUnit) return qty;
  if (fromUnit === 'g' && toUnit === 'kg') return qty / 1000;
  if (fromUnit === 'kg' && toUnit === 'g') return qty * 1000;
  if (fromUnit === 'ml' && toUnit === 'L') return qty / 1000;
  if (fromUnit === 'L' && toUnit === 'ml') return qty * 1000;
  return qty;
}

/**
 * Consolida el consumo total de insumos de un carrito de venta,
 * convertido siempre a la unidad base de cada insumo.
 */
export function consolidateCartConsumption(
  items: VentaItem[],
  insumos: Insumo[]
): ConsumoInsumoResumen[] {
  const insumoById = new Map<string, Insumo>(insumos.map((i) => [i.id, i]));
  const acc = new Map<string, ConsumoInsumoResumen>();

  for (const item of items) {
    const qtyProducto = Number(item.cantidad) || 0;
    if (qtyProducto <= 0) continue;

    for (const ing of item.consumo_unitario || []) {
      if (!ing.insumo_id || !ing.cantidad) continue;
      const master = insumoById.get(ing.insumo_id);
      const targetUnit: UnidadMedida = master ? master.unidad : ing.unidad;
      const converted = convertQuantity(Number(ing.cantidad) * qtyProducto, ing.unidad, targetUnit);

      const prev = acc.get(ing.insumo_id);
      if (prev) {
        prev.cantidad = roundQty(prev.cantidad + converted);
      } else {
        acc.set(ing.insumo_id, {
          insumo_id: ing.insumo_id,
          insumo_nombre: master ? master.nombre : ing.insumo_nombre,
          cantidad: roundQty(converted),
          unidad: targetUnit,
        });
      }
    }
  }

  return Array.from(acc.values());
}

/**
 * Calcula el balance de stock determinístico de todos los insumos:
 * Stock Actual = Stock Inicial + Compras vinculadas - Ventas NO canceladas
 */
export function computeStockBalances(
  insumos: Insumo[],
  compras: CompraInsumo[],
  ventas: Venta[]
): StockBalance[] {
  const comprasByInsumo = new Map<string, { qty: number; totalCost: number }>();

  for (const c of compras) {
    if (c.deleted || !c.insumo_id) continue;
    const prev = comprasByInsumo.get(c.insumo_id) ?? { qty: 0, totalCost: 0 };
    const master = insumos.find((i) => i.id === c.insumo_id);
    const targetUnit = master ? master.unidad : c.unidad_stock || 'unid';
    const rawStockQty = Number(c.cantidad_stock) || Number(c.cantidad) || 0;
    const converted = convertQuantity(rawStockQty, c.unidad_stock || targetUnit, targetUnit);
    prev.qty = roundQty(prev.qty + converted);
    prev.totalCost += Number(c.total) || 0;
    comprasByInsumo.set(c.insumo_id, prev);
  }

  const consumoByInsumo = new Map<string, number>();
  for (const v of ventas) {
    if (v.deleted || v.estado === 'Cancelado') continue;
    const consumos = v.consumo_insumos || [];
    for (const cons of consumos) {
      if (!cons.insumo_id) continue;
      const master = insumos.find((i) => i.id === cons.insumo_id);
      const targetUnit = master ? master.unidad : cons.unidad;
      const converted = convertQuantity(Number(cons.cantidad) || 0, cons.unidad, targetUnit);
      consumoByInsumo.set(
        cons.insumo_id,
        roundQty((consumoByInsumo.get(cons.insumo_id) ?? 0) + converted)
      );
    }
  }

  return insumos.map((insumo) => {
    const compData = comprasByInsumo.get(insumo.id) ?? { qty: 0, totalCost: 0 };
    const consumido = consumoByInsumo.get(insumo.id) ?? 0;
    const stockInicial = Number(insumo.stock_inicial) || 0;
    const stockMinimo = Math.max(0, Number(insumo.stock_minimo) || 0);
    const stockActual = roundQty(stockInicial + compData.qty - consumido);

    const costoPromedioUnidad =
      compData.qty > 0
        ? compData.totalCost / compData.qty
        : Number(insumo.costo_referencia) || 0;

    let estado: EstadoStock = 'ok';
    if (stockActual <= 0 || (stockMinimo > 0 && stockActual <= stockMinimo)) {
      estado = 'critico';
    } else if (stockMinimo > 0 && stockActual <= stockMinimo * 1.35) {
      estado = 'justo';
    }

    const referenceMax = Math.max(
      stockInicial + compData.qty,
      stockMinimo * 2.5,
      stockActual,
      1
    );
    const porcentajeBarra = Math.max(0, Math.min(100, Math.round((stockActual / referenceMax) * 100)));

    return {
      insumo,
      stockInicial,
      comprado: compData.qty,
      consumido,
      stockActual,
      stockMinimo,
      costoPromedioUnidad,
      estado,
      porcentajeBarra,
    };
  });
}

export function estimateRecipeCost(
  receta: RecetaItem[] | undefined,
  balanceById: Map<string, StockBalance>
): number {
  if (!receta || receta.length === 0) return 0;
  let total = 0;
  for (const ing of receta) {
    const bal = balanceById.get(ing.insumo_id);
    if (!bal) continue;
    const qtyInBase = convertQuantity(Number(ing.cantidad) || 0, ing.unidad, bal.insumo.unidad);
    total += qtyInBase * bal.costoPromedioUnidad;
  }
  return Math.round(total);
}

export function formatCartSummary(items: VentaItem[]): string {
  if (items.length === 0) return '';
  return items.map((it) => `${it.cantidad}x ${it.producto_nombre}`).join(' + ');
}
