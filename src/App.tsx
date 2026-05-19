import React, { useState, useEffect } from 'react';
import { Sidebar, type Module } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { Items } from './components/Items';
import { Parties } from './components/Parties';
import { Sales } from './components/Sales';
import { Purchases } from './components/Purchases';
import { Quotations } from './components/Quotations';
import { Services } from './components/Services';
import { Expenses } from './components/Expenses';
import { Payments } from './components/Payments';
import { Bank } from './components/Bank';
import { Payroll } from './components/Payroll';
import { Reports } from './components/Reports';
import { Ledger } from './components/Ledger';
import { Settings } from './components/Settings';
import { seedInitialData } from './db';
import { Bell, Search, User } from 'lucide-react';

// SR ACCOUNTS - Main Application Entry Point
export default function App() {
  const [activeModule, setActiveModule] = useState<Module>('dashboard');
  const [selectedPartyId, setSelectedPartyId] = useState<number | undefined>();

  useEffect(() => {
    const init = async () => {
      try {
        await seedInitialData();
      } catch (err) {
        console.error("Failed to seed data:", err);
      }
    };
    init();
  }, []);

  const handleViewLedger = (partyId: number) => {
    setSelectedPartyId(partyId);
    setActiveModule('ledger');
  };

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <Dashboard />;
      case 'items':
        return <Items />;
      case 'parties':
        return <Parties onViewLedger={handleViewLedger} />;
      case 'sales':
        return <Sales />;
      case 'purchases':
        return <Purchases />;
      case 'quotations':
        return <Quotations />;
      case 'services':
        return <Services />;
      case 'expenses':
        return <Expenses />;
      case 'payments':
        return <Payments />;
      case 'bank':
        return <Bank />;
      case 'payroll':
        return <Payroll />;
      case 'reports':
        return <Reports />;
      case 'ledger':
        return <Ledger partyId={selectedPartyId} onBack={() => setActiveModule('parties')} />;
      case 'settings':
        return <Settings />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans">
      <Sidebar activeModule={activeModule} setActiveModule={setActiveModule} />
      
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 lg:px-8 shrink-0 sticky top-0 z-20">
          <div className="flex items-center flex-1 max-w-md">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                type="text" 
                placeholder="Search anything..." 
                className="w-full pl-10 pr-4 py-2 bg-slate-100 border-none rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:bg-white outline-none transition-all"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-full transition-colors relative">
              <Bell size={20} />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full border-2 border-white" />
            </button>
            <div className="h-8 w-px bg-slate-200 mx-1" />
            <div className="flex items-center gap-3 pl-2">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-semibold text-slate-900 leading-none">Admin User</p>
                <p className="text-xs text-slate-500 mt-1">Crusher Plant Manager</p>
              </div>
              <div className="w-9 h-9 bg-indigo-100 border border-indigo-200 rounded-full flex items-center justify-center text-indigo-700 font-bold overflow-hidden">
                <User size={20} />
              </div>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 lg:p-8">
          <div className="max-w-7xl mx-auto">
            {renderModule()}
          </div>
        </div>
      </main>
    </div>
  );
}
