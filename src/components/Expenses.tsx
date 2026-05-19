import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Transaction } from '../db';
import { 
  Fuel, 
  Users, 
  Utensils, 
  Wrench, 
  Plus, 
  Search, 
  IndianRupee,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Settings2
} from 'lucide-react';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Modal } from './Modal';
import { DieselManagement } from './DieselManagement';
import { ProductManagement } from './ProductManagement';

export const Expenses: React.FC = () => {
  const [activeModule, setActiveModule] = useState<'expenses' | 'diesel' | 'products'>('expenses');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<Transaction>>({
    date: Date.now(),
    type: 'Expense',
    category: 'Labour',
    amount: 0,
    paymentMethod: 'Cash',
    bankId: undefined,
    description: ''
  });

  const categories = [
    { id: 'Labour', icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
    { id: 'Food / Mess', icon: Utensils, color: 'text-rose-600', bg: 'bg-rose-50' },
    { id: 'Maintenance', icon: Wrench, color: 'text-slate-600', bg: 'bg-slate-50' },
    { id: 'Others', icon: ShoppingBag, color: 'text-indigo-600', bg: 'bg-indigo-50' },
  ];

  const expenses = useLiveQuery(() => db.transactions.where('type').equals('Expense').reverse().sortBy('date'));
  const bankAccounts = useLiveQuery(() => db.bankAccounts.toArray());

  // Set default bank if available
  React.useEffect(() => {
    if (bankAccounts?.length && !formData.bankId) {
      setFormData(prev => ({ ...prev, bankId: bankAccounts[0].id }));
    }
  }, [bankAccounts]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.bankId) return alert("Select payment account");

    await db.transaction('rw', [db.transactions, db.bankAccounts], async () => {
      const amount = Number(formData.amount);
      const txDate = new Date(formData.date!).getTime();
      
      // 1. Add Expense
      await db.transactions.add({
        ...(formData as any),
        date: txDate,
        amount: amount
      });

      // 2. Update Bank
      const bank = await db.bankAccounts.get(formData.bankId!);
      if (bank) {
        await db.bankAccounts.update(bank.id!, { 
          balance: bank.balance - amount,
          lastUpdated: Date.now()
        });
      }
    });

    setIsModalOpen(false);
    setFormData({ ...formData, amount: 0, description: '' });
  };

  const handleDelete = async (tx: Transaction) => {
    if (!confirm('Are you sure you want to delete this expense? This will revert the bank balance.')) return;

    await db.transaction('rw', [db.transactions, db.bankAccounts], async () => {
      // 1. Revert Bank
      if (tx.bankId) {
        const bank = await db.bankAccounts.get(tx.bankId);
        if (bank) {
          await db.bankAccounts.update(bank.id!, { balance: bank.balance + tx.amount });
        }
      }
      // 2. Revert Transaction
      await db.transactions.delete(tx.id!);
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight">Business Operations</h1>
          <p className="text-slate-500 text-sm font-medium">Manage overheads, labor and fuel supply chain</p>
        </div>
        <div className="flex bg-white p-1 rounded-2xl border border-slate-200 shadow-sm">
          <button 
            onClick={() => setActiveModule('expenses')}
            className={cn(
              "flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all",
              activeModule === 'expenses' ? "bg-slate-900 text-white shadow-xl" : "text-slate-500 hover:bg-slate-50"
            )}
          >
            <Settings2 size={18} />
            Other Expenses
          </button>
          <button 
            onClick={() => setActiveModule('diesel')}
            className={cn(
              "flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all",
              activeModule === 'diesel' ? "bg-amber-600 text-white shadow-xl" : "text-slate-500 hover:bg-slate-50"
            )}
          >
            <Fuel size={18} />
            Diesel Module
          </button>
          <button 
            onClick={() => setActiveModule('products')}
            className={cn(
              "flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all",
              activeModule === 'products' ? "bg-indigo-600 text-white shadow-xl" : "text-slate-500 hover:bg-slate-50"
            )}
          >
            <ShoppingBag size={18} />
            Products & Consumables
          </button>
        </div>
      </div>

      {activeModule === 'expenses' ? (
        <div className="space-y-6 animate-in fade-in duration-300">
          <div className="flex justify-between items-center bg-white p-4 rounded-3xl border border-slate-100 shadow-sm">
             <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center">
                   <TrendingUp size={20} />
                </div>
                <div>
                   <h2 className="text-sm font-black text-slate-800 uppercase tracking-widest">Expense Registry</h2>
                   <p className="text-[10px] text-slate-400 font-bold uppercase">Manual logging for site overheads</p>
                </div>
             </div>
             <button 
                onClick={() => setIsModalOpen(true)}
                className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-indigo-200 transition-all active:scale-95"
              >
                <Plus size={18} />
                New Entry
              </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {categories.map((cat) => (
              <div key={cat.id} className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center gap-3 text-center group cursor-pointer hover:border-indigo-200 transition-all">
                <div className={cn("p-4 rounded-2xl transition-all group-hover:scale-110", cat.bg, cat.color)}>
                  <cat.icon size={24} />
                </div>
                <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest">{cat.id}</span>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    <th className="px-6 py-4 border-b border-slate-100">Date</th>
                    <th className="px-6 py-4 border-b border-slate-100">Category / Purpose</th>
                    <th className="px-6 py-4 border-b border-slate-100">Payment Mode</th>
                    <th className="px-6 py-4 border-b border-slate-100 text-right">Amount</th>
                    <th className="px-6 py-4 border-b border-slate-100 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-sm">
                  {!expenses || expenses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-slate-300 font-bold uppercase tracking-widest text-xs">No entries found</td>
                    </tr>
                  ) : (
                    expenses.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors group">
                        <td className="px-6 py-4 font-bold text-slate-800">{formatDate(tx.date)}</td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                             <span className="text-xs font-black text-slate-700 uppercase">{tx.category}</span>
                             <span className="text-[10px] text-slate-400 italic font-medium leading-none mt-1">"{tx.description || 'No notes'}"</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                           <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-black uppercase ring-1 ring-slate-200 ring-offset-1">
                            {tx.paymentMethod}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right font-black text-rose-600 text-lg">{formatCurrency(tx.amount)}</td>
                        <td className="px-6 py-4 text-right">
                          <button 
                             onClick={() => handleDelete(tx)}
                             className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                           >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : activeModule === 'diesel' ? (
        <DieselManagement />
      ) : (
        <ProductManagement />
      )}

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Log New Expense">
        <form onSubmit={handleSubmit} className="space-y-5">
           <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Expense Date</label>
              <input 
                type="date" 
                defaultValue={new Date().toISOString().split('T')[0]}
                onChange={(e) => setFormData({...formData, date: new Date(e.target.value).getTime()})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Category</label>
              <select 
                value={formData.category}
                onChange={(e) => setFormData({...formData, category: e.target.value})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500"
              >
                {categories.map(c => <option key={c.id} value={c.id}>{c.id}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase">Amount</label>
            <div className="relative">
              <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input 
                required
                type="number"
                placeholder="0.00"
                value={formData.amount || ''}
                onChange={(e) => setFormData({...formData, amount: Number(e.target.value)})}
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500 font-bold text-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Payment Mode</label>
              <select 
                value={formData.paymentMethod}
                onChange={(e) => setFormData({...formData, paymentMethod: e.target.value as any})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500"
              >
                <option value="Cash">Cash</option>
                <option value="Bank">Bank Transfer</option>
                <option value="UPI">UPI / GPay</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Account</label>
              <select 
                required
                value={formData.bankId}
                onChange={(e) => setFormData({...formData, bankId: Number(e.target.value)})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500"
              >
                <option value="">Select Book</option>
                {bankAccounts?.map(a => <option key={a.id} value={a.id}>{a.bankName}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase">Notes / Details</label>
            <textarea 
              rows={2}
              placeholder="e.g. 50L Diesel for Generator"
              value={formData.description || ''}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500 resize-none placeholder:text-slate-400"
            />
          </div>

          <div className="pt-4 flex gap-3">
            <button 
              type="button" 
              onClick={() => setIsModalOpen(false)}
              className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50"
            >
              Cancel
            </button>
            <button 
              type="submit"
              className="flex-1 py-3 bg-rose-600 text-white font-bold rounded-xl hover:bg-rose-700 shadow-lg shadow-rose-200"
            >
              Save Expense
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
