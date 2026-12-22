import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useState } from 'react';
import { BottomNav, type NavTab } from './components/BottomNav';
import { ClienteModal } from './components/ClienteModal';
import { CompraModal } from './components/CompraModal';
import { InsumoModal } from './components/InsumoModal';
import { ProductoModal } from './components/ProductoModal';
import { QuickPayModal } from './components/QuickPayModal';
import { TopBar } from './components/TopBar';
import { UpdateOverlay, type UpdateOverlayState } from './components/UpdateOverlay';
import { VentaModal } from './components/VentaModal';
import { APP_NATIVE_VERSION, APP_WEB_VERSION } from './config/appVersion';
import { saveVenta } from './db/database';
import { useAppData } from './hooks/useAppData';
import { AjustesPage } from './pages/AjustesPage';
import { ClientesCatalogoPage } from './pages/ClientesCatalogoPage';
import { ComprasPage } from './pages/ComprasPage';
import { DashboardPage } from './pages/DashboardPage';
import { VentasPage } from './pages/VentasPage';
import {
  applyOtaUpdate,
  checkForAppUpdate,
  getInstalledVersionLabel,
  type RemoteReleaseInfo,
} from './services/updateService';
import type { Cliente, CompraInsumo, Insumo, ProductoCatalogo, Venta } from './types/models';
import { getTodayISO } from './utils/format';

const TAB_TITLES: Record<NavTab, string> = {
  inicio: 'Mis Ventas e Insumos',
  ventas: 'Pedidos y Ventas',
  compras: 'Stock e Insumos',
  clientes: 'Clientes y Catálogo',
  ajustes: 'Ajustes y Google Sheets',
};

