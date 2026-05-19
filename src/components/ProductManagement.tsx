import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  Trash2, 
  FileText, 
  LayoutDashboard, 
  Box, 
  ShoppingCart, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Cpu, 
  BarChart3, 
  History,
  AlertTriangle,
  Package,
  Filter,
  Download,
  Printer,
  Share2,
  ChevronRight,
  ChevronLeft,
  Calendar,
  MoreVertical,
  Edit2
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Modal } from './Modal';

// Types from db.ts
import type { 
  ExpenseProduct, 
  ExpenseProductPurchase, 
  ExpenseProductSale, 
  ExpenseMachineUsage,
  ExpenseProductPriceHistory,
  Party,
  Item
} from '../db';

const PRODUCT_CATEGORIES = [
  'Blasting Materials',
  'Crusher Materials',
  'Excavator Materials',
  'Machine Spare Parts',
  'Electrical Items',
  'Welding Materials',
  'Lubricants & Oil',
  'Tyres & Tools',
  'Safety Equipment',
  'Other Consumables'
];

const UNITS = ['Piece', 'Liter', 'Kg', 'Box', 'Set', 'Meter', 'Drum', 'Bag'];

export const ProductManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'master' | 'purchase' | 'sale' | 'issue' | 'stock' | 'ledger' | 'timeline' | 'reports'>('dashboard');

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'master', label: 'Product Master', icon: Box },
    { id: 'purchase', label: 'Purchases', icon: ShoppingCart },
    { id: 'sale', label: 'Sales', icon: ArrowUpRight },
    { id: 'issue', label: 'Machine Issue', icon: Cpu },
    { id: 'stock', label: 'Stock Manager', icon: Package },
    { id: 'ledger', label: 'Ledgers', icon: FileText },
    { id: 'timeline', label: 'Price History', icon: History },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
  ];

  return (
    <div className="space-y-6">
      {/* Scrollable Tabs */}
      <div className="flex bg-white/50 p-1.5 rounded-2xl border border-slate-200 shadow-sm overflow-x-auto no-scrollbar scroll-smooth">
        <div className="flex gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs uppercase tracking-widest whitespace-nowrap transition-all",
                activeTab === tab.id 
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" 
                  : "text-slate-500 hover:bg-slate-100"
              )}
            >
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
        {activeTab === 'dashboard' && <ProductDashboard />}
        {activeTab === 'master' && <ProductMaster />}
        {activeTab === 'purchase' && <ProductPurchases />}
        {activeTab === 'sale' && <ProductSales />}
        {activeTab === 'issue' && <MachineUsage />}
        {activeTab === 'stock' && <StockManager />}
        {activeTab === 'ledger' && <ProductLedgers />}
        {activeTab === 'timeline' && <PriceTimeline />}
        {activeTab === 'reports' && <ProductReports />}
      </div>
    </div>
  );
};

