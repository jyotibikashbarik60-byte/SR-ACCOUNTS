import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { 
  TrendingUp, 
  TrendingDown, 
  Wallet, 
  Users, 
  MoreVertical,
  ArrowUpRight,
  ArrowDownLeft,
  Truck
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { endOfDay, startOfDay, subDays } from 'date-fns';

export const Dashboard: React.FC = () => {
  const stats = useLiveQuery(async () => {
    const parties = await db.parties.toArray();
    const accounts = await db.bankAccounts.toArray();
    const transactions = await db.transactions.toArray();

    const totalReceivable = parties.reduce((acc, p) => p.currentBalance > 0 ? acc + p.currentBalance : acc, 0);
    const totalPayable = parties.reduce((acc, p) => p.currentBalance < 0 ? acc + Math.abs(p.currentBalance) : acc, 0);
    const bankBalance = accounts.reduce((acc, a) => acc + a.balance, 0);

    // Recent Activity
    const recentTx = await db.transactions
      .orderBy('date')
      .reverse()
      .limit(5)
      .toArray();

    // Resolve names for recentTx
    const recentTxWithNames = await Promise.all(recentTx.map(async (tx) => {
      let displayName = tx.category || tx.type;
      if (tx.partyId) {
        const party = await db.parties.get(tx.partyId);
        if (party) displayName = party.name;
      } else if (tx.employeeId) {
        const emp = await db.employees.get(tx.employeeId);
        if (emp) displayName = emp.name;
      }
      return { ...tx, displayName };
    }));

    // Chart Data (Last 7 Days)
    const chartData = [];
    for (let i = 6; i >= 0; i--) {
      const date = subDays(new Date(), i);
      const start = startOfDay(date).getTime();
      const end = endOfDay(date).getTime();
      
      const dayTransactions = transactions.filter(t => t.date >= start && t.date <= end);
      const sales = dayTransactions.filter(t => t.type === 'Receipt' || t.category === 'Material Sale').reduce((acc, t) => acc + t.amount, 0);
      const expenses = dayTransactions.filter(t => t.type === 'Expense' || t.type === 'Purchase' || t.type === 'Service').reduce((acc, t) => acc + t.amount, 0);

      chartData.push({
        name: date.toLocaleDateString('en-US', { weekday: 'short' }),
        Sales: sales,
        Expenses: expenses,
      });
    }

    return {
      totalReceivable,
      totalPayable,
      bankBalance,
      recentTx: recentTxWithNames,
      chartData
    };
  }, []);

  if (!stats) return <div className="p-8 animate-pulse">Loading Dashboard...</div>;

  const cards = [
    { label: 'Bank & Cash Balance', value: stats.bankBalance, icon: Wallet, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Expect to Receive (Parties)', value: stats.totalReceivable, icon: ArrowUpRight, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Future Payments (Suppliers)', value: stats.totalPayable, icon: ArrowDownLeft, color: 'text-rose-600', bg: 'bg-rose-50' },
    { label: 'Total Party Credit', value: stats.totalReceivable - stats.totalPayable, icon: Users, color: 'text-indigo-600', bg: 'bg-indigo-50' },
  ];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Business Overview</h1>
        <p className="text-slate-500">Welcome to CrushLedger. Here is what's happening today.</p>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card, i) => (
          <div key={i} className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500 mb-1">{card.label}</p>
                <h3 className="text-2xl font-bold text-slate-900">{formatCurrency(card.value)}</h3>
              </div>
              <div className={cn("p-3 rounded-lg", card.bg, card.color)}>
                <card.icon size={20} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts & Activity Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales vs Expenses Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-bold text-slate-800">Revenue & Expenses (Last 7 Days)</h3>
            <div className="flex items-center gap-4 text-xs font-medium">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 bg-indigo-500 rounded-sm" />
                <span>Sales</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 bg-rose-400 rounded-sm" />
                <span>Expenses</span>
              </div>
            </div>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#64748b', fontSize: 12 }}
                />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                />
                <Bar dataKey="Sales" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={32} />
                <Bar dataKey="Expenses" fill="#fb7185" radius={[4, 4, 0, 0]} barSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-bold text-slate-800">Recent Transactions</h3>
            <button className="text-indigo-600 text-xs font-semibold hover:underline">View All</button>
          </div>
          <div className="space-y-4">
            {stats.recentTx.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm italic">No recent transactions</div>
            ) : (
              stats.recentTx.map((tx) => (
                <div key={tx.id} className="flex items-center gap-4">
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                    tx.type === 'Expense' ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"
                  )}>
                    {tx.type === 'Expense' ? <TrendingDown size={18} /> : <TrendingUp size={18} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{(tx as any).displayName || tx.category}</p>
                    <p className="text-xs text-slate-500">{formatDate(tx.date)}</p>
                  </div>
                  <div className="text-right">
                    <p className={cn("text-sm font-bold", tx.type === 'Expense' ? "text-rose-600" : "text-emerald-600")}>
                      {tx.type === 'Expense' ? '-' : '+'}{formatCurrency(tx.amount)}
                    </p>
                    <p className="text-[10px] text-slate-400 uppercase tracking-tight">{tx.paymentMethod}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
