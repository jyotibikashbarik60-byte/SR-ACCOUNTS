import React, { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Party, type Transaction, type QuotationLedger } from '../db';
import { 
  ArrowLeft, 
  Download, 
  Printer, 
  Filter, 
  Calendar,
  Search,
  FileText,
  IndianRupee,
  TrendingDown,
  TrendingUp,
  History,
  MoreVertical,
  ChevronDown
} from 'lucide-react';
import { formatCurrency, formatDate, cn } from '../lib/utils';

interface LedgerProps {
  partyId?: number;
  onBack?: () => void;
}

export const Ledger: React.FC<LedgerProps> = ({ partyId, onBack }) => {
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const party = useLiveQuery(() => 
    partyId ? db.parties.get(partyId) : Promise.resolve(null)
  , [partyId]);

  const allTransactions = useLiveQuery(async () => {
    if (!partyId) return [];
    
    const [regularTxs, quotationTxs] = await Promise.all([
      db.transactions.where('partyId').equals(partyId).toArray(),
      db.quotationLedgers.where('partnerId').equals(partyId).toArray()
    ]);

    // Map quotation ledgers to a similar structure as transactions for the ledger view
    const normalizedQuotationTxs = quotationTxs.map(q => ({
      ...q,
      id: `q-${q.id}`, // Unique ID prefix to avoid collisions
      type: 'Share',
      category: 'Partner Share',
      description: q.description || `Share for Material Load`,
      // In quotationLedgers, debit/credit are already explicitly defined
    }));

    return [...regularTxs, ...normalizedQuotationTxs].sort((a, b) => a.date - b.date);
  }, [partyId]);

  const ledgerData = useMemo(() => {
    if (!party || !allTransactions) return [];

    let runningBalance = party.openingBalance;
    
    return allTransactions.map(tx => {
      let debit = 0;
      let credit = 0;

      if ('debit' in tx && 'credit' in tx && (typeof (tx as any).debit === 'number' || typeof (tx as any).credit === 'number')) {
        debit = Number((tx as any).debit) || 0;
        credit = Number((tx as any).credit) || 0;
      } else {
        const amount = Number((tx as any).amount) || 0;
        const type = (tx as any).type;
        const category = (tx as any).category;
        
        switch (type) {
          case 'Sale':
            credit = amount;
            break;
          case 'Purchase':
            credit = amount;
            break;
          case 'Payment':
            debit = amount; 
            break;
          case 'Receipt':
            debit = amount; 
            break;
          case 'Expense':
            credit = amount; 
            break;
          case 'Service':
            credit = amount;
            break;
          default:
            if (category?.includes('Sale')) credit = amount;
            else if (category?.includes('Purchase')) credit = amount;
            else if (category?.includes('Payment')) debit = amount;
            else if (category?.includes('Receipt')) debit = amount;
            break;
        }
      }

      runningBalance = runningBalance + (credit - debit);

      return {
        ...tx,
        debit,
        credit,
        balance: runningBalance
      };
    });
  }, [party, allTransactions]);

  const filteredLedger = useMemo(() => {
    return ledgerData.filter(item => {
      const matchesSearch = item.description?.toLowerCase().includes(searchQuery.toLowerCase()) || 
                           item.category?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType = filterType === 'all' || 
                         (filterType === 'debit' && item.debit > 0) || 
                         (filterType === 'credit' && item.credit > 0);
      
      let matchesDate = true;
      if (dateRange.start) matchesDate = matchesDate && item.date >= new Date(dateRange.start).getTime();
      if (dateRange.end) matchesDate = matchesDate && item.date <= new Date(dateRange.end).getTime();

      return matchesSearch && matchesType && matchesDate;
    });
  }, [ledgerData, searchQuery, filterType, dateRange]);

  const stats = useMemo(() => {
    const totalDebit = filteredLedger.reduce((acc, curr) => acc + curr.debit, 0);
    const totalCredit = filteredLedger.reduce((acc, curr) => acc + curr.credit, 0);
    const closingBalance = ledgerData.length > 0 ? ledgerData[ledgerData.length - 1].balance : (party?.openingBalance || 0);

    return { totalDebit, totalCredit, closingBalance };
  }, [filteredLedger, ledgerData, party]);

  if (!partyId) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-400">
        <History size={64} className="mb-4 opacity-20" />
        <p className="text-lg font-medium">Select a party from the Party Master to view ledger</p>
      </div>
    );
  }

  if (!party) return <div>Loading...</div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
          >
            <ArrowLeft size={24} className="text-slate-600" />
          </button>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">{party.name}</h1>
            <p className="text-slate-500 text-sm flex items-center gap-2">
              <span className="font-mono text-[10px] bg-slate-100 px-1.5 py-0.5 rounded uppercase tracking-tighter">{party.code}</span>
              • Detailed Party Ledger
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all active:scale-95">
            <Printer size={16} />
            Print
          </button>
          <button className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 transition-all active:scale-95 shadow-lg">
            <Download size={16} />
            Export PDF
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">Opening Balance</p>
          <div className="flex items-center justify-between">
            <p className="text-xl font-black text-slate-700">{formatCurrency(Math.abs(party.openingBalance))}</p>
            <span className={cn(
              "text-[10px] font-black px-1.5 py-0.5 rounded",
              party.openingBalance >= 0 ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"
            )}>
              {party.openingBalance >= 0 ? 'CR' : 'DR'}
            </span>
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm border-l-4 border-l-rose-500">
          <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">Total Credit (Billed Amount)</p>
          <p className="text-xl font-black text-rose-600">{formatCurrency(stats.totalCredit)}</p>
          <p className="text-[10px] text-slate-400 mt-1">For selected period</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm border-l-4 border-l-emerald-500">
          <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">Total Debit (Paid/Recv)</p>
          <p className="text-xl font-black text-emerald-600">{formatCurrency(stats.totalDebit)}</p>
          <p className="text-[10px] text-slate-400 mt-1">For selected period</p>
        </div>
        <div className="bg-slate-900 p-5 rounded-2xl shadow-xl">
          <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">Closing Balance</p>
          <div className="flex items-center justify-between">
            <p className="text-xl font-black text-white">{formatCurrency(Math.abs(stats.closingBalance))}</p>
            <span className={cn(
              "text-[10px] font-black px-1.5 py-0.5 rounded",
              stats.closingBalance >= 0 ? "bg-rose-500 text-white" : "bg-emerald-500 text-white"
            )}>
              {stats.closingBalance >= 0 ? 'CR' : 'DR'}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1 italic">{stats.closingBalance >= 0 ? 'Outstanding balance' : 'Excess / Advance payment'}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input 
            type="text"
            placeholder="Search description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:ring-2 focus:ring-slate-900 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-2 rounded-xl border border-slate-100">
            <Calendar size={14} className="text-slate-400" />
            <input 
              type="date"
              value={dateRange.start}
              onChange={(e) => setDateRange({...dateRange, start: e.target.value})}
              className="bg-transparent text-xs font-bold outline-none"
            />
            <span className="text-slate-300">to</span>
            <input 
              type="date"
              value={dateRange.end}
              onChange={(e) => setDateRange({...dateRange, end: e.target.value})}
              className="bg-transparent text-xs font-bold outline-none"
            />
          </div>
          <select 
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="bg-slate-50 px-3 py-2 rounded-xl border border-slate-100 text-xs font-bold outline-none"
          >
            <option value="all">All Entries</option>
            <option value="debit">Only Debits</option>
            <option value="credit">Only Credits</option>
          </select>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Voucher Type</th>
                <th className="px-6 py-4">Voucher No.</th>
                <th className="px-6 py-4">Description / Details</th>
                <th className="px-6 py-4 text-right">Debit (Dr)</th>
                <th className="px-6 py-4 text-right">Credit (Cr)</th>
                <th className="px-6 py-4 text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {/* Opening Balance Row */}
              <tr className="bg-slate-50/30">
                <td className="px-6 py-3 text-xs text-slate-400 font-medium">---</td>
                <td className="px-6 py-3 text-xs font-black text-slate-400 uppercase tracking-tighter">Opening</td>
                <td className="px-6 py-3 text-xs text-slate-400 font-medium text-center">---</td>
                <td className="px-6 py-3 text-xs text-slate-500 font-medium">Accumulated Opening Balance</td>
                <td className="px-6 py-3 text-right text-xs font-bold text-rose-600">
                  {party.openingBalance >= 0 ? formatCurrency(Math.abs(party.openingBalance)) : '-'}
                </td>
                <td className="px-6 py-3 text-right text-xs font-bold text-emerald-600">
                  {party.openingBalance < 0 ? formatCurrency(Math.abs(party.openingBalance)) : '-'}
                </td>
                <td className="px-6 py-3 text-right text-xs font-black text-slate-600">
                   {formatCurrency(Math.abs(party.openingBalance))} {party.openingBalance >= 0 ? 'Cr' : 'Dr'}
                </td>
              </tr>

              {filteredLedger.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400 italic text-sm">
                    No transactions found for the selected period.
                  </td>
                </tr>
              ) : (
                filteredLedger.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-6 py-4 text-xs font-bold text-slate-600">
                      {formatDate(tx.date)}
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-tighter",
                        tx.type === 'Sale' ? "bg-emerald-50 text-emerald-600" :
                        tx.type === 'Purchase' ? "bg-rose-50 text-rose-600" :
                        tx.type === 'Payment' ? "bg-amber-50 text-amber-600" :
                        "bg-slate-100 text-slate-600"
                      )}>
                        {tx.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs font-mono font-bold text-slate-400">
                      #{tx.id?.toString().padStart(5, '0')}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                         <span className="text-xs font-bold text-slate-800">{tx.category || 'General Transaction'}</span>
                         <span className="text-[10px] text-slate-400 line-clamp-1">{tx.description || tx.materialType || 'No additional details'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right text-sm font-black text-emerald-600">
                      {tx.debit > 0 ? formatCurrency(tx.debit) : '-'}
                    </td>
                    <td className="px-6 py-4 text-right text-sm font-black text-rose-600">
                      {tx.credit > 0 ? formatCurrency(tx.credit) : '-'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex flex-col items-end">
                        <span className="text-sm font-black text-slate-900">
                          {formatCurrency(Math.abs(itemRunningBalance(tx.id!)))}
                        </span>
                        <span className={cn(
                          "text-[9px] font-black uppercase tracking-tighter",
                          itemRunningBalance(tx.id!) >= 0 ? "text-rose-500" : "text-emerald-500"
                        )}>
                          {itemRunningBalance(tx.id!) >= 0 ? 'Cr' : 'Dr'}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {/* Table Footer - Totals */}
            <tfoot className="bg-slate-900 text-white border-t border-slate-700">
               <tr>
                  <td colSpan={4} className="px-6 py-4 text-xs font-black uppercase tracking-widest text-slate-400">Ledger Totals</td>
                  <td className="px-6 py-4 text-right text-sm font-black">{formatCurrency(stats.totalDebit)}</td>
                  <td className="px-6 py-4 text-right text-sm font-black">{formatCurrency(stats.totalCredit)}</td>
                  <td className="px-6 py-4 text-right">
                     <div className="flex flex-col items-end">
                        <span className="text-sm font-black">{formatCurrency(Math.abs(stats.closingBalance))}</span>
                        <span className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Final {stats.closingBalance >= 0 ? 'Cr' : 'Dr'}</span>
                     </div>
                  </td>
               </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );

  function itemRunningBalance(id: number | string) {
    const item = ledgerData.find(d => d.id === id);
    return item ? item.balance : 0;
  }
};
