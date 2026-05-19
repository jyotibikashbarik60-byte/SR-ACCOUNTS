import React, { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Transaction, type Party, type BankAccount } from '../db';
import { 
  Plus, 
  Search, 
  ArrowUpRight, 
  ArrowDownLeft, 
  ArrowLeftRight,
  TrendingUp,
  CreditCard,
  History,
  Printer,
  Edit2,
  X,
  Trash2,
  Filter,
  Download,
  Share2,
  Calendar,
  LayoutDashboard,
  Wallet,
  Building2,
  Users,
  Truck,
  Fuel,
  Hammer,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  Clock,
  ChevronRight,
  FileText,
  IndianRupee
} from 'lucide-react';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Modal } from './Modal';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';

// --- Sub-Components ---

const PaymentStat: React.FC<{ title: string; value: number; icon: any; color: string }> = ({ title, value, icon: Icon, color }) => (
  <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">{title}</p>
        <h3 className="text-2xl font-black mt-1 text-slate-900">{formatCurrency(value)}</h3>
      </div>
      <div className={cn("p-3 rounded-xl", color)}>
        <Icon size={20} className="text-white" />
      </div>
    </div>
  </div>
);

export const Payments: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'entries' | 'history' | 'dues' | 'reports'>('dashboard');
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [editingTxId, setEditingTxId] = useState<number | null>(null);
  
  // State for Main Payment Form
  const [formData, setFormData] = useState<Partial<Transaction>>({
    date: Date.now(),
    type: 'Payment',
    category: 'Party Payment',
    paymentMethod: 'Bank',
    status: 'Completed',
    amount: 0
  });

  // State for Transfer Form
  const [transferData, setTransferData] = useState<Partial<Transaction>>({
    date: Date.now(),
    type: 'Transfer',
    category: 'Bank to Bank',
    amount: 0,
    paymentMethod: 'Bank'
  });

  // Queries
  const parties = useLiveQuery(() => db.parties.toArray());
  const employees = useLiveQuery(() => db.employees.toArray());
  const banks = useLiveQuery(() => db.bankAccounts.toArray());
  const transactions = useLiveQuery(() => db.transactions.where('type').anyOf(['Payment', 'Receipt', 'Transfer', 'Income', 'Expense']).reverse().sortBy('date'));

  // Dashboard Calculations
  const stats = useMemo(() => {
    if (!transactions) return null;
    const today = new Date().setHours(0,0,0,0);
    
    const paidToday = transactions.filter(t => t.date >= today && (t.type === 'Payment' || t.type === 'Expense')).reduce((s, t) => s + (t.amount || 0), 0);
    const cashPayments = transactions.filter(t => t.paymentMethod === 'Cash' && (t.type === 'Payment' || t.type === 'Expense')).reduce((s, t) => s + (t.amount || 0), 0);
    const bankPayments = transactions.filter(t => t.paymentMethod === 'Bank' && (t.type === 'Payment' || t.type === 'Expense')).reduce((s, t) => s + (t.amount || 0), 0);
    
    return { paidToday, cashPayments, bankPayments };
  }, [transactions]);

  const chartData = useMemo(() => {
    if (!transactions) return [];
    const months: Record<string, { name: string; payment: number; receipt: number }> = {};
    const last6 = new Array(6).fill(0).map((_, i) => {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      return d.toLocaleString('default', { month: 'short' });
    }).reverse();

    last6.forEach(m => months[m] = { name: m, payment: 0, receipt: 0 });

    transactions.forEach(t => {
      const m = new Date(t.date).toLocaleString('default', { month: 'short' });
      if (months[m]) {
        if (t.type === 'Payment' || t.type === 'Expense') months[m].payment += t.amount || 0;
        if (t.type === 'Receipt' || t.type === 'Income') months[m].receipt += t.amount || 0;
      }
    });

    return Object.values(months);
  }, [transactions]);

  // Handle Main Payment Submission
  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.amount || formData.amount <= 0) return alert("Enter valid amount");

    const isEdit = !!editingTxId;

    try {
      await db.transaction('rw', [db.transactions, db.bankAccounts, db.parties, db.employees], async () => {
        if (isEdit) {
          const oldTx = await db.transactions.get(editingTxId!);
          if (oldTx) {
            // Revert Bank
            if (oldTx.bankId) {
              const bank = await db.bankAccounts.get(oldTx.bankId);
              if (bank) {
                const revert = (oldTx.type === 'Receipt' || oldTx.type === 'Income') ? -oldTx.amount : oldTx.amount;
                await db.bankAccounts.update(bank.id!, { balance: bank.balance + revert });
              }
            }
            // Revert Party
            if (oldTx.partyId) {
              const party = await db.parties.get(oldTx.partyId);
              if (party) {
                const revert = (oldTx.type === 'Payment' || oldTx.type === 'Expense') ? -oldTx.amount : oldTx.amount;
                await db.parties.update(party.id!, { currentBalance: party.currentBalance + revert });
              }
            }
            // Revert Employee
            if (oldTx.employeeId) {
              const emp = await db.employees.get(oldTx.employeeId);
              if (emp) {
                const revert = (oldTx.type === 'Payment' || oldTx.type === 'Expense') ? -oldTx.amount : oldTx.amount;
                await db.employees.update(emp.id!, { currentBalance: (emp.currentBalance || 0) + revert });
              }
            }
          }
        }

        // Auto Voucher Number
        const count = await db.transactions.count();
        const voucherNo = isEdit ? formData.voucherNo! : `VCH-${String(count + 1).padStart(5, '0')}`;

        // 1. Add/Update Transaction
        const finalTx: Transaction = {
          ...(formData as any),
          voucherNo,
          date: typeof formData.date === 'string' ? new Date(formData.date).getTime() : (formData.date || Date.now())
        };

        if (isEdit) {
          await db.transactions.update(editingTxId!, finalTx);
        } else {
          await db.transactions.add(finalTx);
        }

        // 2. Update Bank/Cash Balance
        if (formData.bankId) {
          const bank = await db.bankAccounts.get(formData.bankId);
          if (bank) {
            const change = (formData.type === 'Receipt' || formData.type === 'Income') ? formData.amount! : -formData.amount!;
            await db.bankAccounts.update(bank.id!, { 
              balance: bank.balance + change,
              lastUpdated: Date.now()
            });
          }
        }

        // 3. Update Party Balance
        if (formData.partyId) {
          const party = await db.parties.get(formData.partyId);
          if (party) {
            const change = (formData.type === 'Payment' || formData.type === 'Expense') ? formData.amount! : -formData.amount!;
            await db.parties.update(party.id!, { 
              currentBalance: party.currentBalance + change 
            });
          }
        }

        // 4. Update Employee Balance
        if (formData.employeeId) {
          const emp = await db.employees.get(formData.employeeId);
          if (emp) {
            const change = (formData.type === 'Payment' || formData.type === 'Expense') ? formData.amount! : -formData.amount!;
            await db.employees.update(emp.id!, { 
              currentBalance: (emp.currentBalance || 0) + change 
            });
          }
        }
      });

      setIsPaymentModalOpen(false);
      setEditingTxId(null);
      setFormData({ date: Date.now(), type: 'Payment', category: 'Party Payment', paymentMethod: 'Bank', status: 'Completed', amount: 0 });
    } catch (err: any) {
      console.error(err);
      alert("Error saving payment: " + err.message);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferData.amount || transferData.amount <= 0 || !transferData.bankId || !transferData.toBankId) {
      return alert("Complete all required fields");
    }

    try {
      await db.transaction('rw', [db.transactions, db.bankAccounts], async () => {
        const count = await db.transactions.count();
        const voucherNo = `XFER-${String(count + 1).padStart(5, '0')}`;

        // Add Transaction
        await db.transactions.add({
          ...(transferData as any),
          voucherNo,
          date: typeof transferData.date === 'string' ? new Date(transferData.date).getTime() : (transferData.date || Date.now())
        });

        // Deduct from Source
        const fromAcc = await db.bankAccounts.get(transferData.bankId!);
        if (fromAcc) {
          await db.bankAccounts.update(fromAcc.id!, {
            balance: fromAcc.balance - transferData.amount!,
            lastUpdated: Date.now()
          });
        }

        // Add to Destination
        const toAcc = await db.bankAccounts.get(transferData.toBankId!);
        if (toAcc) {
          await db.bankAccounts.update(toAcc.id!, {
            balance: toAcc.balance + transferData.amount!,
            lastUpdated: Date.now()
          });
        }
      });

      setIsTransferModalOpen(false);
      setTransferData({ date: Date.now(), type: 'Transfer', category: 'Bank to Bank', amount: 0, paymentMethod: 'Bank' });
    } catch (err: any) {
      console.error(err);
      alert("Transfer Error: " + err.message);
    }
  };

  const handleEdit = (tx: Transaction) => {
    setEditingTxId(tx.id!);
    setFormData({ ...tx });
    setIsPaymentModalOpen(true);
  };

  const handlePrint = (tx: Transaction) => {
    const party = parties?.find(p => p.id === tx.partyId);
    const employee = employees?.find(e => e.id === tx.employeeId);
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>Voucher ${tx.voucherNo}</title>
          <style>
            body { font-family: sans-serif; padding: 40px; color: #1e293b; max-width: 800px; margin: auto; border: 1px solid #e2e8f0; border-radius: 16px; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #000; padding-bottom: 20px; margin-bottom: 30px; }
            .company { font-size: 24px; font-weight: 900; color: #1e1b4b; }
            .voucher-type { background: #f1f5f9; padding: 8px 16px; border-radius: 8px; font-weight: 800; font-size: 14px; text-transform: uppercase; }
            .amount-box { margin-top: 40px; border: 2px solid #000; padding: 20px; display: flex; justify-content: space-between; align-items: center; }
            .amount-text { font-size: 24px; font-weight: 900; }
            .footer { margin-top: 60px; display: flex; justify-content: space-between; }
            .sign { border-top: 1px solid #000; width: 150px; text-align: center; font-size: 10px; font-weight: 700; padding-top: 8px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="company">SR ACCOUNTS ERP</div>
            <div class="voucher-type">${tx.type} VOUCHER</div>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 20px;">
            <div><strong>Voucher No:</strong> ${tx.voucherNo}</div>
            <div><strong>Date:</strong> ${formatDate(tx.date)}</div>
          </div>
          <div style="margin-bottom: 20px;"><strong>Party/Payee:</strong> ${party?.name || employee?.name || 'Self'}</div>
          <div><strong>Category:</strong> ${tx.category}</div>
          <div><strong>Method:</strong> ${tx.paymentMethod} ${tx.refNo ? `(${tx.refNo})` : ''}</div>
          <div style="margin-top: 20px;"><strong>Notes:</strong> ${tx.description || 'N/A'}</div>
          <div class="amount-box">
            <div style="font-weight: 800;">TOTAL AMOUNT</div>
            <div class="amount-text">${formatCurrency(tx.amount)}</div>
          </div>
          <div class="footer">
            <div class="sign">Accountant</div>
            <div class="sign">Receiver</div>
          </div>
          <script>window.onload = () => { window.print(); window.close(); }</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const handleDelete = async (txId: number) => {
    if (!confirm("Are you sure you want to delete this transaction? Reverts all balances.")) return;
    try {
      const tx = await db.transactions.get(txId);
      if (!tx) return;

      await db.transaction('rw', [db.transactions, db.bankAccounts, db.parties, db.employees], async () => {
        // 1. Revert Bank
        if (tx.bankId) {
          const bank = await db.bankAccounts.get(tx.bankId);
          if (bank) {
            const revert = (tx.type === 'Receipt' || tx.type === 'Income') ? -tx.amount : tx.amount;
            await db.bankAccounts.update(bank.id!, { balance: bank.balance + revert });
          }
        }
        // Revert To Bank
        if (tx.type === 'Transfer' && tx.toBankId) {
          const toBank = await db.bankAccounts.get(tx.toBankId);
          if (toBank) {
            await db.bankAccounts.update(toBank.id!, { balance: toBank.balance - tx.amount });
          }
        }
        // Revert Party
        if (tx.partyId) {
          const party = await db.parties.get(tx.partyId);
          if (party) {
            const change = (tx.type === 'Payment' || tx.type === 'Expense') ? tx.amount : -tx.amount;
            await db.parties.update(party.id!, { currentBalance: party.currentBalance + change });
          }
        }
        // Revert Employee
        if (tx.employeeId) {
          const emp = await db.employees.get(tx.employeeId);
          if (emp) {
            const change = (tx.type === 'Payment' || tx.type === 'Expense') ? tx.amount : -tx.amount;
            await db.employees.update(emp.id!, { currentBalance: (emp.currentBalance || 0) + change });
          }
        }
        await db.transactions.delete(txId);
      });
    } catch (err: any) {
      alert("Delete Error: " + err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Payment Management</h1>
          <p className="text-slate-500 font-medium">Control cash flow, bank transfers, and expense settlements</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setIsTransferModalOpen(true)}
            className="flex items-center gap-2 bg-indigo-50 text-indigo-600 px-4 py-2.5 rounded-xl font-bold border border-indigo-100 hover:bg-indigo-100 transition-all"
          >
            <ArrowLeftRight size={18} />
            Transfer Funds
          </button>
          <button 
            onClick={() => setIsPaymentModalOpen(true)}
            className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-100 transition-all active:scale-95"
          >
            <Plus size={18} />
            New Payment
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide no-scrollbar">
        {[
          { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
          { id: 'history', label: 'Transactions', icon: History },
          { id: 'dues', label: 'Party Dues', icon: AlertCircle },
          { id: 'reports', label: 'Payment Reports', icon: FileText },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              "flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap",
              activeTab === tab.id 
                ? "bg-slate-900 text-white shadow-md" 
                : "bg-white text-slate-500 border border-slate-200 hover:bg-slate-50"
            )}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Conditional Content */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <PaymentStat title="Paid Today" value={stats?.paidToday || 0} icon={DollarSign} color="bg-rose-500" />
            <PaymentStat title="Cash Payments" value={stats?.cashPayments || 0} icon={Wallet} color="bg-amber-500" />
            <PaymentStat title="Bank Payments" value={stats?.bankPayments || 0} icon={Building2} color="bg-indigo-500" />
            <PaymentStat title="Total Balance" value={banks?.reduce((s, b) => s + b.balance, 0) || 0} icon={CheckCircle2} color="bg-emerald-500" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="font-black text-lg text-slate-900">Payment vs Receipt Trends</h3>
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1">Last 6 Months Data</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 bg-indigo-500 rounded-sm" />
                    <span className="text-xs font-bold text-slate-500">Receipts</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 bg-rose-500 rounded-sm" />
                    <span className="text-xs font-bold text-slate-500">Payments</span>
                  </div>
                </div>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="colorReceipt" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1}/>
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 700, fill: '#94a3b8' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 700, fill: '#94a3b8' }} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                      labelStyle={{ fontWeight: 800, color: '#1e293b' }}
                    />
                    <Area type="monotone" dataKey="receipt" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorReceipt)" />
                    <Area type="monotone" dataKey="payment" stroke="#f43f5e" strokeWidth={2} strokeDasharray="5 5" fill="transparent" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm overflow-hidden flex flex-col">
              <h3 className="font-black text-lg text-slate-900 mb-4">Recent Transactions</h3>
              <div className="flex-1 space-y-4 overflow-y-auto pr-2 max-h-[350px]">
                {transactions?.slice(0, 8).map((tx) => {
                  const party = parties?.find(p => p.id === tx.partyId);
                  const employee = employees?.find(e => e.id === tx.employeeId);
                  return (
                    <div key={tx.id} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 transition-colors group">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-10 h-10 rounded-xl flex items-center justify-center",
                          tx.type === 'Payment' ? "bg-rose-100 text-rose-600" : tx.type === 'Receipt' ? "bg-emerald-100 text-emerald-600" : "bg-indigo-100 text-indigo-600"
                        )}>
                          {tx.type === 'Payment' ? <ArrowDownLeft size={20} /> : tx.type === 'Receipt' ? <ArrowUpRight size={20} /> : <ArrowLeftRight size={20} />}
                        </div>
                        <div>
                          <p className="font-black text-sm text-slate-900 truncate max-w-[120px]">{party?.name || employee?.name || tx.description || tx.category}</p>
                          <p className="text-[10px] text-slate-500 font-bold uppercase">{formatDate(tx.date)}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={cn(
                          "font-black text-sm",
                          (tx.type === 'Payment' || tx.type === 'Expense') ? "text-rose-600" : "text-emerald-600"
                        )}>
                          {(tx.type === 'Payment' || tx.type === 'Expense') ? '-' : '+'}{formatCurrency(tx.amount)}
                        </p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase">{tx.paymentMethod}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <button onClick={() => setActiveTab('history')} className="mt-4 w-full py-2 text-xs font-black text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-all flex items-center justify-center gap-1 group">
                View All <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden min-h-[400px]">
           <div className="p-4 lg:p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="text"
                  placeholder="Search by payee, category or voucher..."
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex items-center gap-2">
                <button className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 text-slate-600 rounded-xl font-bold border border-slate-200 hover:bg-slate-100">
                  <Filter size={16} /> Filter
                </button>
                <button className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 text-slate-600 rounded-xl font-bold border border-slate-200 hover:bg-slate-100">
                  <Download size={16} /> Export
                </button>
              </div>
           </div>
           <div className="overflow-x-auto">
             <table className="w-full text-left border-collapse min-w-[1000px]">
               <thead>
                 <tr className="bg-slate-50/50 text-slate-500 text-[10px] font-black uppercase tracking-widest border-b border-slate-100">
                   <th className="px-6 py-4">Voucher / Date</th>
                   <th className="px-6 py-4">Type / Category</th>
                   <th className="px-6 py-4">Account / Party</th>
                   <th className="px-6 py-4">Description</th>
                   <th className="px-6 py-4 text-right">Amount</th>
                   <th className="px-6 py-4 text-right">Actions</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-slate-50">
                 {transactions?.map((tx) => {
                   const party = parties?.find(p => p.id === tx.partyId);
                   const bank = banks?.find(b => b.id === tx.bankId);
                   const employee = employees?.find(e => e.id === tx.employeeId);
                   const toBank = banks?.find(b => b.id === tx.toBankId);

                   return (
                     <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors group">
                       <td className="px-6 py-4">
                         <div className="flex flex-col">
                           <span className="text-xs font-black text-indigo-600">{tx.voucherNo || `#${tx.id}`}</span>
                           <span className="text-[10px] text-slate-400 font-bold uppercase mt-1">{formatDate(tx.date)}</span>
                         </div>
                       </td>
                       <td className="px-6 py-4">
                         <div className="flex flex-col">
                           <div className={cn(
                             "w-fit px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter",
                             tx.type === 'Payment' ? "bg-rose-100 text-rose-600" : tx.type === 'Receipt' ? "bg-emerald-100 text-emerald-600" : "bg-indigo-100 text-indigo-600"
                           )}>
                             {tx.type}
                           </div>
                           <span className="text-[10px] font-bold text-slate-600 mt-1 uppercase">{tx.category || 'General'}</span>
                         </div>
                       </td>
                       <td className="px-6 py-4">
                          <div className="flex flex-col">
                            {tx.type === 'Transfer' ? (
                              <span className="text-xs font-bold text-slate-700">{bank?.bankName} → {toBank?.bankName}</span>
                            ) : (
                              <>
                                <span className="text-xs font-black text-slate-900">{party?.name || employee?.name || 'N/A'}</span>
                                <span className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">{bank?.bankName || 'Cash'}</span>
                              </>
                            )}
                          </div>
                       </td>
                       <td className="px-6 py-4">
                         <p className="text-xs text-slate-500 max-w-[200px] line-clamp-1">{tx.description || 'No notes'}</p>
                       </td>
                       <td className="px-6 py-4 text-right">
                         <span className={cn(
                           "text-sm font-black",
                           (tx.type === 'Payment' || tx.type === 'Expense') ? "text-rose-600" : tx.type === 'Receipt' ? "text-emerald-600" : "text-slate-900"
                         )}>
                           {(tx.type === 'Payment' || tx.type === 'Expense') ? '-' : tx.type === 'Receipt' ? '+' : ''}{formatCurrency(tx.amount)}
                         </span>
                       </td>
                       <td className="px-6 py-4 text-right opacity-0 group-hover:opacity-100 transition-opacity">
                         <div className="flex items-center justify-end gap-1">
                           <button 
                            onClick={() => handlePrint(tx)}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all" title="Print Voucher">
                             <Printer size={14} />
                           </button>
                           <button 
                            onClick={() => handleEdit(tx)} className="p-1.5 text-slate-400 hover:text-amber-500 hover:bg-amber-50 rounded-lg transition-all" title="Edit"><Edit2 size={14} /></button><button onClick={() => handleDelete(tx.id!)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all" title="Delete">
                             <Trash2 size={14} />
                           </button>
                         </div>
                       </td>
                     </tr>
                   );
                 })}
               </tbody>
             </table>
           </div>
        </div>
      )}

      {activeTab === 'dues' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Receivables */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
             <div className="p-5 bg-emerald-50/50 flex items-center justify-between">
               <h3 className="font-black text-emerald-900 uppercase text-xs tracking-widest">Customer Dues (Receivable)</h3>
               <span className="px-2 py-1 bg-emerald-100 text-emerald-700 text-[10px] font-black rounded-lg">
                 TOTAL: {formatCurrency(parties?.filter(p => p.currentBalance > 0.1).reduce((s, p) => s + p.currentBalance, 0) || 0)}
               </span>
             </div>
             <div className="divide-y divide-slate-50 max-h-[500px] overflow-y-auto">
                {parties?.filter(p => p.currentBalance > 0.1).sort((a,b) => b.currentBalance - a.currentBalance).map(p => (
                  <div key={p.id} className="p-4 hover:bg-slate-50 transition-colors flex items-center justify-between">
                    <div>
                      <p className="font-black text-slate-900">{p.name}</p>
                      <p className="text-[10px] text-slate-500 font-bold uppercase">{p.phone}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-emerald-600 text-sm">{formatCurrency(p.currentBalance)}</p>
                      <button className="text-[10px] font-black text-indigo-600 uppercase mt-1 hover:underline">Pay Now</button>
                    </div>
                  </div>
                ))}
             </div>
          </div>
          {/* Payables */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
             <div className="p-5 bg-rose-50/50 flex items-center justify-between">
               <h3 className="font-black text-rose-900 uppercase text-xs tracking-widest">Supplier Dues (Payable)</h3>
               <span className="px-2 py-1 bg-rose-100 text-rose-700 text-[10px] font-black rounded-lg">
                 TOTAL: {formatCurrency(Math.abs(parties?.filter(p => p.currentBalance < -0.1).reduce((s, p) => s + p.currentBalance, 0) || 0))}
               </span>
             </div>
             <div className="divide-y divide-slate-50 max-h-[500px] overflow-y-auto">
                {parties?.filter(p => p.currentBalance < -0.1).sort((a,b) => a.currentBalance - b.currentBalance).map(p => (
                  <div key={p.id} className="p-4 hover:bg-slate-50 transition-colors flex items-center justify-between">
                    <div>
                      <p className="font-black text-slate-900">{p.name}</p>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">Code: {p.code}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-rose-600 text-sm">{formatCurrency(Math.abs(p.currentBalance))}</p>
                      <button className="text-[10px] font-black text-indigo-600 uppercase mt-1 hover:underline">Pay Now</button>
                    </div>
                  </div>
                ))}
             </div>
          </div>
        </div>
      )}

      {/* --- Modals --- */}

      {/* New Payment Modal */}
      <Modal 
        isOpen={isPaymentModalOpen} 
        onClose={() => {
          setIsPaymentModalOpen(false);
          setEditingTxId(null);
          setFormData({ date: Date.now(), type: 'Payment', category: 'Party Payment', paymentMethod: 'Bank', status: 'Completed', amount: 0 });
        }} 
        title={editingTxId ? "Edit Transaction" : "Create New Transaction"} 
        className="max-w-5xl"
      >
        <form onSubmit={handlePaymentSubmit} className="space-y-6">
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Left Side: General Info */}
            <div className="flex-1 space-y-4">
               {/* Type Toggles */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl">
                <button 
                  type="button"
                  onClick={() => setFormData({...formData, type: 'Payment'})}
                  className={cn(
                    "py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all",
                    formData.type === 'Payment' ? "bg-white text-rose-600 shadow-sm" : "text-slate-500"
                  )}
                >
                  Payment Out
                </button>
                <button 
                  type="button"
                  onClick={() => setFormData({...formData, type: 'Receipt'})}
                  className={cn(
                    "py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all",
                    formData.type === 'Receipt' ? "bg-white text-emerald-600 shadow-sm" : "text-slate-500"
                  )}
                >
                  Receipt In
                </button>
              </div>

              {/* Category */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Payment Category</label>
                <select 
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-slate-700"
                  value={formData.category}
                  onChange={(e) => setFormData({...formData, category: e.target.value})}
                >
                  <option value="Party Payment">Party Payment</option>
                  <option value="Transporter Payment">Transporter Payment</option>
                  <option value="Material Purchase">Material Purchase</option>
                  <option value="Diesel Payment">Diesel Payment</option>
                  <option value="Machine Rent">Machine Rent</option>
                  <option value="Salary Payment">Salary Payment</option>
                  <option value="Labour Payment">Labour Payment</option>
                  <option value="EMI / Bank Loan">EMI / Bank Loan</option>
                  <option value="Office Expense">Office Expense</option>
                  <option value="Other Expense">Other Expense</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Date</label>
                  <input 
                    type="date"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    defaultValue={new Date().toISOString().split('T')[0]}
                    onChange={(e) => setFormData({...formData, date: new Date(e.target.value).getTime()})}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Payment Type</label>
                  <select 
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={formData.paymentMethod}
                    onChange={(e) => setFormData({...formData, paymentMethod: e.target.value as any})}
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank">Bank Transfer</option>
                    <option value="UPI">UPI / GPay</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Payee / Payer (Party/Employee)</label>
                <select 
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                  value={formData.partyId ? `party-${formData.partyId}` : formData.employeeId ? `emp-${formData.employeeId}` : ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) {
                      setFormData({...formData, partyId: undefined, employeeId: undefined});
                      return;
                    }
                    const [type, idStr] = val.split('-');
                    const id = Number(idStr);
                    if (type === 'party') {
                      const p = parties?.find(p => p.id === id);
                      setFormData({...formData, partyId: id, employeeId: undefined, description: `${formData.category} - ${p?.name || ''}`});
                    } else if (type === 'emp') {
                      const emp = employees?.find(e => e.id === id);
                      setFormData({...formData, employeeId: id, partyId: undefined, description: `${formData.category} - ${emp?.name || ''}`});
                    }
                  }}
                >
                  <option value="">Select Party / Employee...</option>
                  <optgroup label="Commercial Parties">
                    {parties?.map(p => (
                      <option key={`party-${p.id}`} value={`party-${p.id}`}>{p.name} (Bal: {formatCurrency(p.currentBalance)})</option>
                    ))}
                  </optgroup>
                  <optgroup label="Employees">
                    {employees?.map(e => (
                      <option key={`emp-${e.id}`} value={`emp-${e.id}`}>{e.name} (Bal: {formatCurrency(e.currentBalance || 0)})</option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">From/To Account</label>
                <select 
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                  value={formData.bankId || ''}
                  onChange={(e) => setFormData({...formData, bankId: Number(e.target.value)})}
                >
                  <option value="">Select Account / Cash Box...</option>
                  {banks?.map(b => (
                    <option key={b.id} value={b.id}>{b.bankName} (Bal: {formatCurrency(b.balance)})</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Right Side: Specific Details */}
            <div className="flex-1 space-y-6">
              <div className="p-6 bg-slate-900 rounded-3xl shadow-xl shadow-slate-200">
                <label className="text-[10px] font-black text-indigo-400 uppercase tracking-widest block mb-2">Total Amount (₹)</label>
                <input 
                  type="number"
                  placeholder="0.00"
                  className="w-full bg-transparent border-none outline-none text-4xl font-black text-white p-0 scrollbar-hide no-scrollbar"
                  autoFocus
                  required
                  value={formData.amount || ''}
                  onChange={(e) => setFormData({...formData, amount: Number(e.target.value)})}
                />
              </div>

              <div className="space-y-4">
                {/* Transporter Specific */}
                {formData.category === 'Transporter Payment' && (
                  <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100 grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-indigo-400 uppercase">Diesel Ded.</label>
                      <input 
                        type="number" 
                        placeholder="0"
                        className="w-full bg-white border border-indigo-100 rounded-lg px-3 py-1.5 text-xs font-bold"
                        onChange={(e) => setFormData({...formData, dieselDeducted: Number(e.target.value)})}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-indigo-400 uppercase">Advance Ded.</label>
                      <input 
                        type="number" 
                        placeholder="0"
                        className="w-full bg-white border border-indigo-100 rounded-lg px-3 py-1.5 text-xs font-bold"
                        onChange={(e) => setFormData({...formData, advanceDeducted: Number(e.target.value)})}
                      />
                    </div>
                    <div className="col-span-2 space-y-1">
                       <label className="text-[9px] font-black text-indigo-400 uppercase tracking-widest text-center block">Vehicle Number</label>
                       <input 
                        type="text" 
                        placeholder="e.g. OD-02-A-1234"
                        className="w-full bg-white border border-indigo-100 rounded-lg px-3 py-1.5 text-xs font-bold text-center"
                        onChange={(e) => setFormData({...formData, truckNo: e.target.value})}
                      />
                    </div>
                  </div>
                )}

                {/* Salary Specific */}
                {formData.category === 'Salary Payment' && (
                   <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-emerald-400 uppercase">Month</label>
                      <input 
                        type="month" 
                        className="w-full bg-white border border-emerald-100 rounded-lg px-3 py-1.5 text-xs font-bold"
                        onChange={(e) => setFormData({...formData, salaryMonth: e.target.value})}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-emerald-400 uppercase">Bonus</label>
                      <input 
                        type="number" 
                        placeholder="0"
                        className="w-full bg-white border border-emerald-100 rounded-lg px-3 py-1.5 text-xs font-bold"
                        onChange={(e) => setFormData({...formData, bonus: Number(e.target.value)})}
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Reference / Bill No</label>
                  <input 
                    type="text" 
                    placeholder="e.g. CHQ-9982, Trans-ID, Bill-101"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-sm"
                    value={formData.refNo || ''}
                    onChange={(e) => setFormData({...formData, refNo: e.target.value})}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Notes / Description</label>
                  <textarea 
                    rows={2}
                    placeholder="Describe this payment..."
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-sm"
                    value={formData.description || ''}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Attach Bill / Receipt (Image/PDF)</label>
                  <div className="flex items-center justify-center w-full">
                    <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-slate-200 border-dashed rounded-2xl cursor-pointer bg-slate-50 hover:bg-slate-100 transition-all">
                      <div className="flex flex-col items-center justify-center pt-2 pb-2">
                        <Download className="w-6 h-6 mb-2 text-slate-400" />
                        <p className="text-[10px] text-slate-500 font-black uppercase">Click to upload or drag and drop</p>
                      </div>
                      <input type="file" className="hidden" />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex gap-4 pt-4 border-t border-slate-100">
            <button 
              type="button" 
              onClick={() => setIsPaymentModalOpen(false)}
              className="px-8 py-3.5 bg-slate-100 text-slate-600 font-black rounded-2xl hover:bg-slate-200 transition-all active:scale-95 text-sm uppercase tracking-widest"
            >
              Cancel
            </button>
            <button 
              type="submit"
              className={cn(
                "flex-1 py-3.5 text-white font-black rounded-2xl shadow-xl transition-all active:scale-95 text-sm uppercase tracking-widest",
                formData.type === 'Payment' ? "bg-rose-600 hover:bg-rose-700 shadow-rose-100" : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-100"
              )}
            >
              Verify & Post Transaction
            </button>
          </div>
        </form>
      </Modal>

      {/* Transfer Modal */}
      <Modal isOpen={isTransferModalOpen} onClose={() => setIsTransferModalOpen(false)} title="Fund Transfer" className="max-w-xl">
        <form onSubmit={handleTransferSubmit} className="space-y-6">
           <div className="p-1 bg-slate-100 rounded-2xl flex gap-1">
              {['Bank to Bank', 'Bank to Cash', 'Cash to Bank'].map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTransferData({...transferData, category: cat})}
                  className={cn(
                    "flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all",
                    transferData.category === cat ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500"
                  )}
                >
                  {cat.split(' ')[2]}
                </button>
              ))}
           </div>

           <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-1">From Account</label>
                  <select 
                    required
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={transferData.bankId || ''}
                    onChange={(e) => setTransferData({...transferData, bankId: Number(e.target.value)})}
                  >
                    <option value="">Source...</option>
                    {banks?.map(b => <option key={b.id} value={b.id}>{b.bankName} ({formatCurrency(b.balance)})</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-1">To Account</label>
                  <select 
                    required
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={transferData.toBankId || ''}
                    onChange={(e) => setTransferData({...transferData, toBankId: Number(e.target.value)})}
                  >
                    <option value="">Destination...</option>
                    {banks?.map(b => (
                      <option key={b.id} value={b.id} disabled={b.id === transferData.bankId}>
                        {b.bankName} ({formatCurrency(b.balance)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Amount to Transfer</label>
                <div className="relative">
                  <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input 
                    type="number"
                    placeholder="0.00"
                    required
                    className="w-full pl-12 pr-4 py-4 bg-slate-900 border-none rounded-2xl outline-none font-black text-white text-2xl"
                    value={transferData.amount || ''}
                    onChange={(e) => setTransferData({...transferData, amount: Number(e.target.value)})}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                 <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Transfer Date</label>
                    <input 
                      type="date"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none font-bold"
                      defaultValue={new Date().toISOString().split('T')[0]}
                      onChange={(e) => setTransferData({...transferData, date: new Date(e.target.value).getTime()})}
                    />
                 </div>
                 <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1">TX-ID / Ref</label>
                    <input 
                      type="text"
                      placeholder="Optional"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none font-bold text-sm"
                      value={transferData.refNo || ''}
                      onChange={(e) => setTransferData({...transferData, refNo: e.target.value})}
                    />
                 </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Remarks</label>
                <textarea 
                  rows={2}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none font-bold text-sm"
                  placeholder="Internal transfer notes..."
                  value={transferData.description || ''}
                  onChange={(e) => setTransferData({...transferData, description: e.target.value})}
                />
              </div>
           </div>

           <div className="flex gap-4 pt-4 border-t border-slate-100">
            <button 
              type="button" 
              onClick={() => setIsTransferModalOpen(false)}
              className="flex-1 py-3.5 bg-slate-100 text-slate-600 font-black rounded-2xl hover:bg-slate-200 transition-all text-[10px] uppercase tracking-widest"
            >
              Cancel
            </button>
            <button 
              type="submit"
              className="flex-[2] py-3.5 bg-indigo-600 text-white font-black rounded-2xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all text-[10px] uppercase tracking-widest"
            >
              Confirm Transfer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
