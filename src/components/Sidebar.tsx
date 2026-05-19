import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Wallet, 
  ArrowRightLeft, 
  FileText, 
  Truck, 
  TrendingUp, 
  Settings,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  PlusCircle,
  Download,
  IndianRupee,
  ShoppingCart,
  Wrench,
  Package,
  Building2,
  Calendar
} from 'lucide-react';
import { cn } from '../lib/utils';

export type Module = 'dashboard' | 'items' | 'parties' | 'sales' | 'purchases' | 'quotations' | 'services' | 'expenses' | 'payments' | 'bank' | 'payroll' | 'reports' | 'ledger' | 'settings';

interface SidebarProps {
  activeModule: Module;
  setActiveModule: (m: Module) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeModule, setActiveModule }) => {
  const [isOpen, setIsOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'items', label: 'Items Master', icon: Package },
    { id: 'parties', label: 'Parties & Ledgers', icon: Users },
    { id: 'sales', label: 'Material Sales', icon: Truck },
    { id: 'purchases', label: 'Purchases (Stock)', icon: ShoppingCart },
    { id: 'quotations', label: 'Quotation', icon: FileText },
    { id: 'services', label: 'Machine Services', icon: Wrench },
    { id: 'expenses', label: 'Other Expenses', icon: TrendingUp },
    { id: 'payments', label: 'Payment Entries', icon: IndianRupee },
    { id: 'bank', label: 'Bank & Cash', icon: Wallet },
    { id: 'payroll', label: 'Payroll Management', icon: Users },
    { id: 'reports', label: 'Advanced Reports', icon: FileText },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];


  const handleNav = (id: string) => {
    setActiveModule(id as Module);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile Toggle */}
      <button 
        onClick={() => setMobileOpen(!mobileOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-slate-900 text-white rounded-md shadow-lg"
      >
        {mobileOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* Sidebar Container */}
      <aside className={cn(
        "fixed lg:static inset-y-0 left-0 z-40 bg-slate-900 text-slate-300 transition-all duration-300 ease-in-out border-r border-slate-800",
        isOpen ? "w-64" : "w-20",
        mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}>
        <div className="flex flex-col h-full">
          {/* Logo Area */}
          <div className="h-16 flex items-center px-6 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-indigo-600 rounded flex items-center justify-center text-white font-bold">
                CL
              </div>
              {isOpen && <span className="font-bold text-lg text-white">CrushLedger</span>}
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 py-6 px-3 space-y-1">
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors group relative",
                  activeModule === item.id 
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-900/20" 
                    : "hover:bg-slate-800 hover:text-white"
                )}
              >
                <item.icon size={20} className={cn(
                  activeModule === item.id ? "text-white" : "text-slate-400 group-hover:text-white"
                )} />
                {isOpen && <span className="font-medium truncate">{item.label}</span>}
                
                {/* Tooltip for collapsed mode */}
                {!isOpen && (
                  <div className="absolute left-16 bg-slate-800 text-white px-2 py-1 rounded text-xs invisible group-hover:visible whitespace-nowrap z-50 shadow-xl">
                    {item.label}
                  </div>
                )}
              </button>
            ))}
          </nav>

          {/* Desktop Toggle Button */}
          <button 
            onClick={() => setIsOpen(!isOpen)}
            className="hidden lg:flex items-center justify-center h-12 border-t border-slate-800 hover:bg-slate-800 transition-colors"
          >
            {isOpen ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}
          </button>
        </div>
      </aside>

      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
    </>
  );
};
