import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Transaction, type Party } from '../db';
import { 
  Wrench, 
  Users, 
  HardHat, 
  Clock, 
  MapPin, 
  Plus, 
  Search, 
  Calendar, 
  IndianRupee,
  Activity,
  Fuel,
  Trash2
} from 'lucide-react';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Modal } from './Modal';

export const Services: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<Transaction>>({
    date: Date.now(),
    type: 'Service',
    category: 'Service',
    serviceType: 'Excavator',
    workingHours: 0,
    rate: 0,
    description: '',
    paymentMethod: 'Credit',
    dieselProvided: false,
    operatorIncluded: true,
    siteLocation: 'Crusher Site A'
  });

  const serviceProviders = useLiveQuery(() => db.parties.filter(p => p.isSupplier).toArray());
  const serviceItems = useLiveQuery(() => db.items.filter(i => !!i.isServiceItem).toArray());
  const bankAccounts = useLiveQuery(() => db.bankAccounts.toArray());
  const services = useLiveQuery(() => db.transactions.where('type').equals('Service').reverse().sortBy('date'));

  // Logic for reading calculations
  const calculateHoursFromReadings = (start?: number, close?: number) => {
    if (typeof start === 'number' && typeof close === 'number' && close >= start) {
      return Number((close - start).toFixed(2));
    }
    return formData.workingHours || 0;
  };

  // Defaults effect
  React.useEffect(() => {
    if (serviceProviders?.length && !formData.partyId) {
      setFormData(prev => ({ ...prev, partyId: serviceProviders[0].id }));
    }
    if (bankAccounts?.length && !formData.bankId) {
      setFormData(prev => ({ ...prev, bankId: bankAccounts[0].id }));
    }
    if (serviceItems?.length && !formData.serviceType) {
       handleItemChange(serviceItems[0].id!.toString());
    }
  }, [serviceProviders, bankAccounts, serviceItems]);

  const handleItemChange = (itemId: string) => {
    const item = serviceItems?.find(i => i.id === Number(itemId));
    if (item) {
      setFormData(prev => ({
        ...prev,
        serviceType: item.name,
        rate: item.purchaseRate,
      }));
    }
  };

  const calculateTotal = () => {
    const hours = calculateHoursFromReadings(formData.startReading, formData.closeReading);
    return hours * (formData.rate || 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.partyId) return alert("Please select a Service Provider");

    const hours = calculateHoursFromReadings(formData.startReading, formData.closeReading);
    const totalAmount = hours * (formData.rate || 0);
    if (totalAmount <= 0) return alert("Total amount must be greater than zero");

    await db.transaction('rw', [db.transactions, db.parties, db.bankAccounts], async () => {
      // 1. Create Service Entry
      await db.transactions.add({
        ...(formData as any),
        workingHours: hours,
        date: typeof formData.date === 'string' ? new Date(formData.date).getTime() : (formData.date || Date.now()),
        amount: totalAmount,
        category: 'Service',
        type: 'Service'
      });

      // 2. Update Provider Balance (Payable increases)
      const party = await db.parties.get(formData.partyId!);
      if (party) {
        await db.parties.update(party.id!, {
          currentBalance: party.currentBalance - totalAmount
        });
      }

      // 3. Update Bank Account Balance IF NOT CREDIT
      if (formData.paymentMethod !== 'Credit' && formData.bankId) {
        const account = await db.bankAccounts.get(formData.bankId);
        if (account) {
          await db.bankAccounts.update(account.id!, {
            balance: account.balance - totalAmount,
            lastUpdated: Date.now()
          });

          // Offset the party balance change because we paid now
          if (party) {
             await db.parties.update(party.id!, {
               currentBalance: party.currentBalance + totalAmount
             });
          }
        }
      }
    });

    setIsModalOpen(false);
    setFormData({ ...formData, workingHours: 0, rate: 0, description: '', startReading: undefined, closeReading: undefined });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">External Services (Machines)</h1>
          <p className="text-slate-500 text-sm">Track excavator, drilling, and JCB work logs</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-semibold shadow-lg shadow-indigo-200 transition-all active:scale-95"
        >
          <Activity size={18} />
          Log Machine Work
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-white">
        <div className="bg-slate-900 p-4 rounded-2xl shadow-sm border border-slate-800 flex items-center gap-4">
           <div className="p-3 bg-indigo-600 rounded-xl"><Wrench size={24} /></div>
           <div>
             <p className="text-[10px] uppercase font-bold opacity-70">Excavator Cost</p>
             <p className="text-xl font-black">{formatCurrency(services?.filter(s => s.serviceType === 'Excavator').reduce((acc, s) => acc + s.amount, 0) || 0)}</p>
           </div>
        </div>
        <div className="bg-slate-900 p-4 rounded-2xl shadow-sm border border-slate-800 flex items-center gap-4">
           <div className="p-3 bg-emerald-600 rounded-xl"><HardHat size={24} /></div>
           <div>
             <p className="text-[10px] uppercase font-bold opacity-70">JCB / Loader</p>
             <p className="text-xl font-black">{formatCurrency(services?.filter(s => s.serviceType === 'JCB').reduce((acc, s) => acc + s.amount, 0) || 0)}</p>
           </div>
        </div>
        <div className="bg-slate-900 p-4 rounded-2xl shadow-sm border border-slate-800 flex items-center gap-4">
           <div className="p-3 bg-rose-600 rounded-xl"><Clock size={24} /></div>
           <div>
             <p className="text-[10px] uppercase font-bold opacity-70">Total Hours</p>
             <p className="text-xl font-black">{services?.reduce((acc, s) => acc + (s.workingHours || 0), 0).toFixed(1)} hrs</p>
           </div>
        </div>
         <div className="bg-slate-900 p-4 rounded-2xl shadow-sm border border-slate-800 flex items-center gap-4">
           <div className="p-3 bg-amber-600 rounded-xl"><Fuel size={24} /></div>
           <div>
             <p className="text-[10px] uppercase font-bold opacity-70">Site Location</p>
             <p className="text-xl font-black truncate">Multiple Sites</p>
           </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Machine / Provider</th>
                <th className="px-6 py-4">Work Details</th>
                <th className="px-6 py-4">Readings (S/C)</th>
                <th className="px-6 py-4">Utilization</th>
                <th className="px-6 py-4 text-right">Service Cost</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-sm">
              {!services || services.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400 italic">No machine service logs found.</td>
                </tr>
              ) : (
                services.map((tx) => {
                  const provider = serviceProviders?.find(s => s.id === tx.partyId);
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="px-6 py-4 text-slate-500">{formatDate(tx.date)}</td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">{tx.serviceType}</span>
                          <span className="text-xs text-slate-500">{provider?.name || "Private Owner"}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                           <div className="flex flex-col">
                             <span className="text-[10px] font-bold uppercase text-slate-400">Loc: {tx.siteLocation}</span>
                             <div className="flex gap-1.5 mt-1">
                                {tx.dieselProvided && <span className="bg-blue-50 text-blue-600 px-1 py-0.5 rounded-[4px] text-[8px] font-black uppercase">Diesel ON</span>}
                                {tx.operatorIncluded && <span className="bg-indigo-50 text-indigo-600 px-1 py-0.5 rounded-[4px] text-[8px] font-black uppercase">OP INC</span>}
                             </div>
                           </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                         <div className="flex flex-col text-[10px] font-bold text-slate-500">
                           <span>S: {tx.startReading ?? 'N/A'}</span>
                           <span>C: {tx.closeReading ?? 'N/A'}</span>
                         </div>
                      </td>
                      <td className="px-6 py-4">
                         <div className="flex items-center gap-1.5 text-slate-700 font-bold">
                           <Clock size={12} className="text-slate-400" />
                           {tx.workingHours} hrs
                         </div>
                      </td>
                      <td className="px-6 py-4 text-right font-black text-rose-600">
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button 
                             onClick={() => db.transactions.delete(tx.id!)}
                             className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                           >
                            <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Log External Machine Work" className="max-w-xl">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Work Date</label>
              <input 
                type="date" 
                defaultValue={new Date().toISOString().split('T')[0]}
                onChange={(e) => setFormData({...formData, date: new Date(e.target.value).getTime()})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Service Provider</label>
              <select 
                required
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
                onChange={(e) => setFormData({...formData, partyId: Number(e.target.value)})}
              >
                <option value="">Select Provider</option>
                {serviceProviders?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Service Item</label>
              <select 
                required
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
                onChange={(e) => handleItemChange(e.target.value)}
              >
                <option value="">Select Service</option>
                {serviceItems?.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Start Reading</label>
              <input 
                type="number"
                step="0.01"
                placeholder="0.00"
                value={formData.startReading || ''}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                onChange={(e) => setFormData({...formData, startReading: Number(e.target.value)})}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Close Reading</label>
              <input 
                type="number"
                step="0.01"
                placeholder="0.00"
                value={formData.closeReading || ''}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                onChange={(e) => setFormData({...formData, closeReading: Number(e.target.value)})}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Site Location / Remarks</label>
              <input 
                placeholder="e.g. Crusher Site Section B"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 uppercase text-xs font-bold"
                onChange={(e) => setFormData({...formData, siteLocation: e.target.value})}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 p-4 bg-slate-900 rounded-2xl border border-slate-800 text-white">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Working Hours / Units</label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                <input 
                  type="number"
                  step="0.1"
                  placeholder="0.0"
                  value={calculateHoursFromReadings(formData.startReading, formData.closeReading) || ''}
                  readOnly={typeof formData.startReading === 'number' && typeof formData.closeReading === 'number'}
                  className={cn(
                    "w-full pl-10 pr-4 py-2.5 border border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-black text-lg",
                    typeof formData.startReading === 'number' && typeof formData.closeReading === 'number' ? "bg-slate-700 text-indigo-400" : "bg-slate-800 text-white"
                  )}
                  onChange={(e) => setFormData({...formData, workingHours: Number(e.target.value)})}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Rate (Per Hr/Unit)</label>
              <div className="relative">
                <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                <input 
                  type="number"
                  placeholder="0.00"
                  value={formData.rate}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-black text-lg"
                  onChange={(e) => setFormData({...formData, rate: Number(e.target.value)})}
                />
              </div>
            </div>
          </div>

          <div className="flex gap-8 px-2">
             <label className="flex items-center gap-3 cursor-pointer group">
                <input 
                  type="checkbox" 
                  checked={formData.dieselProvided}
                  onChange={(e) => setFormData({...formData, dieselProvided: e.target.checked})}
                  className="w-5 h-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                   <p className="text-sm font-bold text-slate-700">Diesel Provided</p>
                   <p className="text-[10px] text-slate-400 uppercase">Fuel from our plant</p>
                </div>
             </label>
             <label className="flex items-center gap-3 cursor-pointer group">
                <input 
                  type="checkbox" 
                  checked={formData.operatorIncluded}
                  onChange={(e) => setFormData({...formData, operatorIncluded: e.target.checked})}
                  className="w-5 h-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                  <p className="text-sm font-bold text-slate-700">Operator Included</p>
                  <p className="text-[10px] text-slate-400 uppercase">Provider's personnel</p>
                </div>
             </label>
          </div>

          <div className="bg-rose-50 p-4 rounded-xl border border-rose-100 flex items-center justify-between">
             <span className="text-sm font-black text-rose-800 uppercase tracking-tight">Estimated Service Charge</span>
             <span className="text-2xl font-black text-rose-900">{formatCurrency(calculateTotal())}</span>
          </div>

          <div className="pt-2 flex gap-3">
            <button 
              type="button" 
              onClick={() => setIsModalOpen(false)}
              className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50"
            >
              Cancel
            </button>
            <button 
              type="submit"
              className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all active:scale-95"
            >
              Log Work & Balance
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
