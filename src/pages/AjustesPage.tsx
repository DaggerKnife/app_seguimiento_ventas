import { Capacitor } from '@capacitor/core';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Fingerprint,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { exportAllDataSnapshot, seedPercarbonatoStarterKit } from '../db/database';
import { testConnection, triggerSheetInit } from '../services/syncService';
import {
  type AppSettings,
  CURRENCY_OPTIONS,
  type CompraInsumo,
  type Venta,
} from '../types/models';
import { downloadTextFile, formatRelativeTime, getTodayISO, toCsv } from '../utils/format';

interface AjustesPageProps {
  settings: AppSettings;
  pendingSyncCount: number;
  isSyncing: boolean;
  ventas: Venta[];
  compras: CompraInsumo[];
  appVersion: string;
  nativeBuild: number;
  checkingUpdate: boolean;
  onCheckUpdates: () => void;
  onSaveSettings: (partial: Partial<AppSettings>) => AppSettings;
  onSyncNow: () => void;
  onDataSeeded: (message: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function AjustesPage({
  settings,
  pendingSyncCount,
  isSyncing,
  ventas,
  compras,
  appVersion,
  nativeBuild,
  checkingUpdate,
  onCheckUpdates,
  onSaveSettings,
  onSyncNow,
  onDataSeeded,
  onToast,
}: AjustesPageProps) {
  const [scriptUrl, setScriptUrl] = useState(settings.scriptUrl);
  const [apiToken, setApiToken] = useState(settings.apiToken);
  const [autoSync, setAutoSync] = useState(settings.autoSync);
  const [currencyCode, setCurrencyCode] = useState(settings.currencyCode);
  const [showToken, setShowToken] = useState(false);
  const [testing, setTesting] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const curr = CURRENCY_OPTIONS.find((c) => c.code === currencyCode) ?? CURRENCY_OPTIONS[0];
    onSaveSettings({
      scriptUrl: scriptUrl.trim(),
      apiToken: apiToken.trim(),
      autoSync,
      currencyCode: curr.code,
      currencySymbol: curr.symbol,
    });
    onToast('success', 'Configuración guardada en este dispositivo.');
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await testConnection(scriptUrl, apiToken);
      onToast(res.ok ? 'success' : 'error', res.message);
    } finally {
      setTesting(false);
    }
  };

  const handleInitSheets = async () => {
    setInitializing(true);
    try {
      const res = await triggerSheetInit(scriptUrl, apiToken);
      onToast(res.ok ? 'success' : 'error', res.message);
    } finally {
      setInitializing(false);
    }
  };

  const handleLoadKit = async () => {
    if (
      !window.confirm(
        '¿Agregar el kit editable de ejemplo (Percarbonato 25 kg, Bolsas 1 kg / 500 g, Etiquetas y 3 productos en Catálogo)?'
      )
    ) {
      return;
    }
    setSeeding(true);
    try {
      await seedPercarbonatoStarterKit();
      onDataSeeded('Kit de ejemplo Percarbonato cargado. Revisa Stock y Catálogo.');
    } finally {
      setSeeding(false);
    }
  };

  const handleExportVentasCsv = () => {
    const csv = toCsv(ventas, [
      { key: 'fecha_encargo', label: 'Fecha Encargo' },
      { key: 'cliente_nombre', label: 'Cliente' },
      { key: 'producto', label: 'Producto' },
      { key: 'cantidad', label: 'Cantidad' },
      { key: 'precio_unitario', label: 'Precio Unitario' },
      { key: 'total', label: 'Total' },
      { key: 'estado', label: 'Estado' },
      { key: 'medio_pago', label: 'Medio de Pago' },
      { key: 'fecha_entrega', label: 'Fecha Entrega' },
      { key: 'fecha_pago', label: 'Fecha Pago' },
      { key: 'notas', label: 'Notas' },
    ]);
    downloadTextFile(`ventas_${getTodayISO()}.csv`, csv, 'text/csv;charset=utf-8;');
    onToast('success', 'CSV de ventas descargado.');
  };

  const handleExportComprasCsv = () => {
    const csv = toCsv(compras, [
      { key: 'fecha_compra', label: 'Fecha Compra' },
      { key: 'insumo', label: 'Insumo' },
      { key: 'categoria', label: 'Categoría' },
      { key: 'cantidad', label: 'Empaques' },
      { key: 'contenido_por_empaque', label: 'Contenido c/u' },
      { key: 'unidad_stock', label: 'Unidad' },
      { key: 'cantidad_stock', label: 'Total Stock' },
      { key: 'costo_unitario', label: 'Costo Empaque' },
      { key: 'total', label: 'Total' },
      { key: 'proveedor', label: 'Proveedor' },
      { key: 'medio_pago', label: 'Medio de Pago' },
      { key: 'notas', label: 'Notas' },
    ]);
    downloadTextFile(`compras_insumos_${getTodayISO()}.csv`, csv, 'text/csv;charset=utf-8;');
    onToast('success', 'CSV de compras descargado.');
  };