// ==========================================
// 1. DASHBOARD
// ==========================================
const ProductDashboard: React.FC = () => {
  const stock = useLiveQuery(() => db.expenseProducts.toArray());
  const todayPurchases = useLiveQuery(() => {
    const start = new Date().setHours(0,0,0,0);
    return db.expenseProductPurchases.where('date').aboveOrEqual(start).toArray();
  });
  const todayUsage = useLiveQuery(() => {
    const start = new Date().setHours(0,0,0,0);
    return db.expenseMachineUsage.where('date').aboveOrEqual(start).toArray();
  });

  const stats = [
    { 
      label: 'Total Products', 
      value: stock?.length || 0, 
      icon: Package, 
      color: 'text-indigo-600', 
      bg: 'bg-indigo-50',
      description: 'Active stock items' 
    },
    { 
      label: 'Low Stock Alerts', 
      value: stock?.filter(p => p.currentStock <= p.minStockAlert).length || 0, 
      icon: AlertTriangle, 
      color: 'text-amber-600', 
      bg: 'bg-amber-50',
      description: 'Items below threshold' 
    },
    { 
      label: "Today's Purchases", 
      value: formatCurrency(todayPurchases?.reduce((acc, p) => acc + p.totalAmount, 0) || 0), 
      icon: ShoppingCart, 
      color: 'text-emerald-600', 
      bg: 'bg-emerald-50',
      description: 'New inventory added' 
    },
    { 
      label: "Today's Usage", 
      value: todayUsage?.length || 0, 
      icon: Cpu, 
      color: 'text-rose-600', 
      bg: 'bg-rose-50',
      description: 'Machine issues logged' 
    }
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex items-start gap-4 hover:border-indigo-200 transition-all group">
            <div className={cn("p-4 rounded-2xl transition-transform group-hover:scale-110", stat.bg, stat.color)}>
              <stat.icon size={24} />
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-2">{stat.label}</p>
              <h3 className="text-xl font-black text-slate-800 tracking-tight">{stat.value}</h3>
              <p className="text-[10px] text-slate-400 font-bold mt-1 uppercase leading-none">{stat.description}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Low Stock Alerts Table */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-50 flex items-center justify-between">
             <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                   <AlertTriangle size={18} />
                </div>
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest">Low Stock Alerts</h3>
             </div>
             <span className="bg-amber-100 text-amber-700 text-[9px] font-black px-2 py-0.5 rounded-full uppercase">Action Needed</span>
          </div>
          <div className="p-0">
             <table className="w-full text-left">
                <thead>
                   <tr className="bg-slate-50/50 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                      <th className="px-5 py-3">Product</th>
                      <th className="px-5 py-3">Min Level</th>
                      <th className="px-5 py-3">Current</th>
                      <th className="px-5 py-3 text-right">Unit</th>
                   </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                   {stock?.filter(p => p.currentStock <= p.minStockAlert).slice(0, 5).map(p => (
                      <tr key={p.id} className="text-xs">
                         <td className="px-5 py-3">
                            <div className="flex flex-col">
                               <span className="font-bold text-slate-700">{p.name}</span>
                               <span className="text-[9px] text-slate-400 uppercase font-black">{p.category}</span>
                            </div>
                         </td>
                         <td className="px-5 py-3 font-bold text-slate-500">{p.minStockAlert}</td>
                         <td className="px-5 py-3 font-black text-rose-600">{p.currentStock}</td>
                         <td className="px-5 py-3 text-right text-slate-400">{p.unit}</td>
                      </tr>
                   ))}
                   {(!stock || stock.filter(p => p.currentStock <= p.minStockAlert).length === 0) && (
                      <tr>
                         <td colSpan={4} className="px-5 py-8 text-center text-slate-300 font-bold uppercase tracking-widest text-[10px]">No alerts found</td>
                      </tr>
                   )}
                </tbody>
             </table>
          </div>
        </div>

        {/* Recent Purchases */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-50 flex items-center justify-between">
             <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                   <ShoppingCart size={18} />
                </div>
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest">Recent Inbound</h3>
             </div>
          </div>
          <div className="p-0">
             {/* Feed or simple list */}
             <div className="p-5 space-y-4">
                {todayPurchases?.slice(0, 4).map(p => (
                   <div key={p.id} className="flex items-center justify-between group">
                      <div className="flex items-center gap-3">
                         <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-indigo-100 group-hover:text-indigo-600 transition-colors">
                            <Plus size={14} />
                         </div>
                         <div>
                            <p className="text-[10px] font-black text-slate-800 uppercase leading-none mb-1">Invoice #{p.invoiceNo}</p>
                            <p className="text-[9px] text-slate-400 font-bold uppercase">{formatDate(p.date)}</p>
                         </div>
                      </div>
                      <div className="text-right">
                         <p className="text-xs font-black text-slate-800">{formatCurrency(p.totalAmount)}</p>
                         <span className="text-[9px] text-emerald-500 font-black uppercase tracking-widest">Received</span>
                      </div>
                   </div>
                ))}
                {(!todayPurchases || todayPurchases.length === 0) && (
                   <div className="py-12 text-center text-slate-300 font-bold uppercase tracking-widest text-[10px]">No recent purchases</div>
                )}
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Placeholder components to be implemented later
// ==========================================
// 2. PRODUCT MASTER
// ==========================================
const ProductMaster: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [formData, setFormData] = useState<Partial<ExpenseProduct>>({
    name: '',
    code: '',
    category: PRODUCT_CATEGORIES[0],
    unit: UNITS[0],
    openingStock: 0,
    currentStock: 0,
    minStockAlert: 0,
    purchaseRate: 0,
    saleRate: 0,
    status: 'Active'
  });

  const products = useLiveQuery(() => {
    let collection = db.expenseProducts;
    if (categoryFilter) {
      return collection.where('category').equals(categoryFilter).toArray();
    }
    return collection.toArray();
  }, [categoryFilter]);

  const filteredProducts = useMemo(() => {
    if (!products) return [];
    return products.filter(p => 
      p.name.toLowerCase().includes(search.toLowerCase()) || 
      p.code.toLowerCase().includes(search.toLowerCase())
    );
  }, [products, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.code) return alert("Fill required fields");

    try {
      if (formData.id) {
         await db.expenseProducts.update(formData.id, formData);
      } else {
         await db.expenseProducts.add({
           ...formData as any,
           currentStock: formData.openingStock || 0
         });
      }
      setIsModalOpen(false);
      setFormData({
        name: '',
        code: '',
        category: PRODUCT_CATEGORIES[0],
        unit: UNITS[0],
        openingStock: 0,
        currentStock: 0,
        minStockAlert: 0,
        purchaseRate: 0,
        saleRate: 0,
        status: 'Active'
      });
    } catch (error: any) {
      console.error("Product Save Error:", error);
      alert("Error saving product: " + (error?.message || String(error)));
    }
  };

  const handleEdit = (p: ExpenseProduct) => {
    setFormData(p);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (confirm("Are you sure you want to delete this product? All history will be lost.")) {
      await db.expenseProducts.delete(id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-3xl border border-slate-100 shadow-sm">
         <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              type="text" 
              placeholder="Search product name or code..." 
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
         </div>
         <div className="flex items-center gap-2 w-full sm:w-auto">
            <select 
              className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black uppercase outline-none focus:ring-2 focus:ring-indigo-500"
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
            >
              <option value="">All Categories</option>
              {PRODUCT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <button 
              onClick={() => {
                setFormData({
                  name: '',
                  code: '',
                  category: PRODUCT_CATEGORIES[0],
                  unit: UNITS[0],
                  openingStock: 0,
                  currentStock: 0,
                  minStockAlert: 0,
                  purchaseRate: 0,
                  saleRate: 0,
                  status: 'Active'
                });
                setIsModalOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-indigo-200 transition-all active:scale-95 whitespace-nowrap"
            >
              <Plus size={16} />
              Add Product
            </button>
         </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
         <div className="overflow-x-auto">
            <table className="w-full text-left">
               <thead>
                  <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                     <th className="px-6 py-4">Product Details</th>
                     <th className="px-6 py-4">Category</th>
                     <th className="px-6 py-4 text-right">Current Stock</th>
                     <th className="px-6 py-4 text-right">Pricing</th>
                     <th className="px-6 py-4">Status</th>
                     <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-slate-50">
                  {filteredProducts.map(p => (
                     <tr key={p.id} className="hover:bg-slate-50/30 transition-colors group">
                        <td className="px-6 py-4">
                           <div className="flex flex-col">
                              <span className="font-bold text-slate-800">{p.name}</span>
                              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">CODE: {p.code}</span>
                           </div>
                        </td>
                        <td className="px-6 py-4">
                           <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-600 text-[10px] font-black uppercase tracking-tight">
                              {p.category}
                           </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                           <div className="flex flex-col items-end">
                              <span className={cn(
                                "font-black text-lg",
                                p.currentStock <= p.minStockAlert ? "text-rose-600" : "text-slate-800"
                              )}>
                                {p.currentStock}
                              </span>
                              <span className="text-[10px] text-slate-400 font-bold uppercase">{p.unit}</span>
                           </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                           <div className="flex flex-col items-end">
                              <span className="text-xs font-black text-slate-600">Buy: {formatCurrency(p.purchaseRate)}</span>
                              <span className="text-[10px] font-bold text-indigo-500">Sell: {formatCurrency(p.saleRate)}</span>
                           </div>
                        </td>
                        <td className="px-6 py-4">
                           <span className={cn(
                              "px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest",
                              p.status === 'Active' ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-400"
                           )}>
                              {p.status}
                           </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                           <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button 
                                onClick={() => handleEdit(p)}
                                className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                              >
                                 <Edit2 size={16} />
                              </button>
                              <button 
                                onClick={() => p.id && handleDelete(p.id)}
                                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                              >
                                 <Trash2 size={16} />
                              </button>
                           </div>
                        </td>
                     </tr>
                  ))}
                  {filteredProducts.length === 0 && (
                     <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-slate-300 font-bold uppercase tracking-widest text-[10px]">No products found</td>
                     </tr>
                  )}
               </tbody>
            </table>
         </div>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={formData.id ? "Edit Product" : "Register Product"}>
         <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Product Name</label>
                  <input 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    placeholder="e.g. Engine Oil 15W40"
                    value={formData.name}
                    onChange={e => setFormData({...formData, name: e.target.value})}
                  />
               </div>
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Product Code</label>
                  <input 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold uppercase"
                    placeholder="e.g. BR-OIL-001"
                    value={formData.code}
                    onChange={e => setFormData({...formData, code: e.target.value.toUpperCase()})}
                  />
               </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Category</label>
                  <select 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={formData.category}
                    onChange={e => setFormData({...formData, category: e.target.value})}
                  >
                    {PRODUCT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
               </div>
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Storage Location</label>
                  <input 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    placeholder="e.g. Rack A-12"
                    value={formData.location}
                    onChange={e => setFormData({...formData, location: e.target.value})}
                  />
               </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Unit</label>
                  <select 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={formData.unit}
                    onChange={e => setFormData({...formData, unit: e.target.value})}
                  >
                    {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
               </div>
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Opening Stock</label>
                  <input 
                    type="number"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={formData.openingStock}
                    onChange={e => setFormData({...formData, openingStock: Number(e.target.value)})}
                  />
               </div>
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Min Stock Alert</label>
                  <input 
                    type="number"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={formData.minStockAlert}
                    onChange={e => setFormData({...formData, minStockAlert: Number(e.target.value)})}
                  />
               </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Purchase Rate</label>
                  <input 
                    type="number"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={formData.purchaseRate}
                    onChange={e => setFormData({...formData, purchaseRate: Number(e.target.value)})}
                  />
               </div>
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Sale Rate</label>
                  <input 
                    type="number"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={formData.saleRate}
                    onChange={e => setFormData({...formData, saleRate: Number(e.target.value)})}
                  />
               </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
               <button 
                 type="button"
                 onClick={() => setIsModalOpen(false)}
                 className="px-6 py-2.5 bg-slate-100 text-slate-600 rounded-xl text-xs font-black uppercase tracking-widest"
               >
                 Cancel
               </button>
               <button 
                 type="submit"
                 className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-indigo-200"
               >
                 Save Product
               </button>
            </div>
         </form>
      </Modal>
    </div>
  );
};
// ==========================================
// 3. PRODUCT PURCHASES
// ==========================================
const ProductPurchases: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<ExpenseProductPurchase>>({
    date: Date.now(),
    invoiceNo: '',
    paymentStatus: 'Pending',
    quantity: 0,
    rate: 0,
    gstAmount: 0,
    transportCharge: 0,
    totalAmount: 0
  });

  const products = useLiveQuery(() => db.expenseProducts.where('status').equals('Active').toArray());
  const suppliers = useLiveQuery(() => db.parties.filter(p => !!p.isSupplier).toArray());
  const purchases = useLiveQuery(() => db.expenseProductPurchases.reverse().toArray());

  const calculateTotal = (qty: number, rate: number, gst: number, transport: number) => {
    return (qty * rate) + gst + transport;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.productId || !formData.partyId || !formData.quantity || !formData.rate) return alert("Fill required fields");

    // Robust date handling
    let transactionDate = Date.now();
    if (formData.date) {
      const d = new Date(formData.date).getTime();
      if (!isNaN(d)) transactionDate = d;
    }

    const totalAmount = calculateTotal(formData.quantity!, formData.rate!, formData.gstAmount || 0, formData.transportCharge || 0);

    try {
      await db.transaction('rw', [db.expenseProductPurchases, db.expenseProducts, db.transactions, db.expenseProductPriceHistory], async () => {
        // 1. Add Purchase Record
        await db.expenseProductPurchases.add({
          ...formData as any,
          totalAmount,
          date: transactionDate
        });

        // 2. Update Stock & Price
        const product = await db.expenseProducts.get(formData.productId!);
        if (product) {
          // Track Price History if changed
          if (product.purchaseRate !== formData.rate) {
            await db.expenseProductPriceHistory.add({
              date: Date.now(),
              productId: formData.productId!,
              oldPurchaseRate: product.purchaseRate,
              newPurchaseRate: formData.rate!,
              oldSaleRate: product.saleRate,
              newSaleRate: product.saleRate, // Sale rate not changed here
              partyName: suppliers?.find(s => s.id === formData.partyId)?.name || 'Unknown'
            });
          }

          await db.expenseProducts.update(formData.productId!, {
            currentStock: product.currentStock + formData.quantity!,
            purchaseRate: formData.rate // Update latest purchase rate
          });
        }

        // 3. Add to Transactions (Ledger)
        await db.transactions.add({
          date: transactionDate,
          partyId: formData.partyId,
          type: 'Purchase',
          category: 'Product',
          amount: totalAmount,
          description: `Product Purchase (INV: ${formData.invoiceNo}) - ${formData.quantity} Units`,
          paymentMethod: formData.paymentStatus === 'Pending' ? 'Credit' : 'Bank',
          refNo: formData.invoiceNo
        });
      });

      setIsModalOpen(false);
      setFormData({
        date: Date.now(),
        invoiceNo: '',
        paymentStatus: 'Pending',
        quantity: 0,
        rate: 0,
        gstAmount: 0,
        transportCharge: 0,
        totalAmount: 0
      });
    } catch (error) {
      console.error("Product Purchase Error:", error);
      alert("Error saving purchase. Check console for details.");
    }
  };

  const handleDelete = async (purchase: ExpenseProductPurchase) => {
    if (!confirm("Are you sure you want to delete this purchase record? Stock and balances will be reverted.")) return;

    try {
      await db.transaction('rw', [db.expenseProductPurchases, db.expenseProducts, db.transactions], async () => {
        // 1. Revert Stock
        const product = await db.expenseProducts.get(purchase.productId);
        if (product) {
          await db.expenseProducts.update(purchase.productId, {
            currentStock: Math.max(0, product.currentStock - purchase.quantity)
          });
        }

        // 2. Remove Transaction Log
        const linkedTx = await db.transactions
          .where('type').equals('Purchase')
          .and(t => t.category === 'Product' && t.refNo === purchase.invoiceNo && t.amount === purchase.totalAmount)
          .first();
        if (linkedTx) await db.transactions.delete(linkedTx.id!);

        // 3. Delete Purchase record
        await db.expenseProductPurchases.delete(purchase.id!);
      });
    } catch (error) {
      console.error("Delete Purchase Error:", error);
      alert("Error deleting purchase");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between bg-white p-4 rounded-3xl border border-slate-100 shadow-sm">
         <div>
            <h2 className="text-xs font-black text-slate-800 uppercase tracking-widest leading-none mb-1">Inventory Inbound</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase">Manage product purchases & supplier bills</p>
         </div>
         <button 
           onClick={() => setIsModalOpen(true)}
           className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-indigo-200"
         >
           <Plus size={18} />
           New Purchase
         </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
         <div className="overflow-x-auto">
            <table className="w-full text-left">
               <thead>
                  <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                     <th className="px-6 py-4">Date / Invoice</th>
                     <th className="px-6 py-4">Product</th>
                     <th className="px-6 py-4">Supplier</th>
                     <th className="px-6 py-4 text-right">Qty</th>
                     <th className="px-6 py-4 text-right">Rate</th>
                     <th className="px-6 py-4 text-right">Total</th>
                     <th className="px-6 py-4">Status</th>
                     <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-slate-50">
                  {purchases?.map(p => {
                    const product = products?.find(x => x.id === p.productId);
                    const supplier = suppliers?.find(s => s.id === p.partyId);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/30 transition-colors">
                        <td className="px-6 py-4">
                           <div className="flex flex-col">
                              <span className="font-bold text-slate-800">{formatDate(p.date)}</span>
                              <span className="text-[9px] font-black text-indigo-500 uppercase">#{p.invoiceNo}</span>
                           </div>
                        </td>
                        <td className="px-6 py-4">
                           <span className="text-xs font-bold text-slate-700">{product?.name || 'Unknown'}</span>
                        </td>
                        <td className="px-6 py-4">
                           <span className="text-xs font-medium text-slate-500">{supplier?.name || 'Unknown'}</span>
                        </td>
                        <td className="px-6 py-4 text-right font-black text-slate-800">{p.quantity}</td>
                        <td className="px-6 py-4 text-right text-slate-500 font-bold">{formatCurrency(p.rate)}</td>
                        <td className="px-6 py-4 text-right font-black text-indigo-600">{formatCurrency(p.totalAmount)}</td>
                        <td className="px-6 py-4">
                           <span className={cn(
                              "px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest",
                              p.paymentStatus === 'Paid' ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                           )}>
                              {p.paymentStatus}
                           </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                           <button 
                             onClick={() => p.id && handleDelete(p)}
                             className="p-2 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                           >
                              <Trash2 size={16} />
                           </button>
                        </td>
                      </tr>
                    );
                  })}
                  {(!purchases || purchases.length === 0) && (
                     <tr>
                        <td colSpan={9} className="px-6 py-12 text-center text-slate-300 font-bold uppercase tracking-widest text-[10px]">No purchases recorded</td>
                     </tr>
                  )}
               </tbody>
            </table>
         </div>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Record Purchase Entry">
         <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Purchase Date</label>
                  <input 
                    type="date"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={typeof formData.date === 'number' ? new Date(formData.date).toISOString().split('T')[0] : formData.date}
                    onChange={e => setFormData({...formData, date: e.target.value})}
                  />
               </div>
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Invoice Number</label>
                  <input 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    placeholder="e.g. GST-101"
                    value={formData.invoiceNo}
                    onChange={e => setFormData({...formData, invoiceNo: e.target.value})}
                  />
               </div>
            </div>

            <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-400 uppercase">Supplier</label>
               <select 
                 className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                 value={formData.partyId || ''}
                 onChange={e => setFormData({...formData, partyId: Number(e.target.value)})}
               >
                 <option value="">Select Supplier</option>
                 {suppliers?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
               </select>
            </div>

            <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-400 uppercase">Product</label>
               <select 
                 className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                 value={formData.productId || ''}
                 onChange={e => {
                    const pId = Number(e.target.value);
                    const prod = products?.find(p => p.id === pId);
                    setFormData({
                      ...formData, 
                      productId: pId,
                      rate: prod?.purchaseRate || 0
                    });
                 }}
               >
                 <option value="">Select Product</option>
                 {products?.map(p => <option key={p.id} value={p.id}>{p.name} ({p.category})</option>)}
               </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Quantity</label>
                  <input 
                    type="number"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={formData.quantity}
                    onChange={e => setFormData({...formData, quantity: Number(e.target.value)})}
                  />
               </div>
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Rate</label>
                  <input 
                    type="number"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={formData.rate}
                    onChange={e => setFormData({...formData, rate: Number(e.target.value)})}
                  />
               </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">GST Amount</label>
                  <input 
                    type="number"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={formData.gstAmount}
                    onChange={e => setFormData({...formData, gstAmount: Number(e.target.value)})}
                  />
               </div>
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Transport Charge</label>
                  <input 
                    type="number"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    value={formData.transportCharge}
                    onChange={e => setFormData({...formData, transportCharge: Number(e.target.value)})}
                  />
               </div>
            </div>

            <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100 flex items-center justify-between">
               <span className="text-xs font-black text-indigo-600 uppercase tracking-widest">Total Payable</span>
               <span className="text-xl font-black text-indigo-700">
                  {formatCurrency(calculateTotal(formData.quantity || 0, formData.rate || 0, formData.gstAmount || 0, formData.transportCharge || 0))}
               </span>
            </div>

            <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-400 uppercase">Payment Status</label>
               <div className="flex gap-2">
                  {['Paid', 'Pending'].map(status => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setFormData({...formData, paymentStatus: status as any})}
                      className={cn(
                        "flex-1 py-2.5 rounded-xl text-xs font-black uppercase transition-all",
                        formData.paymentStatus === status 
                          ? "bg-slate-800 text-white shadow-lg" 
                          : "bg-slate-100 text-slate-400 hover:bg-slate-200"
                      )}
                    >
                      {status}
                    </button>
                  ))}
               </div>
            </div>

            <button 
               type="submit"
               className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-indigo-200 active:scale-[0.98] transition-all"
            >
               Confirm Purchase
            </button>
         </form>
      </Modal>
    </div>
  );
};
// ==========================================
// 4. PRODUCT SALES
// ==========================================
const ProductSales: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<ExpenseProductSale>>({
    date: Date.now(),
    paymentStatus: 'Pending',
    quantity: 0,
    rate: 0,
    gstAmount: 0,
    totalAmount: 0
  });

  const products = useLiveQuery(() => db.expenseProducts.where('status').equals('Active').toArray());
  const customers = useLiveQuery(() => db.parties.filter(p => !!p.isCustomer).toArray());
  const sales = useLiveQuery(() => db.expenseProductSales.reverse().toArray());

  const calculateTotal = (qty: number, rate: number, gst: number) => {
    return (qty * rate) + gst;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.productId || !formData.partyId || !formData.quantity || !formData.rate) return alert("Fill required fields");

    const product = await db.expenseProducts.get(formData.productId);
    if (!product || product.currentStock < formData.quantity!) {
      return alert("Insufficient stock available!");
    }

    // Robust date handling
    let transactionDate = Date.now();
    if (formData.date) {
      const d = new Date(formData.date).getTime();
      if (!isNaN(d)) transactionDate = d;
    }

    const totalAmount = calculateTotal(formData.quantity!, formData.rate!, formData.gstAmount || 0);

    try {
      await db.transaction('rw', [db.expenseProductSales, db.expenseProducts, db.transactions], async () => {
        // 1. Add Sale Record
        await db.expenseProductSales.add({
          ...formData as any,
          totalAmount,
          date: transactionDate
        });

        // 2. Update Stock
        await db.expenseProducts.update(formData.productId!, {
          currentStock: product.currentStock - formData.quantity!
        });

        // 3. Add to Transactions (Ledger)
        await db.transactions.add({
          date: transactionDate,
          partyId: formData.partyId,
          type: 'Sale',
          category: 'Product',
          amount: totalAmount,
          description: `Product Sale - ${formData.quantity} Units`,
          paymentMethod: formData.paymentStatus === 'Pending' ? 'Credit' : 'Cash'
        });
      });

      setIsModalOpen(false);
      setFormData({
        date: Date.now(),
        paymentStatus: 'Pending',
        quantity: 0,
        rate: 0,
        gstAmount: 0,
        totalAmount: 0
      });
    } catch (error) {
      console.error("Product Sale Error:", error);
      alert("Error saving sale. Check console for details.");
    }
  };

  const handleDelete = async (sale: ExpenseProductSale) => {
    if (!confirm("Are you sure you want to delete this sale record? Stock and balances will be restored.")) return;

    try {
      await db.transaction('rw', [db.expenseProductSales, db.expenseProducts, db.transactions], async () => {
        // 1. Revert Stock
        const product = await db.expenseProducts.get(sale.productId);
        if (product) {
          await db.expenseProducts.update(sale.productId, {
            currentStock: product.currentStock + sale.quantity
          });
        }

        // 2. Remove Transaction Log (find by category, amount and date approx)
        const linkedTx = await db.transactions
          .where('type').equals('Sale')
          .and(t => t.category === 'Product' && t.amount === sale.totalAmount && Math.abs((t.date || 0) - (sale.date || 0)) < 1000)
          .first();
        if (linkedTx) await db.transactions.delete(linkedTx.id!);

        // 3. Delete Sale record
        await db.expenseProductSales.delete(sale.id!);
      });
    } catch (error) {
      console.error("Delete Sale Error:", error);
      alert("Error deleting sale");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between bg-white p-4 rounded-3xl border border-slate-100 shadow-sm">
         <div>
            <h2 className="text-xs font-black text-slate-800 uppercase tracking-widest leading-none mb-1">Outbound Master</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase">Product sales to external parties</p>
         </div>
         <button 
           onClick={() => setIsModalOpen(true)}
           className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-blue-200"
         >
           <Plus size={18} />
           New Sale
         </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
         <div className="overflow-x-auto">
            <table className="w-full text-left">
               <thead>
                  <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                     <th className="px-6 py-4">Date</th>
                     <th className="px-6 py-4">Product</th>
                     <th className="px-6 py-4">Customer</th>
                     <th className="px-6 py-4 text-right">Qty</th>
                     <th className="px-6 py-4 text-right">Rate</th>
                     <th className="px-6 py-4 text-right">Total</th>
                     <th className="px-6 py-4">Status</th>
                     <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-slate-50">
                  {sales?.map(s => {
                    const product = products?.find(x => x.id === s.productId);
                    const customer = customers?.find(c => c.id === s.partyId);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/30 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-800">{formatDate(s.date)}</td>
                        <td className="px-6 py-4 text-xs font-bold text-slate-700">{product?.name || 'Unknown'}</td>
                        <td className="px-6 py-4 text-xs text-slate-500">{customer?.name || 'Unknown'}</td>
                        <td className="px-6 py-4 text-right font-black text-slate-800">{s.quantity}</td>
                        <td className="px-6 py-4 text-right text-slate-500 font-bold">{formatCurrency(s.rate)}</td>
                        <td className="px-6 py-4 text-right font-black text-blue-600">{formatCurrency(s.totalAmount)}</td>
                        <td className="px-6 py-4">
                           <span className={cn(
                              "px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest",
                              s.paymentStatus === 'Paid' ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                           )}>
                              {s.paymentStatus}
                           </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                           <button 
                             onClick={() => s.id && handleDelete(s)}
                             className="p-2 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                           >
                              <Trash2 size={16} />
                           </button>
                        </td>
                      </tr>
                    );
                  })}
                  {(!sales || sales.length === 0) && (
                     <tr>
                        <td colSpan={8} className="px-6 py-12 text-center text-slate-300 font-bold uppercase tracking-widest text-[10px]">No sales recorded</td>
                     </tr>
                  )}
               </tbody>
            </table>
         </div>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="New Product Sale">
         <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Sale Date</label>
                  <input 
                    type="date"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                    value={typeof formData.date === 'number' ? new Date(formData.date).toISOString().split('T')[0] : formData.date}
                    onChange={e => setFormData({...formData, date: e.target.value})}
                  />
               </div>
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Customer</label>
                  <select 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                    value={formData.partyId || ''}
                    onChange={e => setFormData({...formData, partyId: Number(e.target.value)})}
                  >
                    <option value="">Select Customer</option>
                    {customers?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
               </div>
            </div>

            <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-400 uppercase">Product</label>
               <select 
                 className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                 value={formData.productId || ''}
                 onChange={e => {
                    const pId = Number(e.target.value);
                    const prod = products?.find(p => p.id === pId);
                    setFormData({
                      ...formData, 
                      productId: pId,
                      rate: prod?.saleRate || 0
                    });
                 }}
               >
                 <option value="">Select Product</option>
                 {products?.map(p => (
                    <option key={p.id} value={p.id}>{p.name} (Stock: {p.currentStock} {p.unit})</option>
                 ))}
               </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Quantity</label>
                  <input 
                    type="number"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                    value={formData.quantity}
                    onChange={e => setFormData({...formData, quantity: Number(e.target.value)})}
                  />
               </div>
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Rate</label>
                  <input 
                    type="number"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                    value={formData.rate}
                    onChange={e => setFormData({...formData, rate: Number(e.target.value)})}
                  />
               </div>
            </div>

            <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-400 uppercase">GST Amount</label>
               <input 
                 type="number"
                 className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                 value={formData.gstAmount}
                 onChange={e => setFormData({...formData, gstAmount: Number(e.target.value)})}
               />
            </div>

            <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 flex items-center justify-between">
               <span className="text-xs font-black text-blue-600 uppercase tracking-widest">Grand Total</span>
               <span className="text-xl font-black text-blue-700">
                  {formatCurrency(calculateTotal(formData.quantity || 0, formData.rate || 0, formData.gstAmount || 0))}
               </span>
            </div>

            <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-400 uppercase">Payment Status</label>
               <div className="flex gap-2">
                  {['Paid', 'Pending'].map(status => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setFormData({...formData, paymentStatus: status as any})}
                      className={cn(
                        "flex-1 py-2.5 rounded-xl text-xs font-black uppercase transition-all",
                        formData.paymentStatus === status 
                          ? "bg-slate-800 text-white shadow-lg" 
                          : "bg-slate-100 text-slate-400 hover:bg-slate-200"
                      )}
                    >
                      {status}
                    </button>
                  ))}
               </div>
            </div>

            <button 
               type="submit"
               className="w-full py-4 bg-blue-600 text-white rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-blue-200 active:scale-[0.98] transition-all"
            >
               Complete Sale
            </button>
         </form>
      </Modal>
    </div>
  );
};
// ==========================================
// 5. MACHINE USAGE (ISSUE SYSTEM)
// ==========================================
const MachineUsage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<ExpenseMachineUsage>>({
    date: Date.now(),
    quantity: 0,
    operatorName: '',
    purpose: '',
    remarks: ''
  });

  const products = useLiveQuery(() => db.expenseProducts.where('status').equals('Active').toArray());
  const machines = useLiveQuery(() => db.items.filter(i => !!i.isServiceItem).toArray());
  const usage = useLiveQuery(() => db.expenseMachineUsage.reverse().toArray());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.productId || !formData.machineId || !formData.quantity) return alert("Fill required fields");

    const product = await db.expenseProducts.get(formData.productId);
    if (!product || product.currentStock < formData.quantity!) {
      return alert("Insufficient stock available!");
    }

    // Robust date handling
    let transactionDate = Date.now();
    if (formData.date) {
      const d = new Date(formData.date).getTime();
      if (!isNaN(d)) transactionDate = d;
    }

    try {
      await db.transaction('rw', [db.expenseMachineUsage, db.expenseProducts], async () => {
        // 1. Add Usage Record
        await db.expenseMachineUsage.add({
          ...formData as any,
          date: transactionDate
        });

        // 2. Update Stock
        await db.expenseProducts.update(formData.productId!, {
          currentStock: product.currentStock - formData.quantity!
        });
      });

      setIsModalOpen(false);
      setFormData({
        date: Date.now(),
        quantity: 0,
        operatorName: '',
        purpose: '',
        remarks: ''
      });
    } catch (error) {
      console.error("Machine Usage Error:", error);
      alert("Error logging usage. Check console for details.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between bg-white p-4 rounded-3xl border border-slate-100 shadow-sm">
         <div>
            <h2 className="text-xs font-black text-slate-800 uppercase tracking-widest leading-none mb-1">Machine Issues</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase">Material consumption by site machines</p>
         </div>
         <button 
           onClick={() => setIsModalOpen(true)}
           className="flex items-center gap-2 px-5 py-2.5 bg-rose-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-rose-200"
         >
           <Plus size={18} />
           Issue Material
         </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
         <div className="overflow-x-auto">
            <table className="w-full text-left">
               <thead>
                  <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                     <th className="px-6 py-4">Date</th>
                     <th className="px-6 py-4">Machine</th>
                     <th className="px-6 py-4">Product issued</th>
                      <th className="px-6 py-4 text-right">Qty</th>
                     <th className="px-6 py-4">Operator / Purpose</th>
                     <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-slate-50">
                  {usage?.map(u => {
                    const product = products?.find(x => x.id === u.productId);
                    const machine = machines?.find(m => m.id === u.machineId);
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/30 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-800">{formatDate(u.date)}</td>
                        <td className="px-6 py-4">
                           <div className="flex flex-col">
                              <span className="text-xs font-black text-slate-700 uppercase">{machine?.name || 'Unknown'}</span>
                              <span className="text-[9px] text-slate-400 font-bold uppercase">{machine?.code}</span>
                           </div>
                        </td>
                        <td className="px-6 py-4 text-xs font-bold text-slate-700">{product?.name || 'Unknown'}</td>
                        <td className="px-6 py-4 text-right font-black text-rose-600">{u.quantity} {product?.unit}</td>
                        <td className="px-6 py-4">
                           <div className="flex flex-col">
                              <span className="text-[10px] font-black text-slate-500 uppercase">{u.operatorName || 'N/A'}</span>
                              <span className="text-[9px] text-slate-400 italic">"{u.purpose || 'No purpose'}"</span>
                           </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                           <button 
                             onClick={async () => {
                               if (!confirm("Are you sure? This will revert stock.")) return;
                               await db.transaction('rw', [db.expenseMachineUsage, db.expenseProducts], async () => {
                                 // Revert Stock
                                 const prod = await db.expenseProducts.get(u.productId);
                                 if (prod) {
                                   await db.expenseProducts.update(prod.id!, {
                                     currentStock: prod.currentStock + u.quantity
                                   });
                                 }
                                 await db.expenseMachineUsage.delete(u.id!);
                               });
                             }}
                             className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                           >
                             <Trash2 size={14} />
                           </button>
                        </td>
                      </tr>
                    );
                  })}
                  {(!usage || usage.length === 0) && (
                     <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-slate-300 font-bold uppercase tracking-widest text-[10px]">No issues logged</td>
                     </tr>
                  )}
               </tbody>
            </table>
         </div>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Issue Material to Machine">
         <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Issue Date</label>
                  <input 
                    type="date"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500 font-bold"
                    value={typeof formData.date === 'number' ? new Date(formData.date).toISOString().split('T')[0] : formData.date}
                    onChange={e => setFormData({...formData, date: e.target.value})}
                  />
               </div>
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Target Machine</label>
                  <select 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500 font-bold"
                    value={formData.machineId || ''}
                    onChange={e => setFormData({...formData, machineId: Number(e.target.value)})}
                  >
                    <option value="">Select Machine</option>
                    {machines?.map(m => <option key={m.id} value={m.id}>{m.name} ({m.code})</option>)}
                  </select>
               </div>
            </div>

            <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-400 uppercase">Material / Product</label>
               <select 
                 className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500 font-bold"
                 value={formData.productId || ''}
                 onChange={e => setFormData({...formData, productId: Number(e.target.value)})}
               >
                 <option value="">Select Material</option>
                 {products?.map(p => (
                    <option key={p.id} value={p.id}>{p.name} (Available: {p.currentStock} {p.unit})</option>
                 ))}
               </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Quantity Issued</label>
                  <input 
                    type="number"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500 font-bold"
                    value={formData.quantity}
                    onChange={e => setFormData({...formData, quantity: Number(e.target.value)})}
                  />
               </div>
               <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Operator Name</label>
                  <input 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500 font-bold"
                    placeholder="Operator name"
                    value={formData.operatorName}
                    onChange={e => setFormData({...formData, operatorName: e.target.value})}
                  />
               </div>
            </div>

            <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-400 uppercase">Usage Purpose</label>
               <input 
                 className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500 font-bold"
                 placeholder="e.g. Regular maintenance, breakdown fix"
                 value={formData.purpose}
                 onChange={e => setFormData({...formData, purpose: e.target.value})}
               />
            </div>

            <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-400 uppercase">Remarks (Optional)</label>
               <textarea 
                 className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500 font-bold min-h-[80px]"
                 placeholder="Additional notes..."
                 value={formData.remarks}
                 onChange={e => setFormData({...formData, remarks: e.target.value})}
               />
            </div>

            <button 
               type="submit"
               className="w-full py-4 bg-rose-600 text-white rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-rose-200 active:scale-[0.98] transition-all"
            >
               Confirm Issue
            </button>
         </form>
      </Modal>
    </div>
  );
};
// ==========================================
// 6. STOCK MANAGEMENT
// ==========================================
const StockManager: React.FC = () => {
  const products = useLiveQuery(() => db.expenseProducts.toArray());
  const [filter, setFilter] = useState('');

  const stats = useMemo(() => {
    if (!products) return { totalVal: 0, items: 0, low: 0 };
    return {
      totalVal: products.reduce((acc, p) => acc + (p.currentStock * p.purchaseRate), 0),
      items: products.length,
      low: products.filter(p => p.currentStock <= p.minStockAlert).length
    };
  }, [products]);

  const filtered = useMemo(() => {
    if (!products) return [];
    return products.filter(p => p.name.toLowerCase().includes(filter.toLowerCase()) || p.category.toLowerCase().includes(filter.toLowerCase()));
  }, [products, filter]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
         <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-2">Inventory Value</p>
            <h3 className="text-xl font-black text-slate-800">{formatCurrency(stats.totalVal)}</h3>
         </div>
         <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-2">Total Categories</p>
            <h3 className="text-xl font-black text-slate-800">{stats.items} Items</h3>
         </div>
         <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm border-l-4 border-l-rose-500">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-2">Low Stock Items</p>
            <h3 className="text-xl font-black text-rose-600 font-bold">{stats.low} Alerts</h3>
         </div>
      </div>

      <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
         <Search className="text-slate-400" size={18} />
         <input 
           type="text" 
           placeholder="Search product or category..." 
           className="w-full bg-transparent border-none outline-none font-bold text-xs"
           value={filter}
           onChange={e => setFilter(e.target.value)}
         />
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
         <table className="w-full text-left">
            <thead>
               <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                  <th className="px-6 py-4">Product Info</th>
                  <th className="px-6 py-4 text-right">In Stock</th>
                  <th className="px-6 py-4 text-right">Unit Price</th>
                  <th className="px-6 py-4 text-right">Total Value</th>
                  <th className="px-6 py-4">Status</th>
               </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
               {filtered.map(p => (
                  <tr key={p.id} className="text-xs">
                     <td className="px-6 py-4">
                        <div className="flex flex-col">
                           <span className="font-bold text-slate-800">{p.name}</span>
                           <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{p.category}</span>
                        </div>
                     </td>
                     <td className="px-6 py-4 text-right font-black">
                        <span className={cn(p.currentStock <= p.minStockAlert ? "text-rose-600" : "text-slate-700")}>
                           {p.currentStock} {p.unit}
                        </span>
                     </td>
                     <td className="px-6 py-4 text-right font-bold text-slate-500">{formatCurrency(p.purchaseRate)}</td>
                     <td className="px-6 py-4 text-right font-black text-slate-800">{formatCurrency(p.currentStock * p.purchaseRate)}</td>
                     <td className="px-6 py-4">
                        {p.currentStock <= p.minStockAlert ? (
                           <span className="flex items-center gap-1 text-rose-500 font-bold uppercase text-[9px]">
                              <AlertTriangle size={12} />
                              Reorder
                           </span>
                        ) : (
                           <span className="text-emerald-500 font-bold uppercase text-[9px]">Safe</span>
                        )}
                     </td>
                  </tr>
               ))}
            </tbody>
         </table>
      </div>
    </div>
  );
};

// ==========================================
// 7. PRODUCT LEDGERS
// ==========================================
const ProductLedgers: React.FC = () => {
  const [selectedParty, setSelectedParty] = useState<number | 'all'>('all');
  const parties = useLiveQuery(() => db.parties.toArray());
  
  const transactions = useLiveQuery(() => {
    let collection = db.transactions.where('category').equals('Product');
    if (selectedParty !== 'all') {
      return collection.and(t => t.partyId === selectedParty).reverse().toArray();
    }
    return collection.reverse().toArray();
  }, [selectedParty]);

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
         <div>
            <h2 className="text-xs font-black text-slate-800 uppercase tracking-widest leading-none mb-1">Financial Reconciliation</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase">Product-specific accounts & outstanding</p>
         </div>
         <select 
           className="w-full sm:w-64 px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black uppercase outline-none focus:ring-2 focus:ring-indigo-500"
           value={selectedParty}
           onChange={e => setSelectedParty(e.target.value === 'all' ? 'all' : Number(e.target.value))}
         >
           <option value="all">All Parties</option>
           {parties?.map(p => <option key={p.id} value={p.id}>{p.name} ({p.isSupplier ? 'Supplier' : 'Customer'})</option>)}
         </select>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
         <table className="w-full text-left">
            <thead>
               <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Party</th>
                  <th className="px-6 py-4">Description</th>
                  <th className="px-6 py-4 text-right">Debit (Sale)</th>
                  <th className="px-6 py-4 text-right">Credit (Pur)</th>
                  <th className="px-6 py-4 text-right">Method</th>
               </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
               {transactions?.map(t => {
                  const party = parties?.find(p => p.id === t.partyId);
                  return (
                    <tr key={t.id} className="text-xs hover:bg-slate-50/50 transition-colors">
                       <td className="px-6 py-4 font-bold text-slate-500">{formatDate(t.date)}</td>
                       <td className="px-6 py-4">
                          <span className="font-bold text-slate-800">{party?.name || 'Unknown'}</span>
                       </td>
                       <td className="px-6 py-4 text-slate-500 font-medium">{t.description}</td>
                       <td className="px-6 py-4 text-right font-bold text-rose-600">
                          {t.type === 'Sale' ? formatCurrency(t.amount) : '-'}
                       </td>
                       <td className="px-6 py-4 text-right font-bold text-emerald-600">
                          {t.type === 'Purchase' ? formatCurrency(t.amount) : '-'}
                       </td>
                       <td className="px-6 py-4 text-right">
                          <span className={cn(
                             "px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest",
                             t.paymentMethod === 'Credit' ? "bg-amber-50 text-amber-600" : "bg-indigo-50 text-indigo-600"
                          )}>
                             {t.paymentMethod}
                          </span>
                       </td>
                    </tr>
                  );
               })}
               {(!transactions || transactions.length === 0) && (
                  <tr>
                     <td colSpan={6} className="px-6 py-12 text-center text-slate-300 font-bold uppercase tracking-widest text-[10px]">No ledger entries found</td>
                  </tr>
               )}
            </tbody>
         </table>
      </div>
    </div>
  );
};

