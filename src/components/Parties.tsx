import React, { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Party } from '../db';
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  UserPlus, 
  Phone, 
  MapPin, 
  IndianRupee, 
  Truck, 
  Users,
  ShieldCheck, 
  CreditCard,
  Building2,
  Info,
  ChevronDown,
  Hash,
  Contact,
  FileText,
  History
} from 'lucide-react';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Modal } from './Modal';

interface PartiesProps {
  onViewLedger?: (partyId: number) => void;
}

export const Parties: React.FC<PartiesProps> = ({ onViewLedger }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [editingParty, setEditingParty] = useState<Party | null>(null);
  const [viewingParty, setViewingParty] = useState<Party | null>(null);

  const [formData, setFormData] = useState<Partial<Party>>({
    name: '',
    code: '',
    isSupplier: false,
    isCustomer: true,
    isTransporter: false,
    isPartner: false,
    phone: '',
    alternatePhone: '',
    village: '',
    po: '',
    district: '',
    state: 'Odisha',
    address: '',
    gstNo: '',
    panNo: '',
    openingBalance: 0,
    openingBalanceType: 'Debit',
    creditLimit: 0,
    paymentTerms: '7 Days'
  });

  const parties = useLiveQuery(
    () => db.parties
      .filter(p => 
        p.name.toLowerCase().includes(search.toLowerCase()) || 
        p.code.toLowerCase().includes(search.toLowerCase()) ||
        p.phone.includes(search)
      )
      .reverse()
      .toArray(),
    [search]
  );

  const generateCode = async () => {
    const count = await db.parties.count();
    return `PRTY-${(count + 1).toString().padStart(4, '0')}`;
  };

  const handleOpenModal = async (party?: Party) => {
    if (party) {
      setEditingParty(party);
      setFormData(party);
    } else {
      setEditingParty(null);
      const nextCode = await generateCode();
      setFormData({
        name: '',
        code: nextCode,
        isSupplier: false,
        isCustomer: true,
        isTransporter: false,
        isPartner: false,
        phone: '',
        alternatePhone: '',
        village: '',
        po: '',
        district: '',
        state: 'Odisha',
        address: '',
        gstNo: '',
        panNo: '',
        openingBalance: 0,
        openingBalanceType: 'Debit',
        creditLimit: 0,
        paymentTerms: '7 Days'
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return;

    // Normalize balance: Debit = Positive (Party owes us), Credit = Negative (We owe party)
    const normalizedBalance = formData.openingBalanceType === 'Debit' 
      ? Math.abs(formData.openingBalance || 0) 
      : -Math.abs(formData.openingBalance || 0);

    const payload = {
      ...formData,
      name: formData.name,
      code: formData.code || await generateCode(),
      phone: formData.phone || '',
      address: formData.address || `${formData.village || ''}, ${formData.district || ''}, ${formData.state || ''}`,
      openingBalance: normalizedBalance,
      currentBalance: normalizedBalance, // Initial balance is opening balance
      createdAt: editingParty ? editingParty.createdAt : Date.now()
    } as Party;

    if (editingParty) {
      await db.parties.update(editingParty.id!, payload);
    } else {
      await db.parties.add(payload);
    }

    setIsModalOpen(false);
  };

  const deleteParty = async (id?: number) => {
    if (!id || !confirm('Are you sure you want to delete this party? All related historical transactions will lose their party link.')) return;
    await db.parties.delete(id);
  };

  const QuotationHistory: React.FC<{ partyId: number }> = ({ partyId }) => {
    const qtns = useLiveQuery(() => db.quotations.where('partyId').equals(partyId).reverse().toArray(), [partyId]);

    if (!qtns || qtns.length === 0) return (
      <div className="py-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
         <FileText className="mx-auto text-slate-300 mb-2" size={32} />
         <p className="text-xs text-slate-400 font-bold uppercase">No Quotations Found</p>
      </div>
    );

    return (
      <div className="space-y-3">
        {qtns.map(q => {
          return (
            <div key={q.id} className="p-4 bg-white border border-slate-100 rounded-2xl shadow-sm flex items-center justify-between group hover:border-indigo-200 transition-all">
               <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-slate-800">Qtn #{q.quotationNo}</span>
                    <span className={cn(
                      "px-2 py-0.5 rounded text-[8px] font-black uppercase",
                      q.status === 'Active' ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                    )}>
                      {q.status}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Date: {formatDate(q.date)}</span>
                  <div className="mt-1 flex gap-2">
                     <span className="text-[9px] font-black text-indigo-400 uppercase">Grand Total: {formatCurrency(q.grandTotal)}</span>
                  </div>
               </div>
               <div className="flex flex-col items-end">
                  <span className="text-[9px] font-black text-slate-400 uppercase">Valid Till</span>
                  <span className={cn(
                    "text-xs font-black",
                    q.validTill && q.validTill < Date.now() ? "text-rose-500" : "text-slate-700"
                  )}>
                    {q.validTill ? formatDate(q.validTill) : 'N/A'}
                  </span>
               </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Party Ledger Center</h1>
          <p className="text-slate-500 text-sm">Unified management for Customers, Suppliers & Transporters</p>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl font-semibold shadow-lg transition-all active:scale-95"
        >
          <UserPlus size={18} />
          Register New Party
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        {/* Search & Stats */}
        <div className="p-4 border-b border-slate-50 bg-slate-50/50 flex flex-col md:flex-row justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Search by name, code or phone..." 
              value={search || ''}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-slate-900 outline-none transition-all shadow-sm"
            />
          </div>
          <div className="flex items-center gap-4">
             <div className="h-10 px-4 bg-emerald-50 border border-emerald-100 rounded-xl flex items-center gap-2">
                <span className="text-[10px] font-black text-emerald-600 uppercase tracking-wider">Net Receivable</span>
                <span className="text-sm font-bold text-emerald-700">₹0.00</span>
             </div>
             <div className="h-10 px-4 bg-rose-50 border border-rose-100 rounded-xl flex items-center gap-2">
                <span className="text-[10px] font-black text-rose-600 uppercase tracking-wider">Net Payable</span>
                <span className="text-sm font-bold text-rose-700">₹0.00</span>
             </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                <th className="px-6 py-4">Identity</th>
                <th className="px-6 py-4">Roles</th>
                <th className="px-6 py-4">Contact Detail</th>
                <th className="px-6 py-4">Ledger Balance</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {!parties || parties.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center text-slate-400 italic">
                    <Building2 className="mx-auto mb-3 opacity-20" size={48} />
                    No parties registered yet in the system.
                  </td>
                </tr>
              ) : (
                parties.map((party) => (
                  <tr key={party.id} className="hover:bg-slate-50/80 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-start gap-3 cursor-pointer" onClick={() => setViewingParty(party)}>
                         <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500 font-bold group-hover:bg-slate-900 group-hover:text-white transition-colors">
                            {party.name.charAt(0)}
                         </div>
                         <div className="flex flex-col">
                            <span className="font-bold text-slate-900 leading-none group-hover:text-indigo-600 transition-colors underline decoration-transparent decoration-2 underline-offset-4 group-hover:decoration-indigo-200">{party.name}</span>
                            <span className="text-[10px] font-mono text-slate-400 mt-1 uppercase tracking-tighter">{party.code}</span>
                         </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        {party.isCustomer && (
                          <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-[9px] font-black uppercase rounded shadow-sm">Customer</span>
                        )}
                        {party.isSupplier && (
                          <span className="px-2 py-0.5 bg-amber-50 text-amber-600 text-[9px] font-black uppercase rounded shadow-sm">Supplier</span>
                        )}
                        {party.isTransporter && (
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[9px] font-black uppercase rounded shadow-sm flex items-center gap-1">
                            <Truck size={8} /> Transporter
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                           <Phone size={12} className="text-slate-400" />
                           {party.phone}
                        </span>
                        <span className="flex items-center gap-1.5 text-[10px] text-slate-400">
                           <MapPin size={10} className="text-slate-300" />
                           {party.district}, {party.state}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className={cn(
                          "font-black text-sm",
                          party.currentBalance > 0 ? "text-emerald-600" : party.currentBalance < 0 ? "text-rose-600" : "text-slate-400"
                        )}>
                          {formatCurrency(Math.abs(party.currentBalance))} {party.currentBalance > 0 ? 'Dr' : party.currentBalance < 0 ? 'Cr' : ''}
                        </span>
                        <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                          {party.currentBalance > 0 ? 'Debit (Owes Us)' : party.currentBalance < 0 ? 'Credit (Payable)' : 'Settled'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => onViewLedger?.(party.id!)}
                          className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-slate-100 rounded-xl transition-all"
                          title="View Ledger"
                        >
                          <History size={16} />
                        </button>
                        <button 
                          onClick={() => handleOpenModal(party)}
                          className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-xl transition-all"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button 
                          onClick={() => deleteParty(party.id)}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-xl transition-all"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Unified Party Modal */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={editingParty ? "Edit Global Party Ledger" : "Register Global Party Ledger"}
        className="max-w-4xl"
      >
        <form onSubmit={handleSubmit} className="space-y-8 max-h-[75vh] overflow-y-auto px-1 pr-3 custom-scrollbar">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
             {/* Left Column: Core Identity */}
             <div className="space-y-6">
                <div className="space-y-4">
                   <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                      <Building2 size={16} className="text-slate-400" />
                      <h2 className="text-xs font-black uppercase text-slate-500 tracking-widest">1. Business Identity</h2>
                   </div>
                   
                   <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-600 uppercase">Party Entity Name *</label>
                      <input 
                        required
                        type="text" 
                        placeholder="e.g. Maa Tarini Transports"
                        value={formData.name || ''}
                        onChange={(e) => setFormData({...formData, name: e.target.value})}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-slate-900 outline-none transition-all placeholder:text-slate-300 font-bold text-slate-800"
                      />
                   </div>

                   <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase flex items-center gap-1.5">
                          <Hash size={12} /> Party Code
                        </label>
                        <input 
                          type="text" 
                          placeholder="Auto-gen"
                          value={formData.code || ''}
                          onChange={(e) => setFormData({...formData, code: e.target.value})}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 outline-none font-mono text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase flex items-center gap-1.5">
                          <Contact size={12} /> Mobile No *
                        </label>
                        <input 
                          required
                          type="text" 
                          placeholder="+91..."
                          value={formData.phone || ''}
                          onChange={(e) => setFormData({...formData, phone: e.target.value})}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 outline-none font-bold text-sm"
                        />
                      </div>
                   </div>

                   <div className="p-4 bg-slate-50 rounded-2xl space-y-3">
                      <label className="text-xs font-bold text-slate-600 uppercase block mb-1">Define Roles (Multiple OK)</label>
                      <div className="flex flex-wrap gap-4">
                        <label className="flex items-center gap-2 cursor-pointer group">
                           <input 
                             type="checkbox" 
                             checked={formData.isCustomer} 
                             onChange={(e) => setFormData({...formData, isCustomer: e.target.checked})}
                             className="w-5 h-5 rounded border-slate-300 text-slate-900 focus:ring-slate-900" 
                           />
                           <span className="text-sm font-bold text-slate-700 group-hover:text-slate-900 transition-colors">Customer</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer group">
                           <input 
                             type="checkbox" 
                             checked={formData.isSupplier} 
                             onChange={(e) => setFormData({...formData, isSupplier: e.target.checked})}
                             className="w-5 h-5 rounded border-slate-300 text-slate-900 focus:ring-slate-900" 
                           />
                           <span className="text-sm font-bold text-slate-700 group-hover:text-slate-900 transition-colors">Supplier</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer group">
                           <input 
                             type="checkbox" 
                             checked={formData.isTransporter} 
                             onChange={(e) => setFormData({...formData, isTransporter: e.target.checked})}
                             className="w-5 h-5 rounded border-slate-300 text-slate-900 focus:ring-slate-900" 
                           />
                           <span className="text-sm font-bold text-slate-700 group-hover:text-slate-900 transition-colors flex items-center gap-1.5 font-mono">
                             <Truck size={14} /> Transporter
                           </span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer group">
                           <input 
                             type="checkbox" 
                             checked={formData.isPartner} 
                             onChange={(e) => setFormData({...formData, isPartner: e.target.checked})}
                             className="w-5 h-5 rounded border-slate-300 text-slate-900 focus:ring-slate-900" 
                           />
                           <span className="text-sm font-bold text-slate-700 group-hover:text-slate-900 transition-colors flex items-center gap-1.5 font-mono">
                             <Users size={14} /> Partner
                           </span>
                        </label>
                      </div>
                   </div>
                </div>

                <div className="space-y-4 pt-2">
                   <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                      <IndianRupee size={16} className="text-slate-400" />
                      <h2 className="text-xs font-black uppercase text-slate-500 tracking-widest">2. Financial Opening</h2>
                   </div>
                   
                   <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase tracking-tight">Opening Balance</label>
                        <div className="relative">
                           <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                           <input 
                             type="number" 
                             placeholder="0.00"
                             value={formData.openingBalance || 0}
                             onChange={(e) => setFormData({...formData, openingBalance: Number(e.target.value)})}
                             className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 outline-none font-bold"
                           />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase tracking-tight">Balance Type</label>
                        <select 
                          value={formData.openingBalanceType}
                          onChange={(e) => setFormData({...formData, openingBalanceType: e.target.value as any})}
                          className={cn(
                             "w-full px-4 py-2.5 border rounded-xl outline-none font-black text-sm",
                             formData.openingBalanceType === 'Debit' ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-rose-50 border-rose-200 text-rose-700"
                          )}
                        >
                          <option value="Debit">Debit (Receivable)</option>
                          <option value="Credit">Credit (Payable)</option>
                        </select>
                      </div>
                   </div>

                   <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase">Credit Limit (Opt)</label>
                        <input 
                          type="number" 
                          placeholder="No Limit"
                          value={formData.creditLimit || 0}
                          onChange={(e) => setFormData({...formData, creditLimit: Number(e.target.value)})}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 outline-none text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase">Payment Terms</label>
                        <select 
                          value={formData.paymentTerms}
                          onChange={(e) => setFormData({...formData, paymentTerms: e.target.value})}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 outline-none text-sm"
                        >
                          <option>On Sight</option>
                          <option>7 Days</option>
                          <option>15 Days</option>
                          <option>30 Days</option>
                          <option>45 Days</option>
                        </select>
                      </div>
                   </div>
                </div>
             </div>

             {/* Right Column: Address & Tax */}
             <div className="space-y-6">
                <div className="space-y-4">
                   <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                      <MapPin size={16} className="text-slate-400" />
                      <h2 className="text-xs font-black uppercase text-slate-500 tracking-widest">3. Geolocation / Address</h2>
                   </div>
                   
                   <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase">Village / Area</label>
                        <input 
                          type="text" 
                          value={formData.village || ''}
                          onChange={(e) => setFormData({...formData, village: e.target.value})}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 outline-none text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase">Post Office</label>
                        <input 
                          type="text" 
                          value={formData.po || ''}
                          onChange={(e) => setFormData({...formData, po: e.target.value})}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 outline-none text-sm"
                        />
                      </div>
                   </div>

                   <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase">District</label>
                        <input 
                          type="text" 
                          value={formData.district || ''}
                          onChange={(e) => setFormData({...formData, district: e.target.value})}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 outline-none text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase">State</label>
                        <select 
                          value={formData.state}
                          onChange={(e) => setFormData({...formData, state: e.target.value})}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 outline-none text-sm"
                        >
                          <option>Odisha</option>
                          <option>West Bengal</option>
                          <option>Jharkhand</option>
                          <option>Chhattisgarh</option>
                          <option>Andhra Pradesh</option>
                        </select>
                      </div>
                   </div>

                   <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-600 uppercase">Full Landmark / Notes</label>
                      <textarea 
                        rows={2}
                        placeholder="Additional address info..."
                        value={formData.address || ''}
                        onChange={(e) => setFormData({...formData, address: e.target.value})}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 outline-none transition-all text-sm resize-none"
                      />
                   </div>
                </div>

                <div className="space-y-4 pt-2">
                   <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                      <ShieldCheck size={16} className="text-slate-400" />
                      <h2 className="text-xs font-black uppercase text-slate-500 tracking-widest">4. Tax & Regulatory</h2>
                   </div>
                   
                   <div className="space-y-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase flex items-center gap-1.5">
                           <FileText size={12} /> GST Number 
                           <span className="text-[8px] text-slate-400">(Format: 21ABCDE1234F1Z5)</span>
                        </label>
                        <input 
                           type="text" 
                          placeholder="Optional"
                          value={formData.gstNo || ''}
                          onChange={(e) => setFormData({...formData, gstNo: e.target.value.toUpperCase()})}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 outline-none font-bold text-sm tracking-widest"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 uppercase flex items-center gap-1.5">
                           <CreditCard size={12} /> PAN Card
                        </label>
                        <input 
                          type="text" 
                          placeholder="Optional"
                          value={formData.panNo || ''}
                          onChange={(e) => setFormData({...formData, panNo: e.target.value.toUpperCase()})}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 outline-none font-bold text-sm tracking-widest"
                        />
                      </div>
                   </div>
                </div>
             </div>
          </div>

          <div className="pt-6 border-t border-slate-100 flex gap-4 sticky bottom-0 bg-white pb-2">
            <button 
              type="button" 
              onClick={() => setIsModalOpen(false)}
              className="flex-1 py-3.5 bg-slate-100 text-slate-600 font-black rounded-2xl hover:bg-slate-200 transition-all uppercase text-xs tracking-widest"
            >
              Cancel Entry
            </button>
            <button 
              type="submit"
              className="flex-[2] py-3.5 bg-slate-900 text-white font-black rounded-2xl hover:bg-slate-800 shadow-xl shadow-slate-200 transition-all active:scale-95 uppercase text-xs tracking-widest flex items-center justify-center gap-2"
            >
              <ShieldCheck size={16} />
              {editingParty ? 'Update Legacy Party' : 'Commit New Party Ledger'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={!!viewingParty}
        onClose={() => setViewingParty(null)}
        title="Party Business Profile"
        className="max-w-2xl"
      >
        {viewingParty && (
          <div className="space-y-6 max-h-[80vh] overflow-y-auto pr-2 custom-scrollbar">
             <div className="bg-slate-900 rounded-2xl p-6 text-white flex items-center justify-between shadow-xl shadow-slate-200">
                <div className="flex items-center gap-4">
                   <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center text-2xl font-black">{viewingParty.name.charAt(0)}</div>
                   <div>
                      <h2 className="text-xl font-black">{viewingParty.name}</h2>
                      <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Code: {viewingParty.code}</p>
                   </div>
                </div>
                <div className="text-right">
                   <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Net Balance</span>
                   <div className={cn(
                     "text-2xl font-black",
                     viewingParty.currentBalance > 0 ? "text-emerald-400" : viewingParty.currentBalance < 0 ? "text-rose-400" : "text-slate-400"
                   )}>
                      {formatCurrency(Math.abs(viewingParty.currentBalance))}
                   </div>
                </div>
             </div>

             <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-slate-100 space-y-3">
                   <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5"><Contact size={12} /> Contact Info</h3>
                   <div className="space-y-1">
                      <p className="text-sm font-bold text-slate-700">{viewingParty.phone}</p>
                      <p className="text-xs text-slate-500 italic">{viewingParty.alternatePhone || 'No alternate mobile'}</p>
                   </div>
                </div>
                <div className="p-4 rounded-2xl border border-slate-100 space-y-3">
                   <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5"><MapPin size={12} /> Location</h3>
                   <p className="text-xs text-slate-700 font-medium">{viewingParty.address}</p>
                </div>
             </div>

             <div className="space-y-4">
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-2 border-b border-slate-100 pb-2">
                   <FileText size={16} className="text-indigo-600" /> Quotation Life Cycle
                </h3>
                <QuotationHistory partyId={viewingParty.id!} />
             </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
