import { LayoutDashboard, Package, Settings, ShoppingBag, Users } from 'lucide-react';

export type NavTab = 'inicio' | 'ventas' | 'compras' | 'clientes' | 'ajustes';

interface BottomNavProps {
  activeTab: NavTab;
  onChange: (tab: NavTab) => void;
  pendingSalesCount: number;
  lowStockCount: number;
}

const ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'inicio', label: 'Inicio', icon: LayoutDashboard },
  { id: 'ventas', label: 'Ventas', icon: ShoppingBag },
  { id: 'compras', label: 'Stock', icon: Package },
  { id: 'clientes', label: 'Clientes', icon: Users },
  { id: 'ajustes', label: 'Ajustes', icon: Settings },
];

export function BottomNav({
  activeTab,
  onChange,
  pendingSalesCount,
  lowStockCount,
}: BottomNavProps) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur pb-safe">
      <div className="mx-auto grid max-w-2xl grid-cols-5">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-medium transition-colors ${
                isActive ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <div className="relative">
                <Icon className={`h-5 w-5 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                {item.id === 'ventas' && pendingSalesCount > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                    {pendingSalesCount > 99 ? '99+' : pendingSalesCount}
                  </span>
                )}
                {item.id === 'compras' && lowStockCount > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {lowStockCount > 99 ? '99+' : lowStockCount}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
              {isActive && (
                <span className="absolute top-0 h-0.5 w-10 rounded-full bg-indigo-600" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
