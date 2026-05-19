import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Item, type Party } from '../db';
import { 
  Package, 
  Plus, 
  Search, 
  Settings2, 
  Truck, 
  TrendingUp, 
  ShieldCheck, 
  Trash2, 
  Edit3,
  Box,
  AlertTriangle,
  Layers,
  ChevronDown,
  Info,
  Cpu,
  Fingerprint,
  Calendar,
  Activity,
  Zap
} from 'lucide-react';
import { formatCurrency, cn } from '../lib/utils';
import { Modal } from './Modal';

export const Items: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [activeTab, setActiveTab] = useState<'All' | 'Material' | 'Service'>('All');

  const [formData, setFormData] = useState<Partial<Item>>({
    name: '',
    code: '',
    category: 'Material',
    unit: 'Ton',
    isPurchaseItem: true,
    isSaleItem: true,
    isServiceItem: false,
    purchaseRate: 0,
    saleRate: 0,
    isTransportApplicable: false,
    transportMode: 'Excluded',
    maintainStock: true,
    openingStockQty: 0,
    openingStockValue: 0,
    minStockLevel: 0,
    currentStock: 0,
    isGSTApplicable: true,
    hsnSacCode: '',
    remarks: '',
    machineBrand: '',
    machineModel: '',
    machineSerialNo: '',
    engineHoursAtOpening: 0
  });

  const items = useLiveQuery(() => 
    db.items
      .filter(item => {
        const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            item.code.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesTab = activeTab === 'All' || item.category === activeTab;
        return matchesSearch && matchesTab;
      })
      .reverse()
      .toArray()
  , [searchQuery, activeTab]);

  const transporters = useLiveQuery(() => db.parties.filter(p => p.isTransporter).toArray());

  const generateCode = async () => {
    const count = await db.items.count();
    return `ITM-${(count + 1).toString().padStart(4, '0')}`;
  };

  const handleOpenModal = async (item?: Item) => {
    if (item) {
      setEditingItem(item);
      setFormData(item);
    } else {
      setEditingItem(null);
      const nextCode = await generateCode();
      setFormData({
        name: '',
        code: nextCode,
        category: 'Material',
        unit: 'Ton',
        isPurchaseItem: true,
        isSaleItem: true,
        isServiceItem: false,
        purchaseRate: 0,
        saleRate: 0,
        isTransportApplicable: false,
        transportMode: 'Excluded',
        maintainStock: true,
        openingStockQty: 0,
        openingStockValue: 0,
        minStockLevel: 0,
        currentStock: 0,
        isGSTApplicable: true,
        hsnSacCode: '',
        remarks: '',
        machineBrand: '',
        machineModel: '',
        machineSerialNo: '',
        engineHoursAtOpening: 0
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name || !formData.category || !formData.unit) {
      return alert("Please fill all mandatory fields (Name, Category, Unit)");
    }

    // Check for duplicate name
    const existing = await db.items.where('name').equalsIgnoreCase(formData.name).first();
    if (existing && (!editingItem || existing.id !== editingItem.id)) {
      return alert("An item with this name already exists.");
    }

    try {
      const payload = {
        ...formData,
        code: formData.code || await generateCode(),
        createdAt: editingItem ? editingItem.createdAt : Date.now(),
        currentStock: editingItem ? editingItem.currentStock : Number(formData.openingStockQty || 0)
      } as Item;

      if (editingItem) {
        await db.items.update(editingItem.id!, payload);
      } else {
        await db.items.add(payload);
      }
      
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
      alert("Error saving item. Ensure Name and Code are unique.");
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm("Are you sure you want to delete this item? This may affect linked reports.")) {
      await db.items.delete(id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Items Master</h1>
          <p className="text-slate-500 text-sm">Create and manage materials, services, and inventory</p>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl font-semibold shadow-lg transition-all active:scale-95"
        >
          <Plus size={18} />
          Define New Item
        </button>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex bg-white p-1 rounded-xl border border-slate-200">
          {(['All', 'Material', 'Service'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "px-5 py-2 text-sm font-bold rounded-lg transition-all",
                activeTab === tab 
                  ? "bg-slate-900 text-white shadow-md" 
                  : "text-slate-500 hover:bg-slate-50"
              )}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text"
            placeholder="Search by name or code..."
            value={searchQuery || ''}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-slate-500 transition-all"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {!items || items.length === 0 ? (
          <div className="col-span-full py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-300 text-center text-slate-500">
            No items defined yet. Click "Define New Item" to start.
          </div>
        ) : (
          items.map(item => (
            <div key={item.id} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 hover:border-slate-300 transition-all group">
              <div className="flex justify-between items-start mb-4">
                <div className={cn(
                  "p-3 rounded-xl transition-colors",
                  item.category === 'Service' 
                    ? "bg-amber-100 text-amber-600 group-hover:bg-amber-600 group-hover:text-white"
                    : "bg-slate-100 text-slate-600 group-hover:bg-slate-900 group-hover:text-white"
                )}>
                  {item.category === 'Service' ? <Cpu size={20} /> : <Package size={20} />}
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => handleOpenModal(item)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg">
                    <Edit3 size={16} />
                  </button>
                  <button onClick={() => handleDelete(item.id!)} className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900">{item.name}</h3>
                  <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-mono">{item.code}</span>
                </div>
                <p className="text-xs text-slate-400 flex items-center gap-1.5">
                  {item.category === 'Service' ? <Cpu size={12} /> : <Layers size={12} />}
                  {item.category} • {item.unit}
                </p>
                {item.category === 'Service' && (item.machineModel || item.machineSerialNo) && (
                  <div className="mt-2 space-y-1">
                    {item.machineModel && (
                      <p className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                        <Activity size={10} /> Model: {item.machineModel}
                      </p>
                    )}
                    {item.machineSerialNo && (
                      <p className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                        <Fingerprint size={10} /> S/N: {item.machineSerialNo}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-slate-50">
                <div>
                   <p className="text-[10px] uppercase font-bold text-slate-400">Pur. Rate</p>
                   <p className="text-sm font-black text-rose-600">{formatCurrency(item.purchaseRate)}</p>
                </div>
                <div>
                   <p className="text-[10px] uppercase font-bold text-slate-400">Sale Rate</p>
                   <p className="text-sm font-black text-emerald-600">{formatCurrency(item.saleRate)}</p>
                </div>
              </div>

              {item.maintainStock && (
                <div className="mt-4 p-2.5 bg-slate-50 rounded-xl flex items-center justify-between">
                   <div className="flex items-center gap-2">
                      <Box size={14} className="text-slate-400" />
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">Current Stock</span>
                   </div>
                   <span className={cn(
                     "text-sm font-black",
                     item.currentStock <= item.minStockLevel ? "text-rose-600" : "text-slate-900"
                   )}>
                     {item.currentStock} {item.unit}
                   </span>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={editingItem ? "Edit Item Master" : "Define New Item Master"} 
        className="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-6 max-h-[70vh] overflow-y-auto px-1 pr-3 custom-scrollbar">
          {/* Section 1: Basic Details */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
               <Settings2 size={16} className="text-slate-400" />
               <h2 className="text-xs font-black uppercase text-slate-500 tracking-widest">1. Basic Details</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
               <div className="space-y-1.5">
                 <label className="text-xs font-bold text-slate-600 uppercase">Item Name *</label>
                 <input 
                   required
                   value={formData.name || ''}
                   onChange={(e) => setFormData({...formData, name: e.target.value})}
                   placeholder="e.g., 20mm Boulder / Diesel"
                   className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-slate-900"
                 />
               </div>
               <div className="space-y-1.5">
                 <label className="text-xs font-bold text-slate-600 uppercase">Item Code / ID</label>
                 <input 
                   value={formData.code || ''}
                   onChange={(e) => setFormData({...formData, code: e.target.value})}
                   placeholder="Auto-generated if blank"
                   className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-slate-900 font-mono"
                 />
               </div>
               <div className="space-y-1.5">
                 <label className="text-xs font-bold text-slate-600 uppercase">Category *</label>
                 <select 
                   value={formData.category}
                   onChange={(e) => {
                     const cat = e.target.value as any;
                     setFormData({
                       ...formData, 
                       category: cat,
                       unit: cat === 'Service' ? 'Hour' : 'Ton',
                       isServiceItem: cat === 'Service'
                     });
                   }}
                   className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-slate-900"
                 >
                   <option>Material</option>
                   <option>Service</option>
                   <option>Fuel</option>
                   <option>Spare Parts</option>
                   <option>Other</option>
                 </select>
               </div>
               <div className="space-y-1.5">
                 <label className="text-xs font-bold text-slate-600 uppercase">Unit of Measure *</label>
                 <select 
                   value={formData.unit}
                   onChange={(e) => setFormData({...formData, unit: e.target.value})}
                   className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-slate-900"
                 >
                   <option>Ton</option>
                   <option>CFT</option>
                   <option>Litre</option>
                   <option>Hour</option>
                   <option>Nos</option>
                   <option>Units</option>
                 </select>
               </div>
            </div>
          </div>

          {/* Section: Machine Details (For Service Items Only) */}
          {formData.category === 'Service' && (
            <div className="space-y-4 p-5 bg-amber-50/50 rounded-2xl border border-amber-100 animate-in fade-in zoom-in duration-300">
              <div className="flex items-center gap-2 border-b border-amber-200 pb-2">
                 <Cpu size={16} className="text-amber-600" />
                 <h2 className="text-xs font-black uppercase text-amber-700 tracking-widest">Machine Details</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                 <div className="space-y-1.5">
                   <label className="text-[10px] font-black text-amber-700 uppercase">Machine Brand</label>
                   <input 
                     value={formData.machineBrand || ''}
                     onChange={(e) => setFormData({...formData, machineBrand: e.target.value.toUpperCase()})}
                     placeholder="e.g. TATA, JCB"
                     className="w-full px-3 py-2 bg-white border border-amber-200 rounded-lg outline-none focus:ring-2 focus:ring-amber-500 text-sm font-bold"
                   />
                 </div>
                 <div className="space-y-1.5">
                   <label className="text-[10px] font-black text-amber-700 uppercase">Model No</label>
                   <input 
                     value={formData.machineModel || ''}
                     onChange={(e) => setFormData({...formData, machineModel: e.target.value.toUpperCase()})}
                     placeholder="e.g. EX210, 3DX"
                     className="w-full px-3 py-2 bg-white border border-amber-200 rounded-lg outline-none focus:ring-2 focus:ring-amber-500 text-sm font-bold"
                   />
                 </div>
                 <div className="space-y-1.5">
                   <label className="text-[10px] font-black text-amber-700 uppercase">Serial No / Chassis</label>
                   <input 
                     value={formData.machineSerialNo || ''}
                     onChange={(e) => setFormData({...formData, machineSerialNo: e.target.value.toUpperCase()})}
                     placeholder="Unique S/N"
                     className="w-full px-3 py-2 bg-white border border-amber-200 rounded-lg outline-none focus:ring-2 focus:ring-amber-500 text-sm font-bold"
                   />
                 </div>
                 <div className="space-y-1.5">
                   <label className="text-[10px] font-black text-amber-700 uppercase flex items-center gap-1">
                     <Zap size={10} /> Eng. Hours (Start)
                   </label>
                   <input 
                     type="number"
                     value={formData.engineHoursAtOpening || 0}
                     onChange={(e) => setFormData({...formData, engineHoursAtOpening: Number(e.target.value)})}
                     className="w-full px-3 py-2 bg-white border border-amber-200 rounded-lg outline-none focus:ring-2 focus:ring-amber-500 text-sm font-bold"
                   />
                 </div>
              </div>
            </div>
          )}

          {/* Section 2: Configuration */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
               <TrendingUp size={16} className="text-slate-400" />
               <h2 className="text-xs font-black uppercase text-slate-500 tracking-widest">2. Type & Rate Config</h2>
            </div>
            <div className="flex flex-wrap gap-6 bg-slate-50 p-4 rounded-2xl">
               <label className="flex items-center gap-2 cursor-pointer">
                 <input 
                   type="checkbox" 
                   checked={formData.isPurchaseItem}
                   onChange={(e) => setFormData({...formData, isPurchaseItem: e.target.checked})}
                   className="w-5 h-5 rounded border-slate-300 text-slate-900 transition-all"
                 />
                 <span className="text-sm font-bold text-slate-700">Purchase Item</span>
               </label>
               <label className="flex items-center gap-2 cursor-pointer">
                 <input 
                   type="checkbox" 
                   checked={formData.isSaleItem}
                   onChange={(e) => setFormData({...formData, isSaleItem: e.target.checked})}
                   className="w-5 h-5 rounded border-slate-300 text-slate-900 transition-all"
                 />
                 <span className="text-sm font-bold text-slate-700">Sale Item</span>
               </label>
               <label className="flex items-center gap-2 cursor-pointer">
                 <input 
                   type="checkbox" 
                   checked={formData.isServiceItem}
                   onChange={(e) => setFormData({...formData, isServiceItem: e.target.checked})}
                   className="w-5 h-5 rounded border-slate-300 text-slate-900 transition-all"
                 />
                 <span className="text-sm font-bold text-slate-700">Service/Labour</span>
               </label>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
               <div className="space-y-1.5">
                 <label className="text-xs font-bold text-slate-600 uppercase">Default Purchase Rate</label>
                 <input 
                   type="number"
                   value={formData.purchaseRate || 0}
                   onChange={(e) => setFormData({...formData, purchaseRate: Number(e.target.value)})}
                   className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-slate-900"
                 />
               </div>
               <div className="space-y-1.5">
                 <label className="text-xs font-bold text-slate-600 uppercase">Default Sale Rate</label>
                 <input 
                   type="number"
                   value={formData.saleRate || 0}
                   onChange={(e) => setFormData({...formData, saleRate: Number(e.target.value)})}
                   className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-slate-900"
                 />
               </div>
            </div>
          </div>

          {/* Section 3: Transport */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
               <Truck size={16} className="text-slate-400" />
               <h2 className="text-xs font-black uppercase text-slate-500 tracking-widest">3. Transport Setup</h2>
            </div>
            <div className="space-y-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={formData.isTransportApplicable}
                  onChange={(e) => setFormData({...formData, isTransportApplicable: e.target.checked})}
                  className="w-5 h-5 rounded border-slate-300 text-slate-900 transition-all"
                />
                <span className="text-sm font-bold text-slate-700">Transport Applicable for this item</span>
              </label>

              {formData.isTransportApplicable && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-2xl animate-in slide-in-from-top-2 duration-300">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600 uppercase">Mode</label>
                    <select 
                      value={formData.transportMode}
                      onChange={(e) => setFormData({...formData, transportMode: e.target.value as any})}
                      className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl outline-none"
                    >
                      <option>Included</option>
                      <option>Excluded</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600 uppercase">Transp. Rate</label>
                    <input 
                      type="number"
                      value={formData.transportRate || 0}
                      onChange={(e) => setFormData({...formData, transportRate: Number(e.target.value)})}
                      className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600 uppercase">Transp. Party</label>
                    <select 
                      value={formData.defaultTransportPartyId || ''}
                      onChange={(e) => setFormData({...formData, defaultTransportPartyId: Number(e.target.value)})}
                      className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl outline-none"
                    >
                      <option value="">None / Optional</option>
                      {transporters?.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 4: Stock Control */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
               <Box size={16} className="text-slate-400" />
               <h2 className="text-xs font-black uppercase text-slate-500 tracking-widest">4. Stock Control</h2>
            </div>
            <div className="space-y-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={formData.maintainStock}
                  onChange={(e) => setFormData({...formData, maintainStock: e.target.checked})}
                  className="w-5 h-5 rounded border-slate-300 text-slate-900 transition-all"
                />
                <span className="text-sm font-bold text-slate-700">Maintain Inventory for this item</span>
              </label>

              {formData.maintainStock && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-2xl animate-in slide-in-from-top-2 duration-300">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600 uppercase">Opening Qty</label>
                    <input 
                      type="number"
                      value={formData.openingStockQty || 0}
                      onChange={(e) => setFormData({...formData, openingStockQty: Number(e.target.value)})}
                      className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600 uppercase">Opening Value</label>
                    <input 
                      type="number"
                      value={formData.openingStockValue || 0}
                      onChange={(e) => setFormData({...formData, openingStockValue: Number(e.target.value)})}
                      className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600 uppercase">Min. Alert Level</label>
                    <input 
                      type="number"
                      value={formData.minStockLevel || 0}
                      onChange={(e) => setFormData({...formData, minStockLevel: Number(e.target.value)})}
                      className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 5: GST & Remarks */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
               <ShieldCheck size={16} className="text-slate-400" />
               <h2 className="text-xs font-black uppercase text-slate-500 tracking-widest">5. GST & Additional</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
               <div className="space-y-4 pt-2">
                 <label className="flex items-center gap-2 cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={formData.isGSTApplicable}
                      onChange={(e) => setFormData({...formData, isGSTApplicable: e.target.checked})}
                      className="w-5 h-5 rounded border-slate-300 text-slate-900 transition-all"
                    />
                    <span className="text-sm font-bold text-slate-700">GST Applicable</span>
                 </label>
                 <div className="space-y-1.5">
                   <label className="text-xs font-bold text-slate-600 uppercase">HSN / SAC Code</label>
                   <input 
                     value={formData.hsnSacCode || ''}
                     onChange={(e) => setFormData({...formData, hsnSacCode: e.target.value})}
                     className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-slate-900"
                   />
                 </div>
               </div>
               <div className="space-y-1.5">
                 <label className="text-xs font-bold text-slate-600 uppercase">Internal Remarks</label>
                 <textarea 
                   rows={4}
                   value={formData.remarks || ''}
                   onChange={(e) => setFormData({...formData, remarks: e.target.value})}
                   className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-slate-900 resize-none text-sm"
                 ></textarea>
               </div>
            </div>
          </div>

          <div className="pt-6 flex gap-3 sticky bottom-0 bg-white pb-2">
            <button 
              type="button" 
              onClick={() => setIsModalOpen(false)}
              className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all"
            >
              Cancel
            </button>
            <button 
              type="submit"
              className="flex-1 py-3 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 shadow-xl shadow-slate-200 transition-all active:scale-95"
            >
              {editingItem ? 'Update Item Master' : 'Save Item Master'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