export function App() {
  const {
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
    syncNow,
    notifyLocalMutation,
    updateSettings,
  } = useAppData();

  const [activeTab, setActiveTab] = useState<NavTab>('inicio');

  // Estados de modales
  const [ventaModalOpen, setVentaModalOpen] = useState(false);
  const [editingVenta, setEditingVenta] = useState<Venta | null>(null);
  const [quickPayVenta, setQuickPayVenta] = useState<Venta | null>(null);

  const [compraModalOpen, setCompraModalOpen] = useState(false);
  const [editingCompra, setEditingCompra] = useState<CompraInsumo | null>(null);
  const [preselectedInsumoId, setPreselectedInsumoId] = useState<string | null>(null);

  const [insumoModalOpen, setInsumoModalOpen] = useState(false);
  const [editingInsumo, setEditingInsumo] = useState<Insumo | null>(null);

  const [clienteModalOpen, setClienteModalOpen] = useState(false);
  const [editingCliente, setEditingCliente] = useState<Cliente | null>(null);

  const [productoModalOpen, setProductoModalOpen] = useState(false);
  const [editingProducto, setEditingProducto] = useState<ProductoCatalogo | null>(null);

  // Estado del actualizador híbrido (OTA automático + descarga directa APK desde GitHub Releases)
  const [installedVersion, setInstalledVersion] = useState(APP_WEB_VERSION);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateOverlay, setUpdateOverlay] = useState<UpdateOverlayState>({
    phase: 'hidden',
    progress: 0,
    release: null,
    errorMessage: null,
  });

  const runOtaDownload = useCallback(async (release: RemoteReleaseInfo) => {
    setUpdateOverlay({
      phase: 'downloading-ota',
      progress: 5,
      release,
      errorMessage: null,
    });
    try {
      await applyOtaUpdate(release, (percent) => {
        setUpdateOverlay((prev) => ({ ...prev, progress: percent }));
      });
    } catch (err) {
      setUpdateOverlay({
        phase: 'error',
        progress: 0,
        release,
        errorMessage:
          err instanceof Error
            ? err.message
            : 'No se pudo descargar la actualización automática.',
      });
    }
  }, []);

  const handleCheckUpdates = useCallback(
    async (manual = false) => {
      if (checkingUpdate) return;
      setCheckingUpdate(true);
      try {
        const outcome = await checkForAppUpdate(manual ? 8000 : 4000);
        setInstalledVersion(outcome.currentVersion);

        if (outcome.status === 'ota-available') {
          await runOtaDownload(outcome.release);
          return;
        }

        if (outcome.status === 'apk-required') {
          setUpdateOverlay({
            phase: 'apk-available',
            progress: 0,
            release: outcome.release,
            errorMessage: null,
          });
          return;
        }

        if (manual) {
          showToast(
            outcome.status === 'up-to-date'
              ? 'success'
              : outcome.status === 'error'
                ? 'error'
                : 'info',
            outcome.message
          );
        }
      } finally {
        setCheckingUpdate(false);
      }
    },
    [checkingUpdate, runOtaDownload, showToast]
  );

  useEffect(() => {
    void getInstalledVersionLabel().then(setInstalledVersion);
    if (Capacitor.isNativePlatform() && navigator.onLine) {
      void handleCheckUpdates(false);
    }
    // Solo al iniciar la app
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDownloadApk = useCallback(() => {
    const url = updateOverlay.release?.apkUrl;
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  }, [updateOverlay.release]);

  const handleDismissUpdate = useCallback(() => {
    setUpdateOverlay({
      phase: 'hidden',
      progress: 0,
      release: null,
      errorMessage: null,
    });
  }, []);

  const pendingSalesCount = ventas.filter(
    (v) => v.estado === 'Pendiente' || v.estado === 'Entregado'
  ).length;
  const isConfigured = Boolean(settings.scriptUrl.trim() && settings.apiToken.trim());

  const handleQuickDeliver = async (v: Venta) => {
    await saveVenta({
      ...v,
      estado: 'Entregado',
      fecha_entrega: v.fecha_entrega || getTodayISO(),
    });
    void notifyLocalMutation(`Pedido de ${v.cliente_nombre} marcado como entregado (por cobrar).`);
  };

  const openNewVenta = () => {
    setEditingVenta(null);
    setVentaModalOpen(true);
  };

  const openEditVenta = (v: Venta) => {
    setEditingVenta(v);
    setVentaModalOpen(true);
  };

  const openNewCompra = (insumoId?: string) => {
    setEditingCompra(null);
    setPreselectedInsumoId(insumoId ?? null);
    setCompraModalOpen(true);
  };

  const openEditCompra = (c: CompraInsumo) => {
    setEditingCompra(c);
    setPreselectedInsumoId(null);
    setCompraModalOpen(true);
  };

  const openNewInsumo = () => {
    setEditingInsumo(null);
    setInsumoModalOpen(true);
  };

  const openEditInsumo = (i: Insumo) => {
    setEditingInsumo(i);
    setInsumoModalOpen(true);
  };

  const openNewCliente = () => {
    setEditingCliente(null);
    setClienteModalOpen(true);
  };

  const openEditCliente = (cl: Cliente) => {
    setEditingCliente(cl);
    setClienteModalOpen(true);
  };

  const openNewProducto = () => {
    setEditingProducto(null);
    setProductoModalOpen(true);
  };

  const openEditProducto = (p: ProductoCatalogo) => {
    setEditingProducto(p);
    setProductoModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        title={TAB_TITLES[activeTab]}
        isOnline={isOnline}
        isSyncing={isSyncing}
        isConfigured={isConfigured}
        pendingCount={pendingSyncCount}
        onSync={() => void syncNow(false)}
      />

      {toast && (
        <div className="pointer-events-none fixed inset-x-4 top-20 z-50 mx-auto max-w-md">
          <div
            className={`rounded-2xl px-4 py-3 text-xs font-semibold text-white shadow-lg ${
              toast.type === 'success'
                ? 'bg-emerald-600'
                : toast.type === 'error'
                  ? 'bg-rose-600'
                  : 'bg-slate-800'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-2xl px-4 pb-24 pt-4">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-sm text-slate-500">
            Cargando datos locales...
          </div>
        ) : (
          <>
            {activeTab === 'inicio' && (
              <DashboardPage
                ventas={ventas}
                compras={compras}
                stockBalances={stockBalances}
                currencyCode={settings.currencyCode}
                onNewVenta={openNewVenta}
                onNewCompra={openNewCompra}
                onQuickDeliver={(v) => void handleQuickDeliver(v)}
                onQuickPay={(v) => setQuickPayVenta(v)}
                onEditVenta={openEditVenta}
                onGoToStock={() => setActiveTab('compras')}
              />
            )}

            {activeTab === 'ventas' && (
              <VentasPage
                ventas={ventas}
                currencyCode={settings.currencyCode}
                onNewVenta={openNewVenta}
                onEditVenta={openEditVenta}
                onQuickDeliver={(v) => void handleQuickDeliver(v)}
                onQuickPay={(v) => setQuickPayVenta(v)}
                onChanged={(msg) => void notifyLocalMutation(msg)}
              />
            )}

            {activeTab === 'compras' && (
              <ComprasPage
                compras={compras}
                stockBalances={stockBalances}
                currencyCode={settings.currencyCode}
                onNewCompra={openNewCompra}
                onEditCompra={openEditCompra}
                onNewInsumo={openNewInsumo}
                onEditInsumo={openEditInsumo}
                onChanged={(msg) => void notifyLocalMutation(msg)}
              />
            )}

            {activeTab === 'clientes' && (
              <ClientesCatalogoPage
                clientes={clientes}
                catalogo={catalogo}
                ventas={ventas}
                stockBalanceMap={stockBalanceMap}
                currencyCode={settings.currencyCode}
                onNewCliente={openNewCliente}
                onEditCliente={openEditCliente}
                onNewProducto={openNewProducto}
                onEditProducto={openEditProducto}
                onChanged={(msg) => void notifyLocalMutation(msg)}
              />
            )}

            {activeTab === 'ajustes' && (
              <AjustesPage
                settings={settings}
                pendingSyncCount={pendingSyncCount}
                isSyncing={isSyncing}
                ventas={ventas}
                compras={compras}
                appVersion={installedVersion}
                nativeBuild={APP_NATIVE_VERSION}
                checkingUpdate={checkingUpdate}
                onCheckUpdates={() => void handleCheckUpdates(true)}
                onSaveSettings={updateSettings}
                onSyncNow={() => void syncNow(false)}
                onDataSeeded={(msg) => void notifyLocalMutation(msg)}
                onToast={showToast}
              />
            )}
          </>
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onChange={setActiveTab}
        pendingSalesCount={pendingSalesCount}
        lowStockCount={lowStockCount}
      />

      {/* Modales CRUD */}
      <VentaModal
        open={ventaModalOpen}
        editing={editingVenta}
        clientes={clientes}
        catalogo={catalogo}
        insumos={insumos}
        stockBalanceMap={stockBalanceMap}
        currencyCode={settings.currencyCode}
        onClose={() => setVentaModalOpen(false)}
        onSaved={(msg) => void notifyLocalMutation(msg)}
      />

      <QuickPayModal
        venta={quickPayVenta}
        currencyCode={settings.currencyCode}
        onClose={() => setQuickPayVenta(null)}
        onPaid={(msg) => void notifyLocalMutation(msg)}
      />

      <CompraModal
        open={compraModalOpen}
        editing={editingCompra}
        preselectedInsumoId={preselectedInsumoId}
        insumos={insumos}
        currencyCode={settings.currencyCode}
        onClose={() => setCompraModalOpen(false)}
        onSaved={(msg) => void notifyLocalMutation(msg)}
      />

      <InsumoModal
        open={insumoModalOpen}
        editing={editingInsumo}
        onClose={() => setInsumoModalOpen(false)}
        onSaved={(msg) => void notifyLocalMutation(msg)}
      />

      <ClienteModal
        open={clienteModalOpen}
        editing={editingCliente}
        onClose={() => setClienteModalOpen(false)}
        onSaved={(msg) => void notifyLocalMutation(msg)}
      />

      <ProductoModal
        open={productoModalOpen}
        editing={editingProducto}
        insumos={insumos}
        stockBalanceMap={stockBalanceMap}
        currencyCode={settings.currencyCode}
        onClose={() => setProductoModalOpen(false)}
        onSaved={(msg) => void notifyLocalMutation(msg)}
      />

      <UpdateOverlay
        state={updateOverlay}
        currentVersion={installedVersion}
        onRetryOta={() => {
          if (updateOverlay.release) {
            void runOtaDownload(updateOverlay.release);
          } else {
            void handleCheckUpdates(true);
          }
        }}
        onDownloadApk={handleDownloadApk}
        onDismiss={handleDismissUpdate}
      />
    </div>
  );
}

export default App;
