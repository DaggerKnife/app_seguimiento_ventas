import { db, loadSettings, saveSettings } from '../db/database';
import type {
  Cliente,
  CompraInsumo,
  EntityType,
  ProductoCatalogo,
  SyncPayload,
  SyncResponse,
  Venta,
} from '../types/models';

export interface SyncResult {
  ok: boolean;
  message: string;
  pushed?: number;
  pulled?: number;
}

async function postToAppsScript(
  scriptUrl: string,
  payload: Record<string, unknown>
): Promise<SyncResponse> {
  const cleanUrl = scriptUrl.trim();
  if (!cleanUrl) {
    return { ok: false, error: 'Configura primero la URL del Web App de Google Apps Script.' };
  }

  // Usamos text/plain para evitar preflight CORS (OPTIONS), que Apps Script Web Apps no soporta.
  const response = await fetch(cleanUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`Error HTTP ${response.status} al conectar con Google Sheets.`);
  }

  const text = await response.text();
  try {
    return JSON.parse(text) as SyncResponse;
  } catch {
    throw new Error(
      'La URL respondió HTML en lugar de JSON. Verifica que el Web App esté desplegado con acceso "Cualquier usuario".'
    );
  }
}

export async function testConnection(scriptUrl: string, apiToken: string): Promise<SyncResult> {
  if (!navigator.onLine) {
    return { ok: false, message: 'Sin conexión a internet en este dispositivo.' };
  }
  try {
    const res = await postToAppsScript(scriptUrl, {
      action: 'ping',
      token: apiToken.trim(),
    });
    if (!res.ok) {
      return { ok: false, message: res.error || 'Token inválido o error de servidor.' };
    }
    return {
      ok: true,
      message: `Conexión exitosa con "${res.sheetName || 'Google Sheet'}".`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Error inesperado al probar la conexión.',
    };
  }
}

export async function triggerSheetInit(scriptUrl: string, apiToken: string): Promise<SyncResult> {
  if (!navigator.onLine) {
    return { ok: false, message: 'Sin conexión a internet.' };
  }
  try {
    const res = await postToAppsScript(scriptUrl, {
      action: 'init',
      token: apiToken.trim(),
    });
    if (!res.ok) {
      return { ok: false, message: res.error || 'No se pudieron inicializar las pestañas.' };
    }
    return {
      ok: true,
      message: 'Pestañas Ventas, Compras_Insumos, Clientes, Catalogo y Resumen verificadas.',
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Error al inicializar el Google Sheet.',
    };
  }
}

function normalizeRemoteVenta(raw: Partial<Venta>): Venta | null {
  if (!raw.id) return null;
  const cantidad = Number(raw.cantidad) || 1;
  const precio = Number(raw.precio_unitario) || 0;
  const total = Number(raw.total) || cantidad * precio;
  const estado =
    raw.estado === 'Pagado' || raw.estado === 'Cancelado' || raw.estado === 'Pendiente'
      ? raw.estado
      : 'Pendiente';
  const medio_pago =
    raw.medio_pago === 'Efectivo' || raw.medio_pago === 'Transferencia' || raw.medio_pago === 'N/A'
      ? raw.medio_pago
      : 'N/A';

  return {
    id: String(raw.id),
    fecha_encargo: String(raw.fecha_encargo || '').slice(0, 10),
    cliente_id: String(raw.cliente_id || ''),
    cliente_nombre: String(raw.cliente_nombre || ''),
    producto: String(raw.producto || ''),
    cantidad,
    precio_unitario: precio,
    total,
    estado,
    medio_pago,
    fecha_pago: String(raw.fecha_pago || '').slice(0, 10),
    notas: String(raw.notas || ''),
    updated_at: String(raw.updated_at || new Date().toISOString()),
    deleted: Boolean(raw.deleted === true || String(raw.deleted).toUpperCase() === 'TRUE'),
  };
}

function normalizeRemoteCompra(raw: Partial<CompraInsumo>): CompraInsumo | null {
  if (!raw.id) return null;
  const cantidad = Number(raw.cantidad) || 1;
  const costo = Number(raw.costo_unitario) || 0;
  const total = Number(raw.total) || cantidad * costo;
  const medio_pago =
    raw.medio_pago === 'Efectivo' ||
    raw.medio_pago === 'Transferencia' ||
    raw.medio_pago === 'Tarjeta' ||
    raw.medio_pago === 'Otro'
      ? raw.medio_pago
      : 'Transferencia';

  return {
    id: String(raw.id),
    fecha_compra: String(raw.fecha_compra || '').slice(0, 10),
    insumo: String(raw.insumo || ''),
    categoria: String(raw.categoria || 'Otros'),
    cantidad,
    costo_unitario: costo,
    total,
    proveedor: String(raw.proveedor || ''),
    medio_pago,
    notas: String(raw.notas || ''),
    updated_at: String(raw.updated_at || new Date().toISOString()),
    deleted: Boolean(raw.deleted === true || String(raw.deleted).toUpperCase() === 'TRUE'),
  };
}

function normalizeRemoteCliente(raw: Partial<Cliente>): Cliente | null {
  if (!raw.id) return null;
  return {
    id: String(raw.id),
    nombre: String(raw.nombre || ''),
    telefono: String(raw.telefono || ''),
    contacto_extra: String(raw.contacto_extra || ''),
    notas: String(raw.notas || ''),
    activo: raw.activo === undefined ? true : Boolean(raw.activo === true || String(raw.activo).toUpperCase() === 'TRUE'),
    updated_at: String(raw.updated_at || new Date().toISOString()),
    deleted: Boolean(raw.deleted === true || String(raw.deleted).toUpperCase() === 'TRUE'),
  };
}