  const handleExportJson = async () => {
    const snapshot = await exportAllDataSnapshot();
    downloadTextFile(
      `respaldo_seguimiento_ventas_${getTodayISO()}.json`,
      JSON.stringify(snapshot, null, 2),
      'application/json'
    );
    onToast('success', 'Respaldo completo JSON descargado.');
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Sincronización Google Sheets */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">Sincronización Google Sheets</h2>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
            {pendingSyncCount} pend.
          </span>
        </div>

        <p className="mt-1 text-xs text-slate-500">
          Última sincronización: <strong>{formatRelativeTime(settings.lastSyncAt)}</strong>
        </p>

        <form onSubmit={handleSave} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              URL del Web App (Apps Script)
            </label>
            <input
              type="url"
              placeholder="https://script.google.com/macros/s/.../exec"
              value={scriptUrl}
              onChange={(e) => setScriptUrl(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Token Secreto (API_TOKEN)
            </label>
            <div className="relative">
              <input
                type={showToken ? 'text' : 'password'}
                placeholder="Pega el token configurado en tu Google Sheet"
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-3 pr-10 text-xs focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
            <div>
              <p className="text-xs font-semibold text-slate-800">Auto-sincronizar</p>
              <p className="text-[11px] text-slate-500">
                Sube cambios automáticamente al guardar o recuperar internet
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoSync}
              onChange={(e) => setAutoSync(e.target.checked)}
              className="h-4 w-4 accent-indigo-600"
            />
          </label>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Moneda</label>
            <select
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium focus:border-indigo-500 focus:outline-none"
            >
              {CURRENCY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white shadow-xs active:scale-[0.99]"
          >
            Guardar Configuración
          </button>
        </form>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={testing}
            onClick={handleTest}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            {testing ? 'Probando...' : 'Probar conexión'}
          </button>

          <button
            type="button"
            disabled={initializing}
            onClick={handleInitSheets}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 disabled:opacity-50"
          >
            <Wrench className="h-4 w-4 text-emerald-600" />
            {initializing ? 'Creando...' : 'Crear pestañas'}
          </button>
        </div>

        <button
          type="button"
          disabled={isSyncing}
          onClick={onSyncNow}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-xs font-bold text-white shadow-xs disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
          {isSyncing ? 'Sincronizando...' : 'Sincronizar ahora (Subir y Bajar)'}
        </button>
      </section>

      {/* Kit inicial de ejemplo */}
      <section className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4">
        <div className="flex items-center gap-2 text-teal-900">
          <Sparkles className="h-4 w-4" />
          <h2 className="text-sm font-bold">Inicio rápido: Kit Percarbonato</h2>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Precarga insumos editables (Percarbonato 25 kg, Bolsas 1 kg, Bolsas 500 g, Etiquetas) y
          formatos de venta con sus recetas listas para probar el carrito y descuento de stock.
        </p>
        <button
          type="button"
          disabled={seeding}
          onClick={handleLoadKit}
          className="mt-3 w-full rounded-xl bg-teal-700 py-2.5 text-xs font-bold text-white shadow-xs disabled:opacity-50"
        >
          {seeding ? 'Cargando...' : 'Cargar Kit de Ejemplo (Editable)'}
        </button>
      </section>

      {/* Exportación local */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <Download className="h-5 w-5 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Respaldos Locales</h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Descarga tus datos directo al celular en cualquier momento, incluso sin conexión.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={handleExportVentasCsv}
            className="rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Ventas (CSV)
          </button>
          <button
            type="button"
            onClick={handleExportComprasCsv}
            className="rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Insumos (CSV)
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Respaldo (JSON)
          </button>
        </div>
      </section>

      {/* Seguridad de acceso del dispositivo (solo en app móvil nativa) */}
      {Capacitor.isNativePlatform() && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <label className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                <Fingerprint className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">Bloqueo al abrir</p>
                <p className="text-[11px] text-slate-500">
                  Pedir huella, rostro, PIN o patrón del teléfono para abrir la app
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.biometricLock}
              onChange={(e) => {
                onSaveSettings({ biometricLock: e.target.checked });
                onToast(
                  'info',
                  e.target.checked
                    ? 'Bloqueo con seguridad del dispositivo activado.'
                    : 'Bloqueo al abrir desactivado.'
                );
              }}
              className="h-5 w-5 shrink-0 accent-indigo-600"
            />
          </label>
        </section>
      )}

      {/* Versión y Actualizaciones */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Versión de Mis Ventas</h2>
            <p className="text-xs text-slate-500">
              v{appVersion} · Build nativo {nativeBuild} · Auto-actualización activa
            </p>
          </div>
          <button
            type="button"
            onClick={onCheckUpdates}
            disabled={checkingUpdate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 active:scale-95 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-indigo-600 ${checkingUpdate ? 'animate-spin' : ''}`} />
            {checkingUpdate ? 'Buscando...' : 'Buscar'}
          </button>
        </div>
      </section>

      {/* Guía rápida embebida */}
      <section className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
        <div className="flex items-center gap-2 text-indigo-900">
          <CheckCircle2 className="h-4 w-4" />
          <h3 className="text-xs font-bold uppercase tracking-wide">Pasos para conectar tu Sheet</h3>
        </div>
        <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs text-indigo-950/80">
          <li>Crea un Google Sheet nuevo y abre <strong>Extensiones → Apps Script</strong>.</li>
          <li>Pega el archivo <code>apps-script/Code.gs</code> y guarda.</li>
          <li>Recarga el Sheet y usa el menú <strong>App Seguimiento Ventas</strong> para inicializar pestañas (incluye <code>Resumen</code> y <code>Stock_Resumen</code>) y crear tu Token.</li>
          <li>Despliega como <strong>Aplicación web</strong> (Ejecutar como: Yo · Acceso: Cualquier usuario) y pega la URL aquí arriba.</li>
          <li>Comparte el Google Sheet en modo <strong>Lector</strong> con quienes necesiten ver las ventas y el balance de stock.</li>
        </ol>
      </section>
    </div>
  );
}
