import { useState } from 'react';
import { BottomNav, type NavTab } from './components/BottomNav';
import { ClienteModal } from './components/ClienteModal';
import { CompraModal } from './components/CompraModal';
import { InsumoModal } from './components/InsumoModal';
import { ProductoModal } from './components/ProductoModal';
import { QuickPayModal } from './components/QuickPayModal';
import { TopBar } from './components/TopBar';
import { VentaModal } from './components/VentaModal';
import { useAppData } from './hooks/useAppData';
import { AjustesPage } from './pages/AjustesPage';
import { ClientesCatalogoPage } from './pages/ClientesCatalogoPage';
import { ComprasPage } from './pages/ComprasPage';
import { DashboardPage } from './pages/DashboardPage';
import { VentasPage } from './pages/VentasPage';
import type { Cliente, CompraInsumo, Insumo, ProductoCatalogo, Venta } from './types/models';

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

  const pendingSalesCount = ventas.filter((v) => v.estado === 'Pendiente').length;
  const isConfigured = Boolean(settings.scriptUrl.trim() && settings.apiToken.trim());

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
    </div>
  );
}

export default App;