function normalizeRemoteProducto(raw: Partial<ProductoCatalogo>): ProductoCatalogo | null {
  if (!raw.id) return null;
  return {
    id: String(raw.id),
    nombre: String(raw.nombre || ''),
    precio_sugerido: Number(raw.precio_sugerido) || 0,
    categoria: String(raw.categoria || 'General'),
    activo: raw.activo === undefined ? true : Boolean(raw.activo === true || String(raw.activo).toUpperCase() === 'TRUE'),
    updated_at: String(raw.updated_at || new Date().toISOString()),
    deleted: Boolean(raw.deleted === true || String(raw.deleted).toUpperCase() === 'TRUE'),
  };
}

let inFlightSync: Promise<SyncResult> | null = null;

export async function syncWithGoogleSheets(): Promise<SyncResult> {
  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = runSyncInternal().finally(() => {
    inFlightSync = null;
  });

  return inFlightSync;
}

async function runSyncInternal(): Promise<SyncResult> {
  const settings = loadSettings();
  if (!settings.scriptUrl.trim() || !settings.apiToken.trim()) {
    return {
      ok: false,
      message: 'Configura la URL y el Token en Ajustes para sincronizar con Google Sheets.',
    };
  }

  if (!navigator.onLine) {
    return {
      ok: false,
      message: 'Modo offline: tus cambios están guardados en el celular y se subirán al volver internet.',
    };
  }

  try {
    // 1. Snapshot de la cola local pendiente
    const queueSnapshot = await db.syncQueue.toArray();
    const pushPayload: SyncPayload = {
      ventas: [],
      compras: [],
      clientes: [],
      catalogo: [],
    };

    for (const item of queueSnapshot) {
      if (item.entity === 'ventas') {
        const row = await db.ventas.get(item.entityId);
        if (row) pushPayload.ventas.push(row);
      } else if (item.entity === 'compras') {
        const row = await db.compras.get(item.entityId);
        if (row) pushPayload.compras.push(row);
      } else if (item.entity === 'clientes') {
        const row = await db.clientes.get(item.entityId);
        if (row) pushPayload.clientes.push(row);
      } else if (item.entity === 'catalogo') {
        const row = await db.catalogo.get(item.entityId);
        if (row) pushPayload.catalogo.push(row);
      }
    }

    const totalToPush =
      pushPayload.ventas.length +
      pushPayload.compras.length +
      pushPayload.clientes.length +
      pushPayload.catalogo.length;

    // 2. Round-trip único: Push + Pull atómico
    const res = await postToAppsScript(settings.scriptUrl, {
      action: 'sync',
      token: settings.apiToken.trim(),
      push: pushPayload,
    });

    if (!res.ok || !res.data) {
      return { ok: false, message: res.error || 'Error de sincronización en Google Sheets.' };
    }

    // 3. Limpiar solo items que no cambiaron localmente mientras la petición viajaba
    const pushedMap = new Map<string, string>(queueSnapshot.map((q) => [q.key, q.updatedAt]));
    const stillPendingKeys = new Set<string>();

    await db.transaction(
      'rw',
      [db.ventas, db.compras, db.clientes, db.catalogo, db.syncQueue],
      async () => {
        const currentQueue = await db.syncQueue.toArray();
        for (const q of currentQueue) {
          const snapshotTime = pushedMap.get(q.key);
          if (snapshotTime && q.updatedAt <= snapshotTime) {
            await db.syncQueue.delete(q.key);
          } else {
            stillPendingKeys.add(q.key);
          }
        }

        // 4. Fusionar registros remotos con Last-Write-Wins (respetando ediciones aún pendientes)
        const mergeEntity = async <T extends { id: string; updated_at: string }>(
          entity: EntityType,
          remoteItems: T[],
          table: { get: (id: string) => Promise<T | undefined>; put: (item: T) => Promise<string> }
        ) => {
          for (const remote of remoteItems) {
            if (stillPendingKeys.has(`${entity}:${remote.id}`)) continue;
            const local = await table.get(remote.id);
            if (!local || remote.updated_at >= local.updated_at) {
              await table.put(remote);
            }
          }
        };

        const remoteVentas = (res.data?.ventas || [])
          .map(normalizeRemoteVenta)
          .filter((x): x is Venta => x !== null);
        const remoteCompras = (res.data?.compras || [])
          .map(normalizeRemoteCompra)
          .filter((x): x is CompraInsumo => x !== null);
        const remoteClientes = (res.data?.clientes || [])
          .map(normalizeRemoteCliente)
          .filter((x): x is Cliente => x !== null);
        const remoteCatalogo = (res.data?.catalogo || [])
          .map(normalizeRemoteProducto)
          .filter((x): x is ProductoCatalogo => x !== null);

        await mergeEntity('ventas', remoteVentas, db.ventas);
        await mergeEntity('compras', remoteCompras, db.compras);
        await mergeEntity('clientes', remoteClientes, db.clientes);
        await mergeEntity('catalogo', remoteCatalogo, db.catalogo);
      }
    );

    const nowIso = res.serverTime || new Date().toISOString();
    saveSettings({ lastSyncAt: nowIso });

    const pulledCount =
      (res.data.ventas?.length || 0) +
      (res.data.compras?.length || 0) +
      (res.data.clientes?.length || 0) +
      (res.data.catalogo?.length || 0);

    return {
      ok: true,
      pushed: totalToPush,
      pulled: pulledCount,
      message:
        totalToPush > 0
          ? `Sincronizado (${totalToPush} subidos, ${pulledCount} registros actualizados).`
          : `Sincronizado con Google Sheets (${pulledCount} registros al día).`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Error de red al sincronizar.',
    };
  }
}
