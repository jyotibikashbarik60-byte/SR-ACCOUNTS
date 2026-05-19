import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type BankAccount, type Transaction } from '../db';
import { 
  Wallet, 
  ArrowRightLeft, 
  Plus, 
  Building2, 
  RefreshCw,
  IndianRupee,
  Calendar,
  Eye,
  Edit2,
  Trash2,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  Search,
  Download
} from 'lucide-react';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Modal } from './Modal';

export const Bank: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<BankAccount | null>(null);
  const [editAccount, setEditAccount] = useState<BankAccount | null>(null);
  const [formData, setFormData] = useState<Partial<BankAccount>>({
    bankName: '',
    accountNumber: '',
    balance: 0
  });

  const accounts = useLiveQuery(() => db.bankAccounts.toArray());
  const transactions = useLiveQuery(() => db.transactions.toArray());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.bankName) return;

    if (editAccount) {
      await db.bankAccounts.update(editAccount.id!, {
        bankName: formData.bankName,
        accountNumber: formData.accountNumber || 'N/A',
        balance: Number(formData.balance) || 0,
        openingBalance: Number(formData.balance) || 0,
        openingBalanceType: 'Debit',
        lastUpdated: Date.now()
      });
    } else {
      await db.bankAccounts.add({
        bankName: formData.bankName,
        accountNumber: formData.accountNumber || 'N/A',
        balance: Number(formData.balance) || 0,
        openingBalance: Number(formData.balance) || 0,
        openingBalanceType: 'Debit',
        lastUpdated: Date.now()
      });
    }

    setIsModalOpen(false);
    setEditAccount(null);
    setFormData({ bankName: '', accountNumber: '', balance: 0 });
  };

  const handleEdit = (acc: BankAccount) => {
    setEditAccount(acc);
    setFormData(acc);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (confirm('Are you sure you want to delete this account? Transactions will NOT be deleted but they will lost their bank reference.')) {
      await db.bankAccounts.delete(id);
    }
  };

  const handleViewDetails = (acc: BankAccount) => {
    setSelectedAccount(acc);
    setIsDetailModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Bank & Cash Books</h1>
          <p className="text-slate-500 text-sm">Manage liquid assets and cash flow</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => setIsModalOpen(true)}
            className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-bold rounded-xl shadow-lg shadow-indigo-200 transition-all active:scale-95"
          >
            <Plus size={18} />
            Add Account
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {accounts?.map((acc) => (
          <div key={acc.id} className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
            <div className="absolute right-0 top-0 w-24 h-24 bg-slate-50 rounded-bl-full -z-0 translate-x-12 -translate-y-12 transition-transform group-hover:scale-110" />
            
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                  {acc.bankName.toLowerCase().includes('cash') ? <Wallet size={24} /> : <Building2 size={24} />}
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button 
                    onClick={() => handleViewDetails(acc)}
                    className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                    title="View Statement"
                  >
                    <Eye size={16} />
                  </button>
                  <button 
                    onClick={() => handleEdit(acc)}
                    className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    <Edit2 size={16} />
                  </button>
                  <button 
                    onClick={() => handleDelete(acc.id!)}
                    className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-lg font-bold text-slate-800">{acc.bankName}</p>
                  <p className="text-[10px] font-mono text-slate-400 mt-0.5">{acc.accountNumber}</p>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-50">
                 <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Available Balance</p>
                 <h3 className="text-2xl font-black text-slate-900">{formatCurrency(acc.balance)}</h3>
              </div>
              
              <div className="mt-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-[10px] text-slate-400">
                  <RefreshCw size={10} />
                  <span>{formatDate(acc.lastUpdated)}</span>
                </div>
                <button 
                  onClick={() => handleViewDetails(acc)}
                  className="text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:underline"
                >
                  View Details
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
        <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Calendar size={18} className="text-indigo-600" />
          General Cash Flow
        </h3>
        <div className="space-y-3">
          {transactions?.filter(t => t.bankId || t.toBankId).slice(0, 10).map(tx => (
            <div key={tx.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
               <div className="flex items-center gap-3">
                 <div className={cn(
                   "p-2 rounded-lg", 
                   (tx.type === 'Expense' || tx.type === 'Payment' || tx.type === 'Purchase') ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"
                 )}>
                    {(tx.type === 'Expense' || tx.type === 'Payment' || tx.type === 'Purchase') ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                 </div>
                 <div>
                   <p className="text-sm font-bold text-slate-700">{tx.description || tx.category || tx.type}</p>
                   <p className="text-[10px] text-slate-400 font-medium uppercase tracking-tight">{tx.paymentMethod} • {accounts?.find(a => a.id === tx.bankId)?.bankName || 'Unknown'}</p>
                 </div>
               </div>
               <div className="text-right">
                 <p className={cn("text-sm font-bold", (tx.type === 'Expense' || tx.type === 'Payment' || tx.type === 'Purchase') ? "text-rose-600" : "text-emerald-600")}>
                    {(tx.type === 'Expense' || tx.type === 'Payment' || tx.type === 'Purchase') ? '-' : '+'}{formatCurrency(tx.amount)}
                 </p>
                 <p className="text-[10px] text-slate-400 font-medium">{formatDate(tx.date)}</p>
               </div>
            </div>
          ))}
        </div>
      </div>

       <Modal 
          isOpen={isModalOpen} 
          onClose={() => {
            setIsModalOpen(false);
            setEditAccount(null);
            setFormData({ bankName: '', accountNumber: '', balance: 0 });
          }} 
          title={editAccount ? "Edit Account" : "New Bank/Cash Account"}
        >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase">Account Name</label>
            <input 
              required
              autoFocus
              type="text" 
              placeholder="e.g. State Bank of India or Main Cash"
              value={formData.bankName}
              onChange={(e) => setFormData({...formData, bankName: e.target.value})}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase">Account Number / Suffix</label>
            <input 
              type="text" 
              placeholder="Internal ID or Last 4 digits"
              value={formData.accountNumber}
              onChange={(e) => setFormData({...formData, accountNumber: e.target.value})}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-mono tracking-wider"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase">{editAccount ? "Current Balance (Admin Override)" : "Starting Balance"}</label>
            <div className="relative">
              <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input 
                type="number"
                placeholder="0.00"
                value={formData.balance}
                onChange={(e) => setFormData({...formData, balance: Number(e.target.value)})}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
              />
            </div>
            {editAccount && <p className="text-[10px] text-amber-600 font-bold ml-1">Note: Manual balance update may cause discrepancy with transaction flow.</p>}
          </div>

          <div className="pt-4 flex gap-3">
            <button 
              type="button" 
              onClick={() => {
                setIsModalOpen(false);
                setEditAccount(null);
              }}
              className="flex-1 py-2.5 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50"
            >
              Cancel
            </button>
            <button 
              type="submit"
              className="flex-1 py-2.5 bg-slate-900 text-white font-bold rounded-xl hover:bg-indigo-600 shadow-lg shadow-indigo-100"
            >
              {editAccount ? "Update Account" : "Add Account"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Account Transactions Detail Modal */}
      <Modal 
        isOpen={isDetailModalOpen} 
        onClose={() => setIsDetailModalOpen(false)} 
        title={`${selectedAccount?.bankName} - Detailed Statement`}
        maxWidth="max-w-5xl"
      >
        <AccountStatement account={selectedAccount} />
      </Modal>
    </div>
  );
};

const AccountStatement: React.FC<{ account: BankAccount | null }> = ({ account }) => {
  const [search, setSearch] = useState('');
  
  const transactions = useLiveQuery(async () => {
    if (!account) return [];
    // Get transactions where this bank is either sender or receiver
    const txs = await db.transactions
      .filter(t => t.bankId === account.id || t.toBankId === account.id)
      .reverse()
      .sortBy('date');
    return txs;
  }, [account]);

  if (!account) return null;

  const filtered = transactions?.filter(t => 
    t.description?.toLowerCase().includes(search.toLowerCase()) || 
    t.category?.toLowerCase().includes(search.toLowerCase()) ||
    t.type?.toLowerCase().includes(search.toLowerCase())
  );

  const stats = {
    inflow: transactions?.filter(t => (t.toBankId === account.id) || (t.bankId === account.id && (t.type === 'Receipt' || t.type === 'Income' || t.type === 'Sale'))).reduce((s, t) => s + (t.amount || 0), 0) || 0,
    outflow: transactions?.filter(t => t.bankId === account.id && (t.type === 'Payment' || t.type === 'Expense' || t.type === 'Purchase' || (t.type === 'Transfer' && t.toBankId !== account.id))).reduce((s, t) => s + (t.amount || 0), 0) || 0,
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
           <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1">Total Inflow (+)</p>
           <h4 className="text-xl font-black text-emerald-700">{formatCurrency(stats.inflow)}</h4>
        </div>
        <div className="bg-rose-50 p-4 rounded-2xl border border-rose-100">
           <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest mb-1">Total Outflow (-)</p>
           <h4 className="text-xl font-black text-rose-700">{formatCurrency(stats.outflow)}</h4>
        </div>
        <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100">
           <p className="text-[10px] font-black text-indigo-600 uppercase tracking-widest mb-1">Current Balance</p>
           <h4 className="text-xl font-black text-indigo-700">{formatCurrency(account.balance)}</h4>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input 
            type="text" 
            placeholder="Search transactions..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
          />
        </div>
        <button 
          onClick={() => window.print()}
          className="flex items-center gap-2 px-4 py-2 text-slate-600 border border-slate-200 rounded-xl text-sm font-bold hover:bg-slate-50"
        >
          <Download size={16} />
          Print Statement
        </button>
      </div>

      <div className="border border-slate-100 rounded-2xl overflow-hidden overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Date</th>
              <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Description</th>
              <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Category</th>
              <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Debit (-)</th>
              <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Credit (+)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filtered?.map(t => {
              const isInflow = (t.toBankId === account.id) || (t.bankId === account.id && (t.type === 'Receipt' || t.type === 'Income' || t.type === 'Sale'));
              return (
                <tr key={t.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-3 text-xs font-medium text-slate-500">{formatDate(t.date)}</td>
                  <td className="px-4 py-3 text-xs font-bold text-slate-800">{t.description || t.type}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded text-[10px] font-black uppercase">{t.category || t.type}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!isInflow && <span className="text-xs font-black text-rose-600">-{formatCurrency(t.amount)}</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {isInflow && <span className="text-xs font-black text-emerald-600">+{formatCurrency(t.amount)}</span>}
                  </td>
                </tr>
              );
            })}
            {filtered?.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400 text-xs font-bold italic">
                  No transactions found for this account.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