// ==========================================
// 8. PRICE TIMELINE
// ==========================================
const PriceTimeline: React.FC = () => {
  const history = useLiveQuery(() => db.expenseProductPriceHistory.reverse().toArray());
  const products = useLiveQuery(() => db.expenseProducts.toArray());

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
         <h2 className="text-xs font-black text-slate-800 uppercase tracking-widest">Market Feed & Price Changes</h2>
         <span className="text-[10px] text-slate-400 font-bold uppercase">Tracks all historical rate shifts</span>
      </div>

      <div className="relative space-y-6 before:absolute before:left-[15px] before:top-4 before:bottom-0 before:w-0.5 before:bg-slate-100">
         {history?.map((h, i) => {
            const product = products?.find(p => p.id === h.productId);
            const diff = h.newPurchaseRate - h.oldPurchaseRate;
            return (
               <div key={h.id} className="relative pl-10">
                  <div className={cn(
                    "absolute left-0 top-1.5 w-8 h-8 rounded-full flex items-center justify-center shadow-lg border-2 border-white",
                    diff > 0 ? "bg-rose-500 text-white" : diff < 0 ? "bg-emerald-500 text-white" : "bg-slate-300 text-slate-600"
                  )}>
                    {diff > 0 ? <ArrowUpRight size={14} /> : diff < 0 ? <ArrowDownLeft size={14} /> : <History size={14} />}
                  </div>
                  <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm hover:border-indigo-200 transition-all">
                     <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{formatDate(h.date)}</p>
                           <h4 className="text-sm font-black text-slate-800 uppercase">{product?.name || 'Deleted Product'}</h4>
                           <p className="text-xs text-slate-500 font-medium mt-1">Supplier: <span className="text-indigo-600 font-bold">{h.partyName}</span></p>
                        </div>
                        <div className="flex items-center gap-6">
                           <div className="text-right">
                              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1 text-right">Old Price</p>
                              <p className="text-xs font-bold text-slate-400 line-through">{formatCurrency(h.oldPurchaseRate)}</p>
                           </div>
                           <div className="text-right p-3 bg-slate-50 rounded-2xl min-w-[120px]">
                              <p className="text-[9px] font-black text-indigo-600 uppercase tracking-widest leading-none mb-1 text-right">New Rate</p>
                              <p className="text-base font-black text-slate-800">{formatCurrency(h.newPurchaseRate)}</p>
                           </div>
                           <div className="text-right">
                              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Difference</p>
                              <p className={cn("text-xs font-black", diff > 0 ? "text-rose-600" : "text-emerald-600")}>
                                 {diff > 0 ? '+' : ''}{formatCurrency(diff)}
                              </p>
                           </div>
                        </div>
                     </div>
                  </div>
               </div>
            );
         })}
         {(!history || history.length === 0) && (
            <div className="py-20 text-center text-slate-300 font-bold uppercase tracking-widest text-[10px] italic">No price changes recorded yet</div>
         )}
      </div>
    </div>
  );
};
// ==========================================
// 9. REPORTS
// ==========================================
const ProductReports: React.FC = () => {
  const [dateRange, setDateRange] = useState({ 
    start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
  });

  const purchases = useLiveQuery(() => {
    const startTime = new Date(dateRange.start).getTime();
    const endTime = new Date(dateRange.end).setHours(23, 59, 59, 999);
    return db.expenseProductPurchases.where('date').between(startTime, endTime).toArray();
  }, [dateRange]);

  const sales = useLiveQuery(() => {
    const startTime = new Date(dateRange.start).getTime();
    const endTime = new Date(dateRange.end).setHours(23, 59, 59, 999);
    return db.expenseProductSales.where('date').between(startTime, endTime).toArray();
  }, [dateRange]);

  const usage = useLiveQuery(() => {
    const startTime = new Date(dateRange.start).getTime();
    const endTime = new Date(dateRange.end).setHours(23, 59, 59, 999);
    return db.expenseMachineUsage.where('date').between(startTime, endTime).toArray();
  }, [dateRange]);

  const totals = useMemo(() => {
    return {
      purchase: purchases?.reduce((acc, p) => acc + p.totalAmount, 0) || 0,
      sale: sales?.reduce((acc, s) => acc + s.totalAmount, 0) || 0,
      usageCount: usage?.length || 0
    };
  }, [purchases, sales, usage]);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
         <div className="flex gap-4 w-full md:w-auto">
            <div className="flex-1">
               <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Start Date</label>
               <input 
                 type="date"
                 className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                 value={dateRange.start}
                 onChange={e => setDateRange({...dateRange, start: e.target.value})}
               />
            </div>
            <div className="flex-1">
               <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">End Date</label>
               <input 
                 type="date"
                 className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                 value={dateRange.end}
                 onChange={e => setDateRange({...dateRange, end: e.target.value})}
               />
            </div>
         </div>
         <div className="flex gap-2 w-full md:w-auto">
            <button className="flex-1 md:flex-none flex items-center justify-center gap-2 px-6 py-2.5 bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all">
               <Printer size={16} />
               Print
            </button>
            <button className="flex-1 md:flex-none flex items-center justify-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-indigo-200 active:scale-95 transition-all">
               <Download size={16} />
               Export
            </button>
         </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
         <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Total Purchases</p>
            <h3 className="text-2xl font-black text-indigo-600">{formatCurrency(totals.purchase)}</h3>
            <p className="text-[10px] text-slate-400 font-bold mt-2 uppercase italic">{purchases?.length} transactions</p>
         </div>
         <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Total Revenue (Sales)</p>
            <h3 className="text-2xl font-black text-emerald-600">{formatCurrency(totals.sale)}</h3>
            <p className="text-[10px] text-slate-400 font-bold mt-2 uppercase italic">{sales?.length} orders</p>
         </div>
         <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Internal Issues</p>
            <h3 className="text-2xl font-black text-slate-800">{totals.usageCount} Logs</h3>
            <p className="text-[10px] text-slate-400 font-bold mt-2 uppercase italic">Own machine consumption</p>
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
         <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-50 font-black text-[10px] text-slate-400 uppercase tracking-widest">Top Selling Products</div>
            <div className="p-0">
               <div className="divide-y divide-slate-50">
                  {sales?.slice(0, 5).map((s, i) => (
                     <div key={i} className="px-6 py-4 flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700">Sale Entry #{s.id}</span>
                        <span className="text-xs font-black text-indigo-600">{formatCurrency(s.totalAmount)}</span>
                     </div>
                  ))}
               </div>
            </div>
         </div>
         <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-50 font-black text-[10px] text-slate-400 uppercase tracking-widest">Recent Machine Issues</div>
            <div className="divide-y divide-slate-50">
               {usage?.slice(0, 5).map((u, i) => (
                  <div key={i} className="px-6 py-4 flex items-center justify-between">
                     <span className="text-xs font-bold text-slate-700">Machine Issue {formatDate(u.date)}</span>
                     <span className="text-xs font-black text-rose-500">{u.quantity} units</span>
                  </div>
               ))}
            </div>
         </div>
      </div>
    </div>
  );
};
