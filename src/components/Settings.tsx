import React, { useState } from 'react';
import { db, seedInitialData } from '../db';
import { 
  Settings as SettingsIcon, 
  Trash2, 
  RefreshCw, 
  Database, 
  AlertTriangle,
  CheckCircle2,
  Lock,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';
import { cn } from '../lib/utils';

export const Settings: React.FC = () => {
  const [isResetting, setIsResetting] = useState(false);
  const [resetStatus, setResetStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [resetType, setResetType] = useState<'transactions' | 'factory'>('transactions');
  const [enteredCode, setEnteredCode] = useState('');
  const SECURITY_CODE = '1212';

  const handleReset = async () => {
    if (enteredCode !== SECURITY_CODE) {
      alert("Invalid Security Code! Please enter '1212' to confirm.");
      return;
    }

    const isFactory = resetType === 'factory';
    const message = isFactory 
      ? "This will delete EVERYTHING and restore initial sample data. THIS CANNOT BE UNDONE. Continue?"
      : "This will delete ALL transactions, sales, purchases, and attendance data. Master records like Parties, Items, and Employees will remain. Continue?";
    
    if (!confirm(message)) return;

    try {
      setIsResetting(true);
      setResetStatus('loading');

      if (!isFactory) {
        // --- TRANSACTION RESET ---
        const tableNames = db.tables.map(t => t.name);
        
        await db.transaction('rw', tableNames, async () => {
          // Clear all operational/transactional tables
          const operationalTableNames = [
            'transactions', 'quotations', 'quotationItems', 'quotationLedgers', 
            'quotationShareDetails', 'quotationPriceHistory', 'vouchers', 
            'voucherEntries', 'dieselPurchases', 'dieselSales', 'dieselIssues', 
            'dieselPriceHistory', 'expenseProductPurchases', 'expenseProductSales', 
            'expenseMachineUsage', 'expenseProductPriceHistory', 'attendance', 
            'leaves', 'salaries', 'advances', 'paymentSplits', 
            'bulkUploadHistory', 'bulkUploadErrorLog'
          ];

          for (const name of operationalTableNames) {
            try {
              await db.table(name).clear();
            } catch (e) {
              console.warn(`Could not clear table ${name}:`, e);
            }
          }

          // Reset balances/stocks in master tables using modify for efficiency
          await db.parties.toCollection().modify(p => {
            p.currentBalance = Number(p.openingBalance) || 0;
          });

          await db.employees.toCollection().modify(e => {
            e.currentBalance = 0;
          });

          await db.items.toCollection().modify(item => {
            item.currentStock = Number(item.openingStockQty) || 0;
          });

          await db.expenseProducts.toCollection().modify(prod => {
            prod.currentStock = Number(prod.openingStock) || 0;
          });

          await db.ledgers.toCollection().modify(ledger => {
            ledger.currentBalance = Number(ledger.openingBalance) || 0;
          });

          await db.bankAccounts.toCollection().modify(bank => {
            bank.balance = Number(bank.openingBalance) || 0;
            bank.lastUpdated = Date.now();
          });

          await db.dieselStock.toCollection().modify({ currentStock: 0 });
        });
      } else {
        // --- FACTORY RESET ---
        const tableNames = db.tables.map(t => t.name);
        await db.transaction('rw', tableNames, async () => {
          for (const table of db.tables) {
            await table.clear();
          }
        });
        // Seed outside to allow it to run its own internal flow
        await seedInitialData();
      }

      setResetStatus('success');
      setEnteredCode('');
      
      // Delay reload to show success state
      setTimeout(() => {
        window.location.reload();
      }, 1500);

    } catch (err) {
      console.error('Reset Error:', err);
      setResetStatus('error');
      alert("Reset failed: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <div className="flex items-center gap-4">
        <div className="p-3 bg-white rounded-3xl border border-slate-100 shadow-sm text-slate-600">
          <SettingsIcon size={24} />
        </div>
        <div>
          <h2 className="text-2xl font-black text-slate-900">System Settings</h2>
          <p className="text-slate-500 font-medium">Manage database and application preferences</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Navigation Sidebar */}
        <div className="space-y-2">
          {['Database', 'General', 'Security', 'About'].map((item) => (
            <button
              key={item}
              className={cn(
                "w-full flex items-center justify-between p-4 rounded-2xl font-black text-sm transition-all text-left",
                item === 'Database' ? "bg-indigo-600 text-white shadow-lg shadow-indigo-100" : "bg-white text-slate-600 hover:bg-slate-50 border border-slate-100 shadow-sm"
              )}
            >
              <div className="flex items-center gap-3">
                {item === 'Database' && <Database size={18} />}
                {item === 'General' && <SettingsIcon size={18} />}
                {item === 'Security' && <ShieldCheck size={18} />}
                {item === 'About' && <CheckCircle2 size={18} />}
                {item}
              </div>
              <ChevronRight size={16} className={cn(item === 'Database' ? "text-white/60" : "text-slate-300")} />
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm space-y-8">
            <div className="space-y-2">
              <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <Database size={20} className="text-indigo-600" />
                Data Management
              </h3>
              <p className="text-sm text-slate-500 font-medium leading-relaxed">
                Resetting data is a permanent action. Please ensure you have backed up any critical 
                information before proceeding with these operations.
              </p>
            </div>

            <div className="space-y-4">
              {/* Reset Transactions */}
              <div className={cn(
                "p-6 rounded-2xl border transition-all cursor-pointer",
                resetType === 'transactions' ? "border-indigo-200 bg-indigo-50/30" : "border-slate-100 hover:border-slate-200"
              )} onClick={() => setResetType('transactions')}>
                <div className="flex items-start gap-4">
                  <div className={cn("p-3 rounded-xl", resetType === 'transactions' ? "bg-indigo-100 text-indigo-600" : "bg-slate-100 text-slate-400")}>
                    <RefreshCw size={24} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900">Reset Only Transactions</h4>
                      <input type="radio" checked={resetType === 'transactions'} readOnly className="accent-indigo-600" />
                    </div>
                    <p className="text-xs text-slate-500 mt-1 font-medium leading-relaxed">
                      Wipes all sales, purchases, payments, expenses, and attendance. 
                      Keep your Parties, Items, and Employee master lists intact.
                    </p>
                  </div>
                </div>
              </div>

              {/* Factory Reset */}
              <div className={cn(
                "p-6 rounded-2xl border transition-all cursor-pointer",
                resetType === 'factory' ? "border-rose-200 bg-rose-50/30" : "border-slate-100 hover:border-slate-200"
              )} onClick={() => setResetType('factory')}>
                <div className="flex items-start gap-4">
                  <div className={cn("p-3 rounded-xl", resetType === 'factory' ? "bg-rose-100 text-rose-600" : "bg-slate-100 text-slate-400")}>
                    <Trash2 size={24} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900">Factory Reset</h4>
                      <input type="radio" checked={resetType === 'factory'} readOnly className="accent-rose-600" />
                    </div>
                    <p className="text-xs text-slate-500 mt-1 font-medium leading-relaxed">
                      Complete wipeout. Deletes all data and restores the initial sample 
                      demonstration records. Use with extreme caution.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-50 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Confirm Security Code (Enter 1212)</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input 
                    type="text" 
                    placeholder="Enter 1212 to confirm"
                    value={enteredCode}
                    onChange={(e) => setEnteredCode(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-rose-500 font-bold placeholder:font-medium placeholder:text-slate-300"
                  />
                </div>
              </div>

              <button
                onClick={handleReset}
                disabled={isResetting || !enteredCode}
                className={cn(
                  "w-full py-4 rounded-2xl font-black flex items-center justify-center gap-2 transition-all shadow-lg active:scale-95 disabled:opacity-50 disabled:active:scale-100",
                  resetType === 'factory' ? "bg-rose-600 text-white shadow-rose-100" : "bg-indigo-600 text-white shadow-indigo-100"
                )}
              >
                {isResetting ? (
                   <RefreshCw className="animate-spin" size={20} />
                ) : resetStatus === 'success' ? (
                   <CheckCircle2 size={20} />
                ) : (
                   <Database size={20} />
                )}
                
                {isResetting ? "Processing Reset..." : 
                 resetStatus === 'success' ? "Reset Complete!" : 
                 resetStatus === 'error' ? "Error Occurred" :
                 `Execute ${resetType === 'factory' ? 'Factory' : 'Transaction'} Reset`}
              </button>
              
              <div className="mt-4 flex items-center gap-2 justify-center text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <Lock size={10} />
                Highly Destructive Action • Authentication Required in Production
              </div>
            </div>
          </div>

          {/* Security Alert */}
          <div className="bg-amber-50 p-6 rounded-3xl border border-amber-100 flex gap-4">
            <div className="p-2 bg-amber-100 text-amber-600 rounded-xl shrink-0 h-fit">
              <AlertTriangle size={20} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-black text-amber-900 uppercase tracking-tight">Security Notice</p>
              <p className="text-xs text-amber-700 font-medium leading-relaxed">
                In this preview environment, data is stored locally in your browser (IndexedDB). 
                Resetting will clear all locally saved progress. For production use, always 
                ensure cloud backups are active.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
