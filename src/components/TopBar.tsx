import { Cloud, CloudOff, RefreshCw } from 'lucide-react';

interface TopBarProps {
  title: string;
  isOnline: boolean;
  isSyncing: boolean;
  isConfigured: boolean;
  pendingCount: number;
  onSync: () => void;
}

export function TopBar({
  title,
  isOnline,
  isSyncing,
  isConfigured,
  pendingCount,
  onSync,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-slate-900 text-white shadow-sm pt-safe">
      <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold tracking-tight">{title}</h1>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1">
              {isOnline ? (
                <Cloud className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <CloudOff className="h-3.5 w-3.5 text-amber-400" />
              )}
              {isOnline ? 'En línea' : 'Modo offline'}
            </span>
            {pendingCount > 0 && (
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                {pendingCount} sin subir
              </span>
            )}
            {!isConfigured && (
              <span className="rounded-full bg-slate-700 px-2 py-0.5 text-[11px] text-slate-300">
                Sin Sheet
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onSync}
          disabled={isSyncing}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm active:scale-95 disabled:opacity-60"
          title="Sincronizar con Google Sheets"
        >
          <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{isSyncing ? 'Sync...' : 'Sync'}</span>
        </button>
      </div>
    </header>
  );
}
