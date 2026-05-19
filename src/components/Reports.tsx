import React, { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Transaction, type Party, type Item, type DieselIssue, type DieselSale, type DieselPurchase, type Quotation, type QuotationLedger } from '../db';
import { startOfMonth, endOfDay } from 'date-fns';
import { 
  FileText, 
  Download, 
  Printer, 
  Filter, 
  Search,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  ChevronDown,
  FileSpreadsheet,
  LayoutDashboard,
  Wallet,
  DollarSign,
  Fuel,
  Truck,
  Scale,
  Container,
  Users,
  BarChart3,
  Settings,
  Building2,
  Clock,
  TrendingUp,
  Hammer
} from 'lucide-react';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const QuotationReportTable: React.FC<{ searchQuery: string, dateRange: { start: number, end: number } }> = ({ searchQuery, dateRange }) => {
  const quotations = useLiveQuery(() => 
    db.quotations.where('date').between(dateRange.start, dateRange.end).reverse().toArray()
  , [dateRange]);

  const filtered = quotations?.filter(s => 
    !searchQuery || 
    s.quotationNo.toLowerCase().includes(searchQuery.toLowerCase()) || 
    s.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.vehicleNo?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const [expandedId, setExpandedId] = useState<number | null>(null);

  return (
    <div className="space-y-4">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-50/50 text-slate-400 text-[10px] font-bold uppercase tracking-widest">
          <tr>
            <th className="px-6 py-4">Date</th>
            <th className="px-6 py-4">Quotation #</th>
            <th className="px-6 py-4">Customer</th>
            <th className="px-6 py-4 text-right">Grand Total</th>
            <th className="px-6 py-4 text-right">Details</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50 text-sm">
          {!filtered || filtered.length === 0 ? (
            <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-400 italic">No quotations found.</td></tr>
          ) : (
            filtered.map(s => (
              <React.Fragment key={s.id}>
                <tr className="hover:bg-slate-50 transition-colors cursor-pointer" onClick={() => setExpandedId(expandedId === s.id ? null : s.id!)}>
                  <td className="px-6 py-4 text-slate-500">{formatDate(s.date)}</td>
                  <td className="px-6 py-4 font-black">{s.quotationNo}</td>
                  <td className="px-6 py-4 font-bold text-slate-800">{s.customerName}</td>
                  <td className="px-6 py-4 text-right font-black text-indigo-600">{formatCurrency(s.grandTotal)}</td>
                  <td className="px-6 py-4 text-right">
                    <ChevronDown size={16} className={cn("inline transition-transform", expandedId === s.id && "rotate-180")} />
                  </td>
                </tr>
                {expandedId === s.id && (
                  <tr>
                    <td colSpan={5} className="px-6 py-4 bg-slate-50/50 border-y border-slate-100">
                       <QuotationItemsDetails quotationId={s.id!} />
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

const QuotationItemsDetails: React.FC<{ quotationId: number }> = ({ quotationId }) => {
  const items = useLiveQuery(() => db.quotationItems.where('quotationId').equals(quotationId).toArray(), [quotationId]);
  
  return (
    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-inner">
      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Item Breakdown</p>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="text-[9px] font-bold text-slate-400 uppercase border-b border-slate-100">
              <th className="text-left pb-2">Material</th>
              <th className="text-right pb-2">Qty</th>
              <th className="text-right pb-2">Rate</th>
              <th className="text-right pb-2">GST</th>
              <th className="text-right pb-2">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {items?.map(item => (
              <tr key={item.id} className="text-xs text-slate-600">
                <td className="py-2 font-bold text-slate-800">{item.materialName}</td>
                <td className="py-2 text-right">{item.quantity} MT</td>
                <td className="py-2 text-right">{formatCurrency(item.rate)}</td>
                <td className="py-2 text-right">{formatCurrency(item.gstAmount)} ({item.gstPercent}%)</td>
                <td className="py-2 text-right font-black text-indigo-600">{formatCurrency(item.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const GSTReport: React.FC<{ dateRange: { start: number, end: number } }> = ({ dateRange }) => {
  const quotations = useLiveQuery(() => db.quotations.where('date').between(dateRange.start, dateRange.end).toArray(), [dateRange]);
  const [gstData, setGstData] = useState<{ id: number, date: number, no: string, taxable: number, gst: number, total: number }[]>([]);

  useEffect(() => {
    if (!quotations) return;
    const fetchItems = async () => {
      const data = await Promise.all(quotations.map(async q => {
        const items = await db.quotationItems.where('quotationId').equals(q.id!).toArray();
        const taxable = items.reduce((s, i) => s + i.amount, 0);
        const gst = items.reduce((s, i) => s + i.gstAmount, 0);
        return { id: q.id!, date: q.date, no: q.quotationNo, taxable, gst, total: q.grandTotal };
      }));
      setGstData(data);
    };
    fetchItems();
  }, [quotations]);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-slate-50/50 text-slate-400 text-[10px] font-bold uppercase tracking-widest">
            <th className="px-6 py-4">Date</th>
            <th className="px-6 py-4">Ref No.</th>
            <th className="px-6 py-4 text-right">Taxable Amt</th>
            <th className="px-6 py-4 text-right">GST Amt</th>
            <th className="px-6 py-4 text-right">Grand Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50 text-sm">
          {gstData.map(d => (
            <tr key={d.id} className="hover:bg-slate-50 transition-colors">
              <td className="px-6 py-4 text-slate-500">{formatDate(d.date)}</td>
              <td className="px-6 py-4 font-black">{d.no}</td>
              <td className="px-6 py-4 text-right font-medium">{formatCurrency(d.taxable)}</td>
              <td className="px-6 py-4 text-right font-black text-rose-600">{formatCurrency(d.gst)}</td>
              <td className="px-6 py-4 text-right font-black text-indigo-600">{formatCurrency(d.total)}</td>
            </tr>
          ))}
          {gstData.length > 0 && (
            <tr className="bg-slate-900 text-white font-black">
              <td className="px-6 py-4" colSpan={2}>GRAND TOTALS</td>
              <td className="px-6 py-4 text-right">{formatCurrency(gstData.reduce((s, d) => s + d.taxable, 0))}</td>
              <td className="px-6 py-4 text-right">{formatCurrency(gstData.reduce((s, d) => s + d.gst, 0))}</td>
              <td className="px-6 py-4 text-right">{formatCurrency(gstData.reduce((s, d) => s + d.total, 0))}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export const Reports: React.FC = () => {
  const [activeMenu, setActiveMenu] = useState<'dashboard' | 'sales' | 'purchase' | 'payments' | 'expenses' | 'diesel' | 'transport' | 'vehicle' | 'production' | 'weight_bridge' | 'stock' | 'party_ledger' | 'gst' | 'profit_loss' | 'machine_maintenance' | 'pending_dues' | 'salary' | 'cash_bank'>('dashboard');
  const [dateRange, setDateRange] = useState({ 
    start: startOfMonth(new Date()).getTime(), 
    end: endOfDay(new Date()).getTime() 
  });
  const [searchQuery, setSearchQuery] = useState('');

  // Sidebar Menu Items
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'sales', label: 'Sales Reports', icon: ArrowUpRight },
    { id: 'purchase', label: 'Purchase Reports', icon: ArrowDownLeft },
    { id: 'payments', label: 'Payment Reports', icon: Wallet },
    { id: 'expenses', label: 'Expense Reports', icon: DollarSign },
    { id: 'diesel', label: 'Diesel Reports', icon: Fuel },
    { id: 'transport', label: 'Transport Reports', icon: Truck },
    { id: 'pending_dues', label: 'Pending Dues', icon: Clock },
    { id: 'cash_bank', label: 'Cash & Bank', icon: Building2 },
    { id: 'salary', label: 'Staff Salaries', icon: Users },
    { id: 'vehicle', label: 'Vehicle Analytics', icon: Hammer },
    { id: 'production', label: 'Production', icon: TrendingUp },
    { id: 'weight_bridge', label: 'Weight Bridge', icon: Scale },
    { id: 'stock', label: 'Stock Reports', icon: Container },
    { id: 'party_ledger', label: 'Party Ledgers', icon: Users },
    { id: 'gst', label: 'GST Reports', icon: FileText },
    { id: 'profit_loss', label: 'Profit & Loss', icon: BarChart3 },
    { id: 'machine_maintenance', label: 'Maintenance', icon: Settings },
  ];

  const transactions = useLiveQuery(() => db.transactions.where('date').between(dateRange.start, dateRange.end).toArray(), [dateRange]);
  const parties = useLiveQuery(() => db.parties.toArray());
  const banks = useLiveQuery(() => db.bankAccounts.toArray());
  const dieselIssues = useLiveQuery(() => db.dieselIssues.where('date').between(dateRange.start, dateRange.end).toArray(), [dateRange]);

  const items = useLiveQuery(() => db.items.toArray());

  // dashboard stats
  const dashboardStats = useMemo(() => {
    if (!transactions) return null;
    const sales = transactions.filter(t => t.type === 'Sale').reduce((s, t) => s + (t.amount || 0), 0);
    const purchase = transactions.filter(t => t.type === 'Purchase').reduce((s, t) => s + (t.amount || 0), 0);
    const expenses = transactions.filter(t => t.type === 'Expense' || t.category === 'Diesel Expense').reduce((s, t) => s + (t.amount || 0), 0);
    const transportTotal = transactions.filter(t => t.category === 'Transport Cost' || t.hasTransport).reduce((s, t) => s + (t.transportAmount || 0), 0);
    const dieselTotal = transactions.filter(t => t.category === 'Diesel Expense').reduce((s, t) => s + (t.amount || 0), 0);
    const netProfit = sales - purchase - expenses;
    const pendingSales = parties?.filter(p => !p.isSupplier).reduce((s, p) => s + (p.currentBalance || 0), 0) || 0;
    const totalStockValue = items?.reduce((acc, it) => acc + (it.currentStock * it.purchaseRate), 0) || 0;
    const cashInHand = banks?.filter(b => b.bankName.toLowerCase().includes('cash')).reduce((s, b) => s + b.balance, 0) || 0;
    const bankBalance = banks?.filter(b => !b.bankName.toLowerCase().includes('cash')).reduce((s, b) => s + b.balance, 0) || 0;

    return { sales, purchase, expenses, netProfit, pendingSales, cashInHand, bankBalance, transportTotal, dieselTotal, totalStockValue };
  }, [transactions, parties, banks, items]);

  const monthlySummary = useMemo(() => {
    if (!transactions) return [];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months.map((m, i) => {
      const monthData = transactions.filter(t => new Date(t.date).getMonth() === i);
      return {
        month: m,
        total: monthData.filter(t => t.type === 'Sale').reduce((s, t) => s + (t.amount || 0), 0) / 100000,
        service: monthData.filter(t => t.type === 'Receipt').reduce((s, t) => s + (t.amount || 0), 0) / 100000
      };
    });
  }, [transactions]);

  const exportExcel = () => {
    if (!transactions) return;
    const ws = XLSX.utils.json_to_sheet(transactions);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Transactions");
    XLSX.writeFile(wb, `ERP_Report_${activeMenu}_${formatDate(Date.now())}.xlsx`);
  };

  const exportPDF = () => {
    if (!transactions) return;
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.text(`ERP REPORT - ${activeMenu.toUpperCase()}`, 105, 15, { align: 'center' });
    doc.setFontSize(10);
    doc.text(`Generated on ${formatDate(Date.now())}`, 105, 22, { align: 'center' });
    
    const tableData = transactions.map(t => [
      formatDate(t.date),
      t.type,
      t.category || '-',
      t.description || '-',
      formatCurrency(t.amount)
    ]);

    (doc as any).autoTable({
      head: [['Date', 'Type', 'Category', 'Description', 'Amount']],
      body: tableData,
      startY: 30,
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42] }
    });

    doc.save(`ERP_Report_${activeMenu}_${formatDate(Date.now())}.pdf`);
  };

  return (
    <div className="flex bg-slate-50 min-h-screen -m-6">
      {/* Sidebar Navigation */}
      <aside className="w-64 bg-white border-r border-slate-200 hidden lg:flex flex-col h-[calc(100vh-64px)] sticky top-16">
        <div className="p-4 overflow-y-auto flex-1 no-scrollbar">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 px-2">Report Explorer</p>
          <div className="space-y-1">
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveMenu(item.id as any)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-all",
                  activeMenu === item.id 
                    ? "bg-slate-900 text-white shadow-lg shadow-slate-200" 
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <item.icon size={18} />
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-6 overflow-x-hidden">
        {/* Header Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {menuItems.find(m => m.id === activeMenu)?.label}
            </h1>
            <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1">Intelligence & Analytics</p>
          </div>
          <div className="flex items-center gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
             <Calendar size={16} className="text-slate-400 ml-2" />
             <input 
              type="date" 
              className="bg-transparent border-none outline-none text-xs text-slate-600 font-bold" 
              value={new Date(dateRange.start).toISOString().split('T')[0]}
              onChange={(e) => setDateRange({...dateRange, start: new Date(e.target.value).getTime()})}
             />
             <span className="text-slate-400 font-bold text-xs">TO</span>
             <input 
              type="date" 
              className="bg-transparent border-none outline-none text-xs text-slate-600 font-bold" 
              value={new Date(dateRange.end).toISOString().split('T')[0]}
              onChange={(e) => setDateRange({...dateRange, end: endOfDay(new Date(e.target.value)).getTime()})}
             />
          </div>
        </div>

        {/* Dashboard Grid */}
        {activeMenu === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <DashboardCard title="Total Sales" value={dashboardStats?.sales || 0} icon={ArrowUpRight} color="bg-indigo-600" />
              <DashboardCard title="Total Purchase" value={dashboardStats?.purchase || 0} icon={ArrowDownLeft} color="bg-rose-600" />
              <DashboardCard title="Total Expenses" value={dashboardStats?.expenses || 0} icon={DollarSign} color="bg-orange-600" />
              <DashboardCard title="Net Profit" value={dashboardStats?.netProfit || 0} icon={TrendingUp} color="bg-emerald-600" />
              <DashboardCard title="Transport Cost" value={dashboardStats?.transportTotal || 0} icon={Truck} color="bg-blue-600" />
              <DashboardCard title="Diesel Consumption" value={dashboardStats?.dieselTotal || 0} icon={Fuel} color="bg-slate-800" />
              <DashboardCard title="Pending Dues" value={dashboardStats?.pendingSales || 0} icon={Clock} color="bg-amber-600" />
              <DashboardCard title="Stock Value" value={dashboardStats?.totalStockValue || 0} icon={Container} color="bg-purple-600" />
              <DashboardCard title="Cash in Hand" value={dashboardStats?.cashInHand || 0} icon={Wallet} color="bg-teal-600" />
              <DashboardCard title="Bank Balance" value={dashboardStats?.bankBalance || 0} icon={Building2} color="bg-indigo-900" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
               <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm h-[400px]">
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-6">Revenue & Business Trend</h3>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={monthlySummary}>
                      <defs>
                        <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 700, fill: '#94a3b8' }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 700, fill: '#94a3b8' }} />
                      <Tooltip />
                      <Area type="monotone" dataKey="total" stroke="#6366f1" fillOpacity={1} fill="url(#colorSales)" strokeWidth={3} />
                    </AreaChart>
                  </ResponsiveContainer>
               </div>
               <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-6">Top Customers</h3>
                  <div className="space-y-4">
                     {parties?.filter(p => !p.isSupplier).sort((a,b) => b.currentBalance - a.currentBalance).slice(0, 5).map(p => (
                       <div key={p.id} className="flex items-center justify-between p-3 rounded-2xl hover:bg-slate-50 transition-all border border-transparent hover:border-slate-100">
                          <div className="flex items-center gap-3">
                             <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-[10px]">
                                {p.name.charAt(0)}
                             </div>
                             <div>
                                <p className="text-xs font-black text-slate-900">{p.name}</p>
                                <p className="text-[10px] text-slate-400 font-bold uppercase">{p.district || 'Main Region'}</p>
                             </div>
                          </div>
                          <span className="text-xs font-black text-indigo-600">Pending: {formatCurrency(p.currentBalance)}</span>
                       </div>
                     ))}
                  </div>
               </div>
            </div>
          </div>
        )}

        {/* Dynamic Report Content */}
        {activeMenu !== 'dashboard' && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
             <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
               <div className="flex items-center gap-3">
                 <div className="relative">
                   <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                   <input 
                    type="text" 
                    placeholder={`Search ${activeMenu} reports...`}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 text-xs font-medium w-64"
                   />
                 </div>
               </div>
               <div className="flex items-center gap-2">
                 <button className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition-all">
                   <Filter size={18} />
                 </button>
                 <button 
                  onClick={exportExcel}
                  className="p-2 text-slate-500 hover:text-emerald-600 hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition-all">
                   <FileSpreadsheet size={18} />
                 </button>
                 <button 
                  onClick={exportPDF}
                  className="p-2 text-slate-500 hover:text-rose-600 hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition-all">
                   <Download size={18} />
                 </button>
                 <button className="p-2 text-slate-500 hover:text-rose-600 hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition-all">
                   <Printer size={18} />
                 </button>
               </div>
             </div>

             <div className="overflow-x-auto min-h-[400px]">
                {activeMenu === 'sales' && <SalesTable transactions={transactions} query={searchQuery} />}
                {activeMenu === 'purchase' && <PurchaseTable transactions={transactions} query={searchQuery} />}
                {activeMenu === 'payments' && <PaymentsTable transactions={transactions} parties={parties} query={searchQuery} />}
                {activeMenu === 'expenses' && <ExpensesTable transactions={transactions} query={searchQuery} />}
                {activeMenu === 'diesel' && <DieselReportTable query={searchQuery} dateRange={dateRange} />}
                {activeMenu === 'vehicle' && <VehicleTable />}
                {activeMenu === 'production' && <ProductionTable searchQuery={searchQuery} />}
                {activeMenu === 'weight_bridge' && <WeightBridgeTable searchQuery={searchQuery} />}
                {activeMenu === 'machine_maintenance' && <MaintenanceTable />}
                {activeMenu === 'stock' && <StockTable />}
                {activeMenu === 'transport' && <TransportTable transactions={transactions} query={searchQuery} />}
                {activeMenu === 'party_ledger' && <PartyLedgerTable parties={parties} dateRange={dateRange} />}
                {activeMenu === 'gst' && <GSTReportTable transactions={transactions} />}
                {activeMenu === 'profit_loss' && <ProfitLossView transactions={transactions} expenses={dashboardStats?.expenses || 0} />}
                {activeMenu === 'pending_dues' && <DueTable parties={parties} />}
                {activeMenu === 'salary' && <SalaryTable transactions={transactions} />}
                {activeMenu === 'cash_bank' && <BankReportTable banks={banks} transactions={transactions} />}
             </div>
          </div>
        )}
      </main>
    </div>
  );
};

const DashboardCard: React.FC<{ title: string; value: number; icon: any; color: string; unit?: string }> = ({ title, value, icon: Icon, color, unit = '₹' }) => (
  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm group hover:border-indigo-100 transition-all">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{title}</p>
        <h3 className="text-2xl font-black text-slate-900 mt-1">
          {unit === '₹' ? formatCurrency(value) : `${value.toLocaleString()} ${unit}`}
        </h3>
      </div>
      <div className={cn("p-2.5 rounded-xl text-white", color)}>
        <Icon size={18} />
      </div>
    </div>
  </div>
);

// --- Individual Report Components ---

const SalesTable: React.FC<{ transactions?: Transaction[], query: string }> = ({ transactions, query }) => {
  const data = transactions?.filter(t => t.type === 'Sale' && (
     !query || 
     t.truckNo?.toLowerCase().includes(query.toLowerCase()) || 
     t.materialType?.toLowerCase().includes(query.toLowerCase()) ||
     t.description?.toLowerCase().includes(query.toLowerCase())
  ));

  return (
    <table className="w-full text-left border-collapse">
      <thead className="bg-slate-50/80 text-slate-500 text-[10px] font-black uppercase tracking-widest">
        <tr>
          <th className="px-6 py-4">Date / Inv</th>
          <th className="px-6 py-4">Customer / Material</th>
          <th className="px-6 py-4">Vehicle</th>
          <th className="px-6 py-4 text-right">Qty</th>
          <th className="px-6 py-4 text-right">Rate</th>
          <th className="px-6 py-4 text-right">Total Amount</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50">
        {data?.map(t => (
          <tr key={t.id} className="hover:bg-slate-50 transition-colors">
            <td className="px-6 py-4">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-900">{formatDate(t.date)}</span>
                <span className="text-[10px] font-black text-indigo-600 uppercase tracking-tighter">#{t.invoiceNo || String(t.id).padStart(4, '0')}</span>
              </div>
            </td>
            <td className="px-6 py-4">
               <div className="flex flex-col">
                <span className="text-xs font-black text-slate-800">Party ID: {t.partyId}</span>
                <span className="text-[10px] font-bold text-slate-500 uppercase">{t.materialType}</span>
              </div>
            </td>
            <td className="px-6 py-4 font-bold text-xs text-slate-600">{t.truckNo || 'N/A'}</td>
            <td className="px-6 py-4 text-right text-xs font-bold">{t.quantity?.toFixed(2)} MT</td>
            <td className="px-6 py-4 text-right text-xs font-bold">{formatCurrency(t.rate || 0)}</td>
            <td className="px-6 py-4 text-right font-black text-indigo-600 text-sm">{formatCurrency(t.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const PurchaseTable: React.FC<{ transactions?: Transaction[], query: string }> = ({ transactions, query }) => {
  const data = transactions?.filter(t => t.type === 'Purchase' && (
     !query || 
     t.truckNo?.toLowerCase().includes(query.toLowerCase()) || 
     t.materialType?.toLowerCase().includes(query.toLowerCase()) ||
     t.description?.toLowerCase().includes(query.toLowerCase())
  ));

  return (
    <table className="w-full text-left border-collapse">
      <thead className="bg-slate-50/80 text-slate-500 text-[10px] font-black uppercase tracking-widest">
        <tr>
          <th className="px-6 py-4">Date / Bill</th>
          <th className="px-6 py-4">Supplier / Item</th>
          <th className="px-6 py-4 text-right">Quantity</th>
          <th className="px-6 py-4 text-right">Net Amount</th>
          <th className="px-6 py-4 text-right">Status</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50">
        {data?.map(t => (
          <tr key={t.id} className="hover:bg-slate-50 transition-colors">
            <td className="px-6 py-4 text-xs font-bold text-slate-600">{formatDate(t.date)}</td>
            <td className="px-6 py-4">
               <div className="flex flex-col">
                <span className="text-xs font-black text-slate-800">PID: {t.partyId}</span>
                <span className="text-[10px] font-bold text-slate-500 uppercase">{t.materialType}</span>
              </div>
            </td>
            <td className="px-6 py-4 text-right text-xs font-bold">{t.quantity?.toFixed(2)}</td>
            <td className="px-6 py-4 text-right font-black text-rose-600">{formatCurrency(t.amount)}</td>
            <td className="px-6 py-4 text-right">
              <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-600 text-[9px] font-black uppercase tracking-tighter">Completed</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const ExpensesTable: React.FC<{ transactions?: Transaction[], query: string }> = ({ transactions, query }) => {
  const data = transactions?.filter(t => (t.type === 'Expense' || t.category?.toLowerCase().includes('expense')) && (
     !query || 
     t.description?.toLowerCase().includes(query.toLowerCase()) || 
     t.category?.toLowerCase().includes(query.toLowerCase())
  ));

  return (
    <table className="w-full text-left border-collapse">
      <thead className="bg-slate-50/80 text-slate-500 text-[10px] font-black uppercase tracking-widest">
        <tr>
          <th className="px-6 py-4">Date</th>
          <th className="px-6 py-4">Category / Description</th>
          <th className="px-6 py-4">Method</th>
          <th className="px-6 py-4 text-right">Amount</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50">
        {data?.map(t => (
          <tr key={t.id} className="hover:bg-slate-50 transition-colors text-xs">
            <td className="px-6 py-4 text-slate-500 font-medium">{formatDate(t.date)}</td>
            <td className="px-6 py-4">
               <div className="flex flex-col">
                <span className="font-black text-slate-800 uppercase tracking-tighter text-[10px]">{t.category}</span>
                <span className="font-bold text-slate-500 mt-0.5">{t.description || 'No remarks'}</span>
              </div>
            </td>
            <td className="px-6 py-4 font-bold text-slate-400">{t.paymentMethod}</td>
            <td className="px-6 py-4 text-right font-black text-rose-600">{formatCurrency(t.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const VehicleTable: React.FC = () => {
  const trucks = useLiveQuery(() => db.transactions.toArray());
  const vehicleStats = useMemo(() => {
    if (!trucks) return [];
    const groups: Record<string, any> = {};
    trucks.forEach(t => {
      if (!t.truckNo) return;
      if (!groups[t.truckNo]) groups[t.truckNo] = { no: t.truckNo, trips: 0, revenue: 0, diesel: 0 };
      groups[t.truckNo].trips++;
      if (t.type === 'Sale') groups[t.truckNo].revenue += t.amount;
      if (t.category === 'Diesel Expense') groups[t.truckNo].diesel += t.amount;
    });
    return Object.values(groups);
  }, [trucks]);

  return (
    <table className="w-full text-left border-collapse">
       <thead className="bg-slate-50/80 text-slate-500 text-[10px] font-black uppercase tracking-widest">
        <tr>
          <th className="px-6 py-4">Vehicle No</th>
          <th className="px-6 py-4 text-right">Trips</th>
          <th className="px-6 py-4 text-right">Gross Revenue</th>
          <th className="px-6 py-4 text-right">Estimated Profit</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50 text-sm">
        {vehicleStats.map(v => (
          <tr key={v.no} className="hover:bg-slate-50">
            <td className="px-6 py-4 font-black">{v.no}</td>
            <td className="px-6 py-4 text-right font-bold">{v.trips}</td>
            <td className="px-6 py-4 text-right font-black text-indigo-600">{formatCurrency(v.revenue)}</td>
            <td className="px-6 py-4 text-right font-black text-emerald-600">{formatCurrency(v.revenue - v.diesel)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
const PaymentsTable: React.FC<{ transactions?: Transaction[], parties?: Party[], query: string }> = ({ transactions, parties, query }) => {
  const data = transactions?.filter(t => (t.type === 'Payment' || t.type === 'Receipt') && (
     !query || 
     t.description?.toLowerCase().includes(query.toLowerCase()) ||
     t.refNo?.toLowerCase().includes(query.toLowerCase())
  ));

  return (
    <table className="w-full text-left border-collapse">
      <thead className="bg-slate-50/80 text-slate-500 text-[10px] font-black uppercase tracking-widest">
        <tr>
          <th className="px-6 py-4">Date / Voucher</th>
          <th className="px-6 py-4">Party / Purpose</th>
          <th className="px-6 py-4">Method / Ref</th>
          <th className="px-6 py-4 text-right">Debit</th>
          <th className="px-6 py-4 text-right">Credit</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50">
        {data?.map(t => (
          <tr key={t.id} className="hover:bg-slate-50 transition-colors">
            <td className="px-6 py-4 text-xs font-bold text-slate-600">{formatDate(t.date)}</td>
            <td className="px-6 py-4">
               <div className="flex flex-col">
                <span className="text-xs font-black text-slate-800">{parties?.find(p => p.id === t.partyId)?.name || 'Self'}</span>
                <span className="text-[10px] font-bold text-slate-500 uppercase">{t.category}</span>
              </div>
            </td>
            <td className="px-6 py-4">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-600">{t.paymentMethod}</span>
                <span className="text-[10px] font-medium text-slate-400 uppercase">{t.refNo || 'N/A'}</span>
              </div>
            </td>
            <td className="px-6 py-4 text-right font-black text-rose-600">{t.type === 'Payment' ? formatCurrency(t.amount) : '-'}</td>
            <td className="px-6 py-4 text-right font-black text-emerald-600">{t.type === 'Receipt' ? formatCurrency(t.amount) : '-'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const DieselReportTable: React.FC<{ query: string, dateRange: { start: number, end: number } }> = ({ query, dateRange }) => {
  const issues = useLiveQuery(() => db.dieselIssues.where('date').between(dateRange.start, dateRange.end).toArray(), [dateRange]);
  const sales = useLiveQuery(() => db.dieselSales.where('date').between(dateRange.start, dateRange.end).toArray(), [dateRange]);
  const purchases = useLiveQuery(() => db.dieselPurchases.where('date').between(dateRange.start, dateRange.end).toArray(), [dateRange]);

  return (
    <div className="p-6 space-y-8">
      {/* Issues Table */}
      <div>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Internal Consumption (Issues)</p>
        <table className="w-full text-left border-collapse border border-slate-100 rounded-2xl overflow-hidden">
          <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest">
            <tr>
              <th className="px-6 py-3">Date</th>
              <th className="px-6 py-3">Vehicle / Machine</th>
              <th className="px-6 py-3">Purpose</th>
              <th className="px-6 py-3 text-right">Liters</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 text-xs">
            {issues?.map(i => (
              <tr key={i.id}>
                <td className="px-6 py-3 text-slate-500">{formatDate(i.date)}</td>
                <td className="px-6 py-3 font-bold">{i.vehicleNo}</td>
                <td className="px-6 py-3">{i.purpose}</td>
                <td className="px-6 py-3 text-right font-black">{i.quantity} L</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Sales Table */}
      <div>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Diesel Sales (Commercial)</p>
        <table className="w-full text-left border-collapse border border-slate-100 rounded-2xl overflow-hidden">
          <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest">
            <tr>
              <th className="px-6 py-3">Date</th>
              <th className="px-6 py-3">Customer Vehicle</th>
              <th className="px-6 py-3 text-right">Qty</th>
              <th className="px-6 py-3 text-right">Net Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 text-xs">
            {sales?.map(s => (
              <tr key={s.id}>
                <td className="px-6 py-3 text-slate-500">{formatDate(s.date)}</td>
                <td className="px-6 py-3 font-bold">{s.vehicleNo}</td>
                <td className="px-6 py-3 text-right">{s.quantity} L</td>
                <td className="px-6 py-3 text-right font-black text-emerald-600">{formatCurrency(s.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const StockTable: React.FC = () => {
  const items = useLiveQuery(() => db.items.toArray());

  return (
    <div className="p-6">
       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
         {items?.filter(it => it.category === 'Material').map(it => (
            <div key={it.id} className="bg-slate-50 p-4 rounded-2xl border border-slate-100 shadow-inner">
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{it.name}</p>
               <h4 className={cn("text-xl font-black mt-1", it.currentStock < it.minStockLevel ? "text-rose-600" : "text-indigo-600")}>
                 {it.currentStock.toLocaleString()} {it.unit}
               </h4>
               <p className="text-[9px] font-bold text-slate-500 uppercase mt-1">Value: {formatCurrency(it.currentStock * it.purchaseRate)}</p>
            </div>
         ))}
       </div>

       <table className="w-full text-left border-collapse">
        <thead className="bg-slate-50/80 text-slate-500 text-[10px] font-black uppercase tracking-widest">
          <tr>
            <th className="px-6 py-4">Item Name</th>
            <th className="px-6 py-4">Category</th>
            <th className="px-6 py-4 text-right">Current Stock</th>
            <th className="px-6 py-4 text-right">Unit</th>
            <th className="px-6 py-4 text-right">Value (Basis Purchase)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {items?.map(it => (
            <tr key={it.id} className="hover:bg-slate-50 transition-colors">
              <td className="px-6 py-4 font-bold text-xs text-slate-800">{it.name}</td>
              <td className="px-6 py-4 font-bold text-[10px] text-slate-500 uppercase">{it.category}</td>
              <td className="px-6 py-4 text-right font-black text-xs">{it.currentStock.toLocaleString()}</td>
              <td className="px-6 py-4 text-right text-[10px] text-slate-400 font-bold uppercase">{it.unit}</td>
              <td className="px-6 py-4 text-right font-black text-indigo-600">{formatCurrency(it.currentStock * it.purchaseRate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const TransportTable: React.FC<{ transactions?: Transaction[], query: string }> = ({ transactions, query }) => {
  const data = transactions?.filter(t => t.category === 'Transport Cost' || t.hasTransport);
  return (
    <table className="w-full text-left border-collapse">
      <thead className="bg-slate-50/80 text-slate-500 text-[10px] font-black uppercase tracking-widest">
        <tr>
          <th className="px-6 py-4">Date / Trip</th>
          <th className="px-6 py-4">Vehicle / Transporter</th>
          <th className="px-6 py-4">Route / Material</th>
          <th className="px-6 py-4 text-right">Freight</th>
          <th className="px-6 py-4 text-right">Driver Comm.</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50">
        {data?.map(t => (
          <tr key={t.id} className="hover:bg-slate-50 transition-colors">
            <td className="px-6 py-4 text-xs font-bold text-slate-600">{formatDate(t.date)}</td>
            <td className="px-6 py-4 font-bold text-xs">{t.truckNo || 'N/A'}</td>
            <td className="px-6 py-3">{t.materialType}</td>
            <td className="px-6 py-3 text-right font-black text-indigo-600">{formatCurrency(t.transportAmount || 0)}</td>
            <td className="px-6 py-3 text-right font-bold text-amber-600">{formatCurrency(t.driverCommissionAmount || 0)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const PartyLedgerTable: React.FC<{ parties?: Party[], dateRange: { start: number, end: number } }> = ({ parties, dateRange }) => {
  const [selectedPartyId, setSelectedPartyId] = useState<number | null>(null);
  const ledger = useLiveQuery(async () => {
    if (!selectedPartyId) return [];
    return db.transactions.where('partyId').equals(selectedPartyId).toArray();
  }, [selectedPartyId]);

  return (
    <div className="p-6 flex flex-col md:flex-row gap-6">
       <div className="w-full md:w-64 space-y-2 border-r border-slate-100 pr-6">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Select Party</p>
          <div className="space-y-1 h-[600px] overflow-y-auto pr-2 scrollbar-hide">
            {parties?.map(p => (
              <button 
                key={p.id}
                onClick={() => setSelectedPartyId(p.id!)}
                className={cn(
                  "w-full text-left px-4 py-3 rounded-xl text-xs font-bold transition-all",
                  selectedPartyId === p.id ? "bg-slate-900 text-white shadow-lg" : "text-slate-600 hover:bg-slate-50"
                )}
              >
                {p.name}
              </button>
            ))}
          </div>
       </div>
       <div className="flex-1">
          {!selectedPartyId ? (
            <div className="h-full flex items-center justify-center text-slate-400 font-bold italic">Select a party to view their full ledger.</div>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest border-b border-slate-100">
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Type / Ref</th>
                  <th className="px-6 py-3 text-right">Debit</th>
                  <th className="px-6 py-3 text-right">Credit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-xs">
                {ledger?.map(l => (
                  <tr key={l.id}>
                    <td className="px-6 py-4 text-slate-500">{formatDate(l.date)}</td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-800">{l.type}</span>
                        <span className="text-[10px] text-slate-400 font-medium uppercase">{l.invoiceNo || l.category}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right font-bold text-rose-600">{(l.type === 'Sale' || l.type === 'Payment' || l.type === 'Service') ? formatCurrency(l.amount) : '-'}</td>
                    <td className="px-6 py-4 text-right font-bold text-emerald-600">{(l.type === 'Purchase' || l.type === 'Receipt') ? formatCurrency(l.amount) : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
       </div>
    </div>
  );
};

const GSTReportTable: React.FC<{ transactions?: Transaction[] }> = ({ transactions }) => {
  const data = transactions?.filter(t => t.gstAmount && t.gstAmount > 0);
  return (
    <table className="w-full text-left border-collapse">
       <thead className="bg-slate-50/80 text-slate-500 text-[10px] font-black uppercase tracking-widest">
        <tr>
          <th className="px-6 py-4">Date</th>
          <th className="px-6 py-4">Invoice #</th>
          <th className="px-6 py-4 text-right">Taxable Amt</th>
          <th className="px-6 py-4 text-right">GST (18% Avg)</th>
          <th className="px-6 py-4 text-right">Total</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50">
        {data?.map(t => (
          <tr key={t.id} className="hover:bg-slate-50 transition-colors">
            <td className="px-6 py-4 text-xs font-bold text-slate-600">{formatDate(t.date)}</td>
            <td className="px-6 py-4 font-black text-indigo-600 text-xs">#{t.invoiceNo || t.id}</td>
            <td className="px-6 py-4 text-right text-xs font-bold">{formatCurrency((t.amount || 0) - (t.gstAmount || 0))}</td>
            <td className="px-6 py-4 text-right text-xs font-black text-rose-600">{formatCurrency(t.gstAmount || 0)}</td>
            <td className="px-6 py-4 text-right font-black text-slate-900 text-sm">{formatCurrency(t.amount)}</td>
          </tr>
        ))}
        {data && data.length > 0 && (
           <tr className="bg-slate-900 text-white font-black">
              <td className="px-6 py-4" colSpan={2}>REPORT TOTALS</td>
              <td className="px-6 py-4 text-right">{formatCurrency(data.reduce((s, t) => s + (t.amount - (t.gstAmount || 0)), 0))}</td>
              <td className="px-6 py-4 text-right">{formatCurrency(data.reduce((s, t) => s + (t.gstAmount || 0), 0))}</td>
              <td className="px-6 py-4 text-right">{formatCurrency(data.reduce((s, t) => s + t.amount, 0))}</td>
           </tr>
        )}
      </tbody>
    </table>
  );
};

const ProfitLossView: React.FC<{ transactions?: Transaction[], expenses: number }> = ({ transactions, expenses }) => {
  const income = transactions?.filter(t => t.type === 'Sale').reduce((s, t) => s + t.amount, 0) || 0;
  const directCost = transactions?.filter(t => t.type === 'Purchase').reduce((s, t) => s + t.amount, 0) || 0;
  const grossProfit = income - directCost;
  const netProfit = grossProfit - expenses;

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8">
       <div className="text-center mb-12">
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Statement of Profit & Loss</h2>
          <p className="text-slate-500 font-bold uppercase text-[10px] tracking-[0.2em] mt-2">SR ACCOUNTS ERP GLOBAL ANALYTICS</p>
       </div>

       <div className="space-y-4">
          <div className="flex justify-between items-center p-6 bg-slate-50 rounded-2xl">
             <span className="text-sm font-black text-slate-900 uppercase">A. Total Operating Revenue (Sales)</span>
             <span className="text-xl font-black text-slate-900">{formatCurrency(income)}</span>
          </div>

          <div className="flex justify-between items-center p-6 bg-rose-50 rounded-2xl border border-rose-100">
             <span className="text-sm font-black text-rose-600 uppercase">B. Direct Material Purchases</span>
             <span className="text-xl font-black text-rose-600">{formatCurrency(directCost)}</span>
          </div>

          <div className="flex justify-between items-center p-6 bg-indigo-50 rounded-2xl border border-indigo-100">
             <span className="text-sm font-black text-indigo-700 uppercase tracking-widest">Gross Profit (A - B)</span>
             <span className="text-2xl font-black text-indigo-700">{formatCurrency(grossProfit)}</span>
          </div>

          <div className="flex justify-between items-center p-6 bg-orange-50 rounded-2xl border border-orange-100">
             <span className="text-sm font-black text-orange-600 uppercase">C. Operating Expenses (Diesel, Labour, etc)</span>
             <span className="text-xl font-black text-orange-600">{formatCurrency(expenses)}</span>
          </div>

          <div className={cn("flex justify-between items-center p-8 rounded-3xl shadow-xl transition-all", netProfit > 0 ? "bg-emerald-600 text-white" : "bg-rose-600 text-white")}>
             <div className="flex flex-col">
               <span className="text-[10px] font-black uppercase tracking-widest opacity-80">Final Bottom Line</span>
               <span className="text-lg font-black uppercase">{netProfit > 0 ? 'NET PROFIT' : 'NET LOSS'}</span>
             </div>
             <span className="text-4xl font-black">{formatCurrency(Math.abs(netProfit))}</span>
          </div>
       </div>

       <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-12">
          <div className="bg-white p-6 rounded-3xl border border-slate-200">
             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Revenue Breakdown</p>
             <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={[
                      { name: 'Income', value: income },
                      { name: 'Direct Cost', value: directCost },
                      { name: 'Expenses', value: expenses }
                    ]} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                       <Cell fill="#6366f1" />
                       <Cell fill="#f43f5e" />
                       <Cell fill="#f97316" />
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
             </div>
          </div>
          <div className="bg-white p-6 rounded-3xl border border-slate-200 flex items-center justify-center">
             <div className="text-center">
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Profitability Ratio</p>
               <p className="text-5xl font-black text-slate-900">{income > 0 ? ((netProfit / income) * 100).toFixed(1) : 0}%</p>
               <p className="text-xs font-bold text-slate-500 mt-2">Net Margin on Sales</p>
             </div>
          </div>
       </div>
    </div>
  );
};

const ProductionTable: React.FC<{ searchQuery: string }> = ({ searchQuery }) => {
  const productions = useLiveQuery(() => db.transactions.where('category').equals('Production').toArray());
  const filtered = productions?.filter(p => !searchQuery || p.materialType?.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <table className="w-full text-left border-collapse">
      <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest">
        <tr>
          <th className="px-6 py-4">Date</th>
          <th className="px-6 py-4">Machine / Plant</th>
          <th className="px-6 py-4">Material Produced</th>
          <th className="px-6 py-4 text-right">Quantity</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50 text-xs text-slate-600 font-bold">
        {filtered?.map(p => (
          <tr key={p.id}>
            <td className="px-6 py-4">{formatDate(p.date)}</td>
            <td className="px-6 py-4 text-slate-900 font-black uppercase text-[10px]">{p.description || 'Crusher Unit 1'}</td>
            <td className="px-6 py-4">{p.materialType}</td>
            <td className="px-6 py-4 text-right font-black text-indigo-600">{p.quantity} MT</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const WeightBridgeTable: React.FC<{ searchQuery: string }> = ({ searchQuery }) => {
  const data = useLiveQuery(() => db.transactions.where('category').equals('Weight Bridge').toArray());
  return (
    <table className="w-full text-left border-collapse">
       <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest text-xs">
        <tr>
          <th className="px-6 py-4">Slip #</th>
          <th className="px-6 py-4">Vehicle</th>
          <th className="px-6 py-4">Gross</th>
          <th className="px-6 py-4">Tare</th>
          <th className="px-6 py-4 text-right">Net Weight</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50 text-xs font-bold">
        {data?.map(w => (
          <tr key={w.id}>
            <td className="px-6 py-4 font-black">#{w.refNo || w.id}</td>
            <td className="px-6 py-4">{w.truckNo}</td>
            <td className="px-6 py-4">{(w.quantity || 0) + 15} MT</td>
            <td className="px-6 py-4">15 MT</td>
            <td className="px-6 py-4 text-right font-black text-indigo-600">{w.quantity} MT</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const MaintenanceTable: React.FC = () => {
  const maintenance = useLiveQuery(() => db.transactions.where('category').equals('Machine Maintenance').toArray());
  return (
    <table className="w-full text-left border-collapse">
       <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest text-xs">
        <tr>
          <th className="px-6 py-4">Date</th>
          <th className="px-6 py-4">Machine / Equipment</th>
          <th className="px-6 py-4">Spare Parts / Service</th>
          <th className="px-6 py-4 text-right">Cost</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50 text-xs font-bold">
        {maintenance?.map(m => (
          <tr key={m.id}>
            <td className="px-6 py-4">{formatDate(m.date)}</td>
            <td className="px-6 py-4 font-black">{m.truckNo || 'Crusher Plant'}</td>
            <td className="px-6 py-4 text-slate-500">{m.description}</td>
            <td className="px-6 py-4 text-right font-black text-rose-600">{formatCurrency(m.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const DueTable: React.FC<{ parties?: Party[] }> = ({ parties }) => {
  const data = parties?.filter(p => p.currentBalance && p.currentBalance > 0);
  return (
    <table className="w-full text-left border-collapse">
       <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest text-xs">
        <tr>
          <th className="px-6 py-4">Party Name</th>
          <th className="px-6 py-4">Contact</th>
          <th className="px-6 py-4 text-right">Balance Due</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50 text-xs font-bold text-slate-600">
        {data?.map(p => (
          <tr key={p.id}>
            <td className="px-6 py-4 text-slate-900 font-black uppercase text-[10px]">{p.name}</td>
            <td className="px-6 py-4 font-mono">{p.phone}</td>
            <td className="px-6 py-4 text-right font-black text-rose-600">{formatCurrency(p.currentBalance)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const SalaryTable: React.FC<{ transactions?: Transaction[] }> = ({ transactions }) => {
  const data = transactions?.filter(t => t.category === 'Driver Salary' || t.category === 'Staff Salary');
  return (
    <table className="w-full text-left border-collapse">
       <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest text-xs">
        <tr>
          <th className="px-6 py-4">Date</th>
          <th className="px-6 py-4">Employee / Staff</th>
          <th className="px-6 py-4 text-right">Amount Paid</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50 text-xs font-bold">
        {data?.map(t => (
          <tr key={t.id}>
            <td className="px-6 py-4">{formatDate(t.date)}</td>
            <td className="px-6 py-4 font-black">{t.description || 'Employee Pay'}</td>
            <td className="px-6 py-4 text-right font-black text-indigo-600">{formatCurrency(t.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const BankReportTable: React.FC<{ banks?: any[], transactions?: Transaction[] }> = ({ banks, transactions }) => {
  return (
    <div className="p-6 space-y-8">
       <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {banks?.map(b => (
            <div key={b.id} className="bg-slate-50 p-6 rounded-3xl border border-slate-100 shadow-inner">
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{b.bankName}</p>
               <h3 className="text-2xl font-black text-slate-900 mt-1">{formatCurrency(b.balance)}</h3>
               <p className="text-[9px] font-bold text-slate-500 uppercase mt-1">A/C: {b.accountNo}</p>
            </div>
          ))}
       </div>

       <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest">
            <tr>
              <th className="px-6 py-4">Date</th>
              <th className="px-6 py-4">Description</th>
              <th className="px-6 py-4 text-right">Debit</th>
              <th className="px-6 py-4 text-right">Credit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 text-xs font-bold">
            {transactions?.filter(t => t.paymentMethod === 'Bank' || t.paymentMethod === 'Online').map(t => (
              <tr key={t.id}>
                <td className="px-6 py-4">{formatDate(t.date)}</td>
                <td className="px-6 py-4">{t.description}</td>
                <td className="px-6 py-4 text-right font-black text-rose-600">{t.type === 'Payment' || t.type === 'Purchase' || t.type === 'Expense' ? formatCurrency(t.amount) : '-'}</td>
                <td className="px-6 py-4 text-right font-black text-emerald-600">{t.type === 'Receipt' || t.type === 'Sale' ? formatCurrency(t.amount) : '-'}</td>
              </tr>
            ))}
          </tbody>
       </table>
    </div>
  );
};


