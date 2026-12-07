import { useCallback, useEffect, useMemo, useState } from 'react';
import { db, loadSettings, saveSettings } from '../db/database';
import { syncWithGoogleSheets } from '../services/syncService';
import type {
  AppSettings,
  Cliente,
  CompraInsumo,
  Insumo,
  ProductoCatalogo,
  Venta,
} from '../types/models';
import { computeStockBalances, type StockBalance } from '../utils/inventory';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

export function useAppData() {
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [compras, setCompras] = useState<CompraInsumo[]>([]);
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [catalogo, setCatalogo] = useState<ProductoCatalogo[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = Date.now();
    setToast({ id, type, text });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 3500);
  }, []);

  const refreshData = useCallback(async () => {
    const [vList, cList, iList, clList, catList, qCount] = await Promise.all([
      db.ventas.filter((v) => !v.deleted).toArray(),
      db.compras.filter((c) => !c.deleted).toArray(),
      db.insumos.filter((i) => !i.deleted).toArray(),
      db.clientes.filter((cl) => !cl.deleted).toArray(),
      db.catalogo.filter((p) => !p.deleted).toArray(),
      db.syncQueue.count(),
    ]);

    vList.sort(
      (a, b) =>
        b.fecha_encargo.localeCompare(a.fecha_encargo) || b.updated_at.localeCompare(a.updated_at)
    );
    cList.sort(
      (a, b) =>
        b.fecha_compra.localeCompare(a.fecha_compra) || b.updated_at.localeCompare(a.updated_at)
    );
    iList.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    clList.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    catList.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

    setVentas(vList);
    setCompras(cList);
    setInsumos(iList);
    setClientes(clList);
    setCatalogo(catList);
    setPendingSyncCount(qCount);
    setSettings(loadSettings());
    setLoading(false);
  }, []);

  const stockBalances = useMemo(
    () => computeStockBalances(insumos, compras, ventas),
    [insumos, compras, ventas]
  );

  const stockBalanceMap = useMemo(
    () => new Map<string, StockBalance>(stockBalances.map((b) => [b.insumo.id, b])),
    [stockBalances]
  );

  const lowStockCount = useMemo(
    () => stockBalances.filter((b) => b.estado === 'critico' || b.estado === 'justo').length,
    [stockBalances]
  );

  const syncNow = useCallback(
    async (silent = false) => {
      const currentSettings = loadSettings();
      if (!currentSettings.scriptUrl.trim() || !currentSettings.apiToken.trim()) {
        if (!silent) {
          showToast('info', 'Configura tu Google Sheet en Ajustes para sincronizar.');
        }
        return;
      }

      setIsSyncing(true);
      try {
        const res = await syncWithGoogleSheets();
        await refreshData();
        if (!silent) {
          showToast(res.ok ? 'success' : 'error', res.message);
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [refreshData, showToast]
  );

  const notifyLocalMutation = useCallback(
    async (toastText?: string) => {
      await refreshData();
      if (toastText) {
        showToast('success', toastText);
      }
      const curr = loadSettings();
      if (curr.autoSync && navigator.onLine && curr.scriptUrl.trim() && curr.apiToken.trim()) {
        void syncNow(true);
      }
    },
    [refreshData, showToast, syncNow]
  );

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    const next = saveSettings(partial);
    setSettings(next);
    return next;
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      const curr = loadSettings();
      if (curr.autoSync && curr.scriptUrl.trim() && curr.apiToken.trim()) {
        void syncNow(true);
      }
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncNow]);

  return {
    ventas,
    compras,
    insumos,
    clientes,
    catalogo,
    stockBalances,
    stockBalanceMap,
    lowStockCount,
    pendingSyncCount,
    settings,
    isOnline,
    isSyncing,
    loading,
    toast,
    showToast,
    refreshData,
    syncNow,
    notifyLocalMutation,
    updateSettings,
  };
}
