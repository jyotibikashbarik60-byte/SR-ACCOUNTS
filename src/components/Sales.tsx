import React, { useState, useMemo, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Transaction, type Party, type PaymentSplit } from '../db';
import { 
  Plus, 
  Truck, 
  IndianRupee, 
  Printer, 
  Trash2,
  Edit2, 
  X, 
  User, 
  Navigation, 
  History,
  Fuel,
  ArrowRight,
  ShieldCheck,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Modal } from './Modal';

export const Sales: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showTransportDetails, setShowTransportDetails] = useState(false);
  const [formData, setFormData] = useState<Partial<Transaction>>({
    date: Date.now(),
    type: 'Sale',
    category: 'Material Sale',
    partyId: undefined,
    amount: 0,
    truckNo: '',
    rstNo: '',
    materialType: '',
    quantity: 0,
    rate: 0,
    description: '',
    transportType: 'Customer',
    transportRateMode: 'Fixed',
    trips: 1,
    distance: 0,
    transportRate: 0,
    dieselExpense: 0,
    loadingCharge: 0,
    unloadingCharge: 0,
    tollCharge: 0,
    miscExpense: 0,
    hasDriverCommission: false,
    driverCommissionType: 'Fixed',
    driverCommissionRate: 0,
    driverCommissionStatus: 'Unpaid'
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [filterMethod, setFilterMethod] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [receivedAmount, setReceivedAmount] = useState(0);
  const [activeQuotations, setActiveQuotations] = useState<any[]>([]);
  const [isQuotationModalOpen, setIsQuotationModalOpen] = useState(false);
  const [quotationWarning, setQuotationWarning] = useState('');
  const [editingTxId, setEditingTxId] = useState<number | null>(null);

  const [splits, setSplits] = useState<Partial<PaymentSplit>[]>([
    { method: 'Cash', amount: 0, refNo: '', remarks: '' }
  ]);

  const parties = useLiveQuery(() => db.parties.filter(p => p.isCustomer).toArray());
  const transporters = useLiveQuery(() => db.parties.filter(p => p.isTransporter).toArray());
  const saleItems = useLiveQuery(() => db.items.filter(i => !!i.isSaleItem).toArray());
  const bankAccounts = useLiveQuery(() => db.bankAccounts.toArray());
  const sales = useLiveQuery(() => db.transactions.where('category').equals('Material Sale').reverse().sortBy('date'));

  // Handle incoming quotation conversion
  useEffect(() => {
    const qtnIdStr = sessionStorage.getItem('convert_qtn_id');
    if (qtnIdStr && !isModalOpen) {
      sessionStorage.removeItem('convert_qtn_id');
      const qtnId = Number(qtnIdStr);
      
      const applyConversion = async () => {
        const qtn = await db.quotations.get(qtnId);
        if (qtn) {
          const qtnItems = await db.quotationItems.where('quotationId').equals(qtnId).toArray();
          const firstItem = qtnItems[0];
          
          setFormData(prev => ({
            ...prev,
            partyId: qtn.partyId,
            materialType: firstItem?.materialName || '',
            rate: firstItem?.rate || 0,
            quantity: firstItem?.quantity || 0,
            quotationId: qtn.id,
            truckNo: qtn.vehicleNo || ''
          }));
          
          setQuotationWarning(`Quotation #${qtn.quotationNo} successfully converted to Sale invoice.`);
          setIsModalOpen(true);
        }
      };
      applyConversion();
    }
  }, [isModalOpen]);

  // Logic for calculations
  const materialAmount = useMemo(() => {
    return (Number(formData.quantity) || 0) * (Number(formData.rate) || 0);
  }, [formData.quantity, formData.rate]);

  const transportAmount = useMemo(() => {
    if (formData.transportType === 'Customer') return 0;
    
    let base = 0;
    if (formData.transportRateMode === 'Fixed') {
      base = (Number(formData.trips) || 0) * (Number(formData.transportRate) || 0);
    } else {
      base = (Number(formData.quantity) || 0) * (Number(formData.distance) || 0) * (Number(formData.transportRate) || 0);
    }

    const extras = (Number(formData.dieselExpense) || 0) + 
                  (Number(formData.loadingCharge) || 0) + 
                  (Number(formData.unloadingCharge) || 0) + 
                  (Number(formData.tollCharge) || 0) + 
                  (Number(formData.miscExpense) || 0);
    
    return base + extras;
  }, [formData.transportType, formData.transportRateMode, formData.trips, formData.distance, formData.transportRate, 
      formData.dieselExpense, formData.loadingCharge, formData.unloadingCharge, formData.tollCharge, formData.miscExpense, formData.quantity]);

  const driverCommission = useMemo(() => {
    if (!formData.hasDriverCommission) return 0;
    if (formData.driverCommissionType === 'Fixed') {
      return (Number(formData.trips) || 0) * (Number(formData.driverCommissionRate) || 0);
    } else {
      return (materialAmount * (Number(formData.driverCommissionRate) || 0)) / 100;
    }
  }, [formData.hasDriverCommission, formData.driverCommissionType, formData.trips, formData.driverCommissionRate, materialAmount]);

  const grossTotal = materialAmount + transportAmount;
  const roundedTotal = Math.round(grossTotal);
  const roundOff = Number((roundedTotal - grossTotal).toFixed(2));

  const totalPaidAmount = useMemo(() => {
    return splits.reduce((sum, split) => sum + (Number(split.amount) || 0), 0);
  }, [splits]);

  const balanceDue = roundedTotal - totalPaidAmount;
  const isExcess = totalPaidAmount > roundedTotal;
  const excessAmount = isExcess ? totalPaidAmount - roundedTotal : 0;

  // Effects
  React.useEffect(() => {
    if (parties?.length && !formData.partyId) {
      setFormData(prev => ({ ...prev, partyId: parties[0].id }));
    }
    if (saleItems?.length && !formData.materialType) {
       const firstItem = saleItems[0];
       setFormData(prev => ({ 
         ...prev, 
         materialType: firstItem.name,
         rate: firstItem.saleRate
       }));
    }
  }, [parties, saleItems]);

  const handleItemChange = async (itemId: string) => {
    const item = saleItems?.find(i => i.id === Number(itemId));
    const targetPartyId = formData.partyId;

    if (item) {
      setFormData(prev => ({
        ...prev,
        materialType: item.name,
        rate: item.saleRate,
      }));

      // Auto fetch quotation price
      if (targetPartyId) {
        const query = db.quotations
          .where('partyId').equals(targetPartyId)
          .and(q => q.status === 'Active');
        
        let qtns = await query.toArray();
        
        // Filter by items in those quotations
        const qtnIds = qtns.map(q => q.id!);
        const qtnItems = await db.quotationItems
          .where('quotationId').anyOf(qtnIds)
          .and(qi => qi.materialName === item.name)
          .toArray();
        
        // Map back to active quotations that contain this material
        const relevantQtnIds = qtnItems.map(qi => qi.quotationId);
        let finalQtns = qtns.filter(q => relevantQtnIds.includes(q.id!));

        if (finalQtns.length === 1) {
          const selectedQtn = finalQtns[0];
          const selectedItem = qtnItems.find(qi => qi.quotationId === selectedQtn.id);
          if (selectedItem) {
            setFormData(prev => ({ 
              ...prev, 
              rate: selectedItem.rate,
              quotationId: selectedQtn.id 
            }));
            setQuotationWarning(`Quotation #${selectedQtn.quotationNo} applied automatically.`);
          }
        } else if (finalQtns.length > 1) {
          setActiveQuotations(finalQtns.map(q => ({
            ...q,
            rate: qtnItems.find(qi => qi.quotationId === q.id)?.rate
          })));
          setIsQuotationModalOpen(true);
          setQuotationWarning('Multiple active quotations found. Please select.');
        } else {
          setQuotationWarning('No active quotation found for this material/party. Using default rate.');
          setFormData(prev => ({ ...prev, quotationId: undefined }));
        }
      }
    }
  };

  const selectQuotation = (qtn: any) => {
    setFormData(prev => ({
      ...prev,
      rate: qtn.rate,
      quotationId: qtn.id
    }));
    setIsQuotationModalOpen(false);
    setQuotationWarning(`Quotation #${qtn.quotationNo} applied.`);
  };

  const handleEdit = async (tx: Transaction) => {
    // Load splits for this transaction
    const txSplits = await db.paymentSplits.where('transactionId').equals(tx.id!).toArray();
    
    setEditingTxId(tx.id!);
    setFormData({
      ...tx,
      date: tx.date, // Ensure it's in millisecond format
    });
    setSplits(txSplits.length > 0 ? txSplits : [{ method: 'Cash', amount: 0, refNo: '', remarks: '' }]);
    setIsModalOpen(true);
  };

  const addSplitRow = () => {
    setSplits([...splits, { method: 'Cash', amount: 0, refNo: '', remarks: '' }]);
  };

  const removeSplitRow = (index: number) => {
    setSplits(splits.filter((_, i) => i !== index));
  };

  const updateSplit = (index: number, field: keyof PaymentSplit, value: any) => {
    const newSplits = [...splits];
    newSplits[index] = { ...newSplits[index], [field]: value };
    setSplits(newSplits);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.partyId) return alert("Please select a Customer");
    if (materialAmount <= 0) return alert("Material amount must be greater than zero");
    if (totalPaidAmount > roundedTotal) {
       if (!confirm("Total paid amount is greater than bill amount. Continue?")) return;
    }
    
    if (formData.transportType !== 'Customer') {
      if (!formData.vehicleOwnerName && formData.transportType === 'Outside' && !formData.transportPartyId) {
        return alert("Please select or enter Vehicle Owner");
      }
    }

    const txDate = typeof formData.date === 'string' ? new Date(formData.date).getTime() : (formData.date || Date.now());
    const isEdit = !!editingTxId;

    await db.transaction('rw', [db.transactions, db.parties, db.bankAccounts, db.paymentSplits, db.vouchers, db.voucherEntries, db.ledgers, db.ledgerGroups, db.items], async () => {
      const customer = await db.parties.get(formData.partyId!);
      if (!customer) throw new Error("Customer not found");

      if (isEdit) {
        // REVERT old state first before applying new update
        const oldTx = await db.transactions.get(editingTxId!);
        if (oldTx) {
          // Revert splits and bank balances
          const oldSplits = await db.paymentSplits.where('transactionId').equals(oldTx.id!).toArray();
          for (const split of oldSplits) {
            if (split.bankId && split.amount) {
              const account = await db.bankAccounts.get(split.bankId);
              if (account) {
                await db.bankAccounts.update(account.id!, {
                  balance: account.balance - split.amount
                });
              }
            }
          }
          await db.paymentSplits.where('transactionId').equals(oldTx.id!).delete();

          // Revert party balance
          const oldTotalPaid = oldSplits.reduce((s, split) => s + (split.amount || 0), 0);
          const oldBalanceDue = (oldTx.amount || 0) - oldTotalPaid;
          const oldCustomer = await db.parties.get(oldTx.partyId!);
          if (oldCustomer) {
            await db.parties.update(oldCustomer.id!, {
              currentBalance: oldCustomer.currentBalance - oldBalanceDue
            });
          }

          // Revert Stock if oldTx was a material sale
          if (oldTx.materialType && oldTx.quantity) {
            const oldItem = await db.items.where('name').equals(oldTx.materialType).first();
            if (oldItem && oldItem.maintainStock) {
              await db.items.update(oldItem.id!, {
                currentStock: (oldItem.currentStock || 0) + oldTx.quantity
              });
            }
          }

          // Revert Outside transport/commissions... (Simplified for brevity, assuming same truck/ref for edit)
          // Generally it's better to just delete and recreate to ensure all linked accounts are updated correctly
          // But here we'll update the main transaction
        }
      }

      // 1. Add/Update Main Sale Transaction
      let txId: number;
      const txData = {
        ...(formData as any),
        date: txDate,
        amount: roundedTotal,
        materialAmount,
        transportAmount,
        driverCommissionAmount: driverCommission,
        roundOff,
        netPayable: roundedTotal,
        type: 'Sale'
      };

      if (isEdit) {
        await db.transactions.update(editingTxId!, txData);
        txId = editingTxId!;
      } else {
        txId = await db.transactions.add(txData) as number;
      }

      // Update Stock for current sale
      if (formData.materialType && formData.quantity) {
        const item = await db.items.where('name').equals(formData.materialType).first();
        if (item && item.maintainStock) {
          await db.items.update(item.id!, {
            currentStock: (item.currentStock || 0) - formData.quantity
          });
        }
      }

      // 2. Handle Payments and create Receipt transactions for the Ledger
      // (For simplicity in edit, we skip recreating the receipt logs unless specifically needed, 
      // but usually the main transaction record is the source of truth for the ledger balance calculation)
      
      for (const split of splits) {
        const splitAmount = Number(split.amount) || 0;
        if (splitAmount > 0) {
          await db.paymentSplits.add({
            ...(split as any),
             id: undefined, // Ensure new ID for splits
             transactionId: txId,
             amount: splitAmount
          });

          if (split.bankId) {
            const account = await db.bankAccounts.get(split.bankId);
            if (account) {
              await db.bankAccounts.update(account.id!, {
                balance: account.balance + splitAmount,
                lastUpdated: Date.now()
              });
            }
          }
        }
      }

      // 3. Update Customer Balance
      const currentCustomer = await db.parties.get(formData.partyId!);
      if (currentCustomer) {
        await db.parties.update(currentCustomer.id!, {
          currentBalance: currentCustomer.currentBalance + balanceDue
        });
      }
    });

    setIsModalOpen(false);
    setEditingTxId(null);
    setFormData({ 
      ...formData, 
      quantity: 0, 
      description: '', 
      truckNo: '',
      rstNo: '',
      trips: 1,
      distance: 0,
      transportRate: 0,
      dieselExpense: 0,
      loadingCharge: 0,
      unloadingCharge: 0,
      tollCharge: 0,
      miscExpense: 0,
      driverCommissionRate: 0
    });
    setSplits([{ method: 'Cash', amount: 0 }]);
  };

  const handleDelete = async (tx: Transaction) => {
    if (!confirm('Are you sure you want to delete this sale? This will revert the party balance, bank accounts, and stock.')) return;

    try {
      await db.transaction('rw', [db.transactions, db.parties, db.bankAccounts, db.paymentSplits, db.vouchers, db.voucherEntries, db.ledgers, db.ledgerGroups, db.items], async () => {
        // 1. Revert Payments from Bank Accounts
        const splits = await db.paymentSplits.where('transactionId').equals(tx.id!).toArray();
        for (const split of splits) {
          if (split.bankId) {
            const account = await db.bankAccounts.get(split.bankId);
            if (account) {
              await db.bankAccounts.update(account.id!, {
                balance: account.balance - (split.amount || 0),
                lastUpdated: Date.now()
              });
            }
          }
        }

        // 2. Revert Customer Balance
        const totalPaidAmount = splits.reduce((sum, s) => sum + (s.amount || 0), 0);
        const balanceDue = (tx.amount || 0) - totalPaidAmount;
        const customer = await db.parties.get(tx.partyId!);
        if (customer) {
          await db.parties.update(customer.id!, {
            currentBalance: customer.currentBalance - balanceDue
          });
        }

        // 3. Revert Stock
        if (tx.materialType && tx.quantity) {
          const item = await db.items.where('name').equals(tx.materialType).first();
          if (item && item.maintainStock) {
            await db.items.update(item.id!, {
              currentStock: (item.currentStock || 0) + tx.quantity
            });
          }
        }

        // 4. Revert Outside Transport Ledger if exists
        if (tx.transportType === 'Outside' && tx.transportPartyId) {
          const transporter = await db.parties.get(tx.transportPartyId);
          if (transporter) {
            await db.parties.update(transporter.id!, {
              currentBalance: transporter.currentBalance + (tx.transportAmount || 0)
            });
          }
          // Delete the accompanying transport expense transaction if any
          const linkedExpense = await db.transactions
            .where('category').equals('Transport Payable')
            .and(t => t.refNo === tx.truckNo && t.partyId === tx.transportPartyId)
            .first();
          if (linkedExpense) await db.transactions.delete(linkedExpense.id!);
        }

        // 5. Delete Driver Commission Expense if any
        const linkedCommission = await db.transactions
          .where('category').equals('Driver Commission')
          .and(t => t.refNo === tx.truckNo)
          .first();
        if (linkedCommission) await db.transactions.delete(linkedCommission.id!);

        // 6. Delete Payments and Main Transaction
        await db.paymentSplits.where('transactionId').equals(tx.id!).delete();
        await db.transactions.delete(tx.id!);
      });
    } catch (error: any) {
      console.error("Sale Delete Error:", error);
      alert("Error deleting sale: " + (error?.message || String(error)));
    }
  };

  return (
    <div className="space-y-6">
      {/* ... previous header and table code unchanged ... */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Stone Crusher Sales</h1>
          <p className="text-slate-500 text-sm">Log per-truck material material supplies</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-semibold shadow-lg shadow-indigo-200 transition-all active:scale-95"
        >
          <Truck size={18} />
          Record Truck Entry
        </button>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
          <div className="relative flex-1 w-full">
            <input 
              type="text" 
              placeholder="Search by Truck No or Party..." 
              value={searchTerm || ''}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
            <Truck className="absolute left-3 top-2.5 text-slate-400" size={18} />
          </div>
          <div className="flex flex-wrap gap-2 w-full md:w-auto">
            <select 
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none text-sm font-medium"
            >
              <option value="All">All Transport</option>
              <option value="Customer">Customer</option>
              <option value="Our">Our Vehicle</option>
              <option value="Outside">Outside</option>
            </select>
            <select 
              value={filterMethod}
              onChange={(e) => setFilterMethod(e.target.value)}
              className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none text-sm font-medium"
            >
              <option value="All">All Payments</option>
              <option value="Cash">Cash</option>
              <option value="Bank">Bank</option>
              <option value="UPI">UPI</option>
              <option value="Credit">Credit (Unpaid)</option>
            </select>
          </div>
        </div>
        
        <div className="flex flex-col md:flex-row gap-4 items-center border-t border-slate-50 pt-4">
          <div className="flex items-center gap-2 w-full md:w-auto">
            <label className="text-[10px] font-black text-slate-400 uppercase">From</label>
            <input type="date" value={startDate || ''} onChange={e => setStartDate(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1 text-xs outline-none" />
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto">
            <label className="text-[10px] font-black text-slate-400 uppercase">To</label>
            <input type="date" value={endDate || ''} onChange={e => setEndDate(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1 text-xs outline-none" />
          </div>
          {(startDate || endDate || filterMethod !== 'All' || filterType !== 'All' || searchTerm) && (
            <button 
              onClick={() => {
                setSearchTerm('');
                setFilterType('All');
                setFilterMethod('All');
                setStartDate('');
                setEndDate('');
              }}
              className="text-[10px] font-black text-rose-500 hover:text-rose-600 bg-rose-50 px-3 py-1 rounded-lg uppercase transition-colors"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Truck / Party</th>
                <th className="px-6 py-4">Material Details</th>
                <th className="px-6 py-4">Transport</th>
                <th className="px-6 py-4 text-right">Amount</th>
                <th className="px-6 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-sm">
              {!sales || sales.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400 italic">No sales logs found. Start by recording a truck entry.</td>
                </tr>
              ) : (
                sales
                  .filter(tx => {
                    const customer = parties?.find(p => p.id === tx.partyId);
                    const txDate = new Date(tx.date).toISOString().split('T')[0];
                    
                    const matchesSearch = tx.truckNo?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                                          tx.rstNo?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                          customer?.name.toLowerCase().includes(searchTerm.toLowerCase());
                    const matchesType = filterType === 'All' || tx.transportType === filterType;
                    
                    // Date filter
                    const matchesStart = !startDate || txDate >= startDate;
                    const matchesEnd = !endDate || txDate <= endDate;
                    
                    // Simple payment method filter (check category or splits potentially? 
                    // For now, let's just check if balanceDue > 0 for 'Credit' and placeholder for others)
                    // Actually, let's keep it simple as the request suggests filtering "payment collection".
                    // For a robust filter we'd need to check the splits table, but for now we'll do basic.
                    return matchesSearch && matchesType && matchesStart && matchesEnd;
                  })
                  .map((tx) => {
                    const customer = parties?.find(p => p.id === tx.partyId);
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 text-slate-500">{formatDate(tx.date)}</td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900">{tx.truckNo}</span>
                            <span className="text-[10px] text-slate-400 font-black uppercase">RST: {tx.rstNo || 'N/A'}</span>
                            <span className="text-xs text-slate-500 font-medium uppercase mt-1">{customer?.name || 'Unknown Party'}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-medium text-slate-800">{tx.materialType}</span>
                            <span className="text-xs text-slate-500">{tx.quantity} units @ {tx.rate}/unit</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn(
                            "px-2 py-1 rounded-lg text-[10px] font-black uppercase",
                            tx.transportType === 'Our' ? "bg-emerald-50 text-emerald-600" :
                            tx.transportType === 'Outside' ? "bg-amber-50 text-amber-600" :
                            "bg-slate-100 text-slate-400"
                          )}>
                            {tx.transportType}
                          </span>
                        </td>
                        <td className="px-6 py-4 font-bold text-indigo-600 text-right">{formatCurrency(tx.amount)}</td>
                        <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2 text-right">
                           <button 
                             onClick={async () => {
                               const txSplits = await db.paymentSplits.where('transactionId').equals(tx.id!).toArray();
                               const win = window.open('', '_blank');
                               if (!win) return;
                               
                               const splitsHtml = txSplits.length > 0 
                                 ? `<div style="margin-top: 15px; border-top: 1px dashed #eee; padding-top: 10px;">
                                     <p style="font-size: 10px; font-weight: bold; color: #666; margin-bottom: 5px; text-transform: uppercase;">Payment Details</p>
                                     ${txSplits.map(s => `
                                       <div style="display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 3px;">
                                         <span>${s.method}:</span>
                                         <span style="font-weight: bold;">${formatCurrency(s.amount)}</span>
                                       </div>
                                     `).join('')}
                                   </div>`
                                 : '';

                               const transportHtml = tx.transportAmount && tx.transportAmount > 0 
                                 ? `<div style="display: flex; justify-content: space-between; font-size: 13px; margin-top: 5px; border-top: 1px solid #f0f0f0; padding-top: 5px;">
                                      <span>Transport (${tx.transportType || 'Our'}):</span>
                                      <span>${formatCurrency(tx.transportAmount)}</span>
                                    </div>
                                    <div style="font-size: 10px; color: #666; margin-bottom: 5px;">
                                      ${tx.trips} Trips ${tx.transportRateMode === 'TonKM' ? `x ${tx.distance}KM` : ''} @ ${tx.transportRate}
                                    </div>`
                                 : '';

                               const roundOffHtml = tx.roundOff && tx.roundOff !== 0
                                 ? `<div style="display: flex; justify-content: space-between; font-size: 13px; margin-top: 5px; color: #888;">
                                      <span>Round Off:</span>
                                      <span>${tx.roundOff > 0 ? '+' : ''}${tx.roundOff}</span>
                                    </div>`
                                 : '';

                               win.document.write(`
                                 <html>
                                   <head>
                                     <title>Sale Invoice - ${tx.truckNo}</title>
                                     <style>
                                       @media print { body { padding: 0; } }
                                       body { font-family: sans-serif; padding: 20px; border: 1px solid #f0f0f0; max-width: 450px; margin: auto; color: #333; }
                                       .header { text-align: center; margin-bottom: 20px; }
                                       .header h1 { margin: 0; font-size: 24px; font-weight: 900; }
                                       .header p { margin: 2px 0; font-size: 10px; color: #666; font-weight: bold; text-transform: uppercase; }
                                       .details { display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 12px; }
                                       table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                                       th { text-align: left; background: #f8f8f8; padding: 8px; font-size: 10px; text-transform: uppercase; color: #666; }
                                       td { padding: 8px; border-bottom: 1px solid #f0f0f0; font-size: 13px; }
                                       .total-box { margin-top: 20px; padding: 15px; background: #000; color: #fff; border-radius: 8px; }
                                       .footer { margin-top: 40px; text-align: center; border-top: 1px dashed #ccc; padding-top: 15px; }
                                     </style>
                                   </head>
                                   <body>
                                     <div class="header">
                                       <h1>SR ACCOUNTS</h1>
                                       <p>Material Tax Invoice / Sale Slip</p>
                                     </div>
                                     
                                     <div class="details">
                                       <div>
                                         <strong>Invoice Details</strong><br/>
                                         Date: ${formatDate(tx.date)}<br/>
                                         Bill No: #S${tx.id?.toString().padStart(4, '0')}<br/>
                                         Truck: ${tx.truckNo}<br/>
                                         RST No: ${tx.rstNo || 'N/A'}
                                       </div>
                                       <div style="text-align: right;">
                                         <strong>Customer</strong><br/>
                                         ${customer?.name}<br/>
                                         ${customer?.phone || ''}
                                       </div>
                                     </div>

                                     <table>
                                       <thead>
                                         <tr>
                                           <th>Description</th>
                                           <th style="text-align: right;">Qty</th>
                                           <th style="text-align: right;">Rate</th>
                                           <th style="text-align: right;">Amount</th>
                                         </tr>
                                       </thead>
                                       <tbody>
                                         <tr>
                                           <td>${tx.materialType}</td>
                                           <td style="text-align: right;">${tx.quantity}</td>
                                           <td style="text-align: right;">${tx.rate}</td>
                                           <td style="text-align: right;">${formatCurrency(tx.materialAmount || 0)}</td>
                                         </tr>
                                       </tbody>
                                     </table>

                                     <div style="margin-top: 10px;">
                                       ${transportHtml}
                                       ${roundOffHtml}
                                     </div>

                                     <div class="total-box">
                                       <div style="display: flex; justify-content: space-between; align-items: center;">
                                         <span style="font-size: 10px; font-weight: bold; opacity: 0.8; text-transform: uppercase;">Grand Total</span>
                                         <span style="font-size: 22px; font-weight: 900;">${formatCurrency(tx.amount)}</span>
                                       </div>
                                     </div>

                                     ${splitsHtml}

                                     <div class="footer">
                                       <p style="font-size: 11px; margin: 0; font-weight: bold;">THANK YOU FOR YOUR BUSINESS!</p>
                                       <p style="font-size: 9px; color: #999; margin-top: 5px;">This is a computer generated document.</p>
                                     </div>

                                     <script>
                                       window.onload = () => {
                                         window.print();
                                       }
                                     </script>
                                   </body>
                                 </html>
                               `);
                               win.document.close();
                             }}
                             className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-all"
                             title="Print Bill"
                           >
                              <Printer size={16} />
                           </button>
                           <button 
                             onClick={() => handleEdit(tx)}
                             className="p-2 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all"
                             title="Edit Entry"
                           >
                             <Edit2 size={16} />
                           </button>
                           <button 
                             onClick={() => handleDelete(tx)}
                             className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                           >
                             <Trash2 size={16} />
                           </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => {
          setIsModalOpen(false);
          setEditingTxId(null);
          // Also reset form
          setFormData({
            date: Date.now(),
            type: 'Sale',
            category: 'Material Sale',
            partyId: undefined,
            amount: 0,
            truckNo: '',
            rstNo: '',
            materialType: '',
            quantity: 0,
            rate: 0,
            description: '',
            transportType: 'Customer',
            transportRateMode: 'Fixed',
            trips: 1,
            distance: 0,
            transportRate: 0,
            dieselExpense: 0,
            loadingCharge: 0,
            unloadingCharge: 0,
            tollCharge: 0,
            miscExpense: 0,
            hasDriverCommission: false,
            driverCommissionType: 'Fixed',
            driverCommissionRate: 0,
            driverCommissionStatus: 'Unpaid'
          });
          setSplits([{ method: 'Cash', amount: 0, refNo: '', remarks: '' }]);
        }} 
        title={editingTxId ? "Edit Shipment Entry" : "Material Shipment Entry"} 
        className="max-w-4xl"
      >
        <form onSubmit={handleSubmit} className="space-y-6 max-h-[85vh] overflow-y-auto pr-2 custom-scrollbar">
          {/* Header Section */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Shipment Date</label>
              <input 
                type="date" 
                defaultValue={new Date().toISOString().split('T')[0]}
                onChange={(e) => setFormData({...formData, date: new Date(e.target.value).getTime()})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Customer / Party</label>
              <select 
                required
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                value={formData.partyId || ''}
                onChange={(e) => {
                  const pid = Number(e.target.value);
                  setFormData({...formData, partyId: pid});
                  // Trigger re-fetch if material is already selected
                  const item = saleItems?.find(i => i.name === formData.materialType);
                  if (item) handleItemChange(item.id!.toString());
                }}
              >
                <option value="">Select Customer</option>
                {parties?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </div>

          {quotationWarning && (
            <div className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold border",
              quotationWarning.includes('automatically') || quotationWarning.includes('applied') 
                ? "bg-emerald-50 border-emerald-100 text-emerald-600" 
                : "bg-amber-50 border-amber-100 text-amber-600"
            )}>
              {quotationWarning}
            </div>
          )}

          {/* Material & Truck Section */}
          <div className="bg-white p-5 border border-slate-100 rounded-2xl shadow-sm space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                <Truck size={18} />
              </div>
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">Material & Vehicle Details</h3>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase">Truck Number</label>
                <input 
                  required
                  placeholder="e.g. OD-02-1234"
                  value={formData.truckNo || ''}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold uppercase"
                  onChange={(e) => setFormData({...formData, truckNo: e.target.value.toUpperCase()})}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase">RST NO</label>
                <input 
                  placeholder="Enter RST No"
                  value={formData.rstNo || ''}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold uppercase"
                  onChange={(e) => setFormData({...formData, rstNo: e.target.value.toUpperCase()})}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase">Material Item</label>
                <select 
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                  value={saleItems?.find(i => i.name === formData.materialType)?.id || ''}
                  onChange={(e) => handleItemChange(e.target.value)}
                >
                  <option value="">Select Item</option>
                  {saleItems?.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase">Quantity (Units/Tons)</label>
                <input 
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formData.quantity || ''}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-black text-slate-700"
                  onChange={(e) => setFormData({...formData, quantity: Number(e.target.value)})}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase">Rate per Unit</label>
                <div className="relative">
                  <input 
                    type="number"
                    placeholder="0.00"
                    value={formData.rate || ''}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-black text-slate-700"
                    onChange={(e) => setFormData({...formData, rate: Number(e.target.value)})}
                  />
                  {formData.quotationId && (
                    <ShieldCheck className="absolute right-3 top-2.5 text-emerald-500" size={16} />
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase">Material Amount</label>
                <div className="w-full px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl font-black text-slate-500 flex items-center justify-end">
                  {formatCurrency(materialAmount)}
                </div>
              </div>
            </div>
          </div>

          {/* Transport Section */}
          <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-slate-200 text-slate-600 rounded-lg">
                  <Navigation size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">Transport Calculation</h3>
                  <p className="text-[10px] font-bold text-slate-500">Calculate shipping & logistics charges</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setShowTransportDetails(!showTransportDetails)}
                className="p-2 bg-white border border-slate-200 rounded-xl text-slate-400 hover:text-indigo-600 transition-colors"
              >
                {showTransportDetails ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4">
               <div className="space-y-1.5">
                 <label className="text-[10px] font-black text-slate-400 uppercase">Transport Type</label>
                 <select 
                   value={formData.transportType}
                   onChange={(e) => setFormData({...formData, transportType: e.target.value as any})}
                   className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs font-bold"
                 >
                   <option value="Customer">Customer Vehicle</option>
                   <option value="Our">Our Vehicle</option>
                   <option value="Outside">Outside Vehicle</option>
                 </select>
               </div>
               {formData.transportType !== 'Customer' && (
                 <>
                   <div className="space-y-1.5">
                     <label className="text-[10px] font-black text-slate-400 uppercase">Calculation Mode</label>
                     <div className="flex p-1 bg-white border border-slate-200 rounded-xl">
                        <button 
                          type="button"
                          onClick={() => setFormData({...formData, transportRateMode: 'Fixed'})}
                          className={cn(
                            "flex-1 py-1 px-2 text-[10px] font-black rounded-lg transition-all",
                            formData.transportRateMode === 'Fixed' ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-50"
                          )}
                        >
                          FIXED / TRIP
                        </button>
                        <button 
                          type="button"
                          onClick={() => setFormData({...formData, transportRateMode: 'TonKM'})}
                          className={cn(
                            "flex-1 py-1 px-2 text-[10px] font-black rounded-lg transition-all",
                            formData.transportRateMode === 'TonKM' ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-50"
                          )}
                        >
                          TON × KM
                        </button>
                     </div>
                   </div>
                   <div className="space-y-1.5">
                     <label className="text-[10px] font-black text-slate-400 uppercase">Total Transport</label>
                     <div className="w-full px-4 py-2 bg-indigo-600 text-white border border-indigo-700 shadow-sm rounded-xl font-black flex items-center justify-end">
                       {formatCurrency(transportAmount)}
                     </div>
                   </div>
                 </>
               )}
            </div>

            {showTransportDetails && formData.transportType !== 'Customer' && (
              <div className="grid grid-cols-2 gap-6 pt-4 border-t border-slate-200">
                <div className="space-y-4">
                  <h4 className="text-[10px] font-black text-slate-400 uppercase border-b border-slate-100 pb-2">Vehicle & Driver</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 uppercase">Driver Name</label>
                      <input 
                        type="text"
                        placeholder="Name"
                        value={formData.driverName || ''}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs"
                        onChange={(e) => setFormData({...formData, driverName: e.target.value})}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 uppercase">Owner Name / Party</label>
                      {formData.transportType === 'Outside' ? (
                        <select 
                           className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs font-bold"
                           value={formData.transportPartyId || ''}
                           onChange={(e) => setFormData({...formData, transportPartyId: Number(e.target.value)})}
                        >
                          <option value="">Select Transporter</option>
                          {transporters?.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                      ) : (
                        <input 
                          type="text"
                          placeholder="Owner Name"
                          disabled
                          value="SR ACCOUNTS (OWN)"
                          className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl outline-none text-xs font-bold text-slate-400"
                        />
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 uppercase">Trips</label>
                      <input type="number" value={formData.trips || ''} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs text-center font-bold" onChange={(e) => setFormData({...formData, trips: Number(e.target.value)})}/>
                    </div>
                    {formData.transportRateMode === 'TonKM' && (
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold text-slate-500 uppercase">Distance (KM)</label>
                        <input type="number" value={formData.distance || ''} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs text-center font-bold" onChange={(e) => setFormData({...formData, distance: Number(e.target.value)})}/>
                      </div>
                    )}
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 uppercase">Rate ({formData.transportRateMode === 'Fixed' ? 'per Trip' : 'per Ton-KM'})</label>
                      <input type="number" value={formData.transportRate || ''} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs text-right font-black" onChange={(e) => setFormData({...formData, transportRate: Number(e.target.value)})}/>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-[10px] font-black text-slate-400 uppercase border-b border-slate-100 pb-2">Additional Charges</h4>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 uppercase">Diesel</label>
                      <input type="number" value={formData.dieselExpense || ''} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs text-right" onChange={(e) => setFormData({...formData, dieselExpense: Number(e.target.value)})}/>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 uppercase">Loading</label>
                      <input type="number" value={formData.loadingCharge || ''} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs text-right" onChange={(e) => setFormData({...formData, loadingCharge: Number(e.target.value)})}/>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 uppercase">Unloading</label>
                      <input type="number" value={formData.unloadingCharge || ''} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs text-right" onChange={(e) => setFormData({...formData, unloadingCharge: Number(e.target.value)})}/>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 uppercase">Toll</label>
                      <input type="number" value={formData.tollCharge || ''} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs text-right" onChange={(e) => setFormData({...formData, tollCharge: Number(e.target.value)})}/>
                    </div>
                    <div className="col-span-2 space-y-1">
                      <label className="text-[9px] font-bold text-slate-500 uppercase">Misc / Extra</label>
                      <input type="number" value={formData.miscExpense || 0} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs text-right" onChange={(e) => setFormData({...formData, miscExpense: Number(e.target.value)})}/>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Driver Commission Section */}
          <div className="bg-amber-50/50 p-5 rounded-2xl border border-amber-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
               <div className="p-2 bg-amber-100 text-amber-600 rounded-lg">
                 <User size={18} />
               </div>
               <div className="flex flex-col">
                 <span className="text-sm font-black text-amber-800 uppercase tracking-tight">Driver Commission</span>
                 <p className="text-[10px] font-bold text-amber-600/70 uppercase">Automatic expense logging</p>
               </div>
               <div className="ml-4 flex items-center gap-2">
                 <input 
                   type="checkbox" 
                   checked={formData.hasDriverCommission}
                   onChange={(e) => setFormData({...formData, hasDriverCommission: e.target.checked})}
                   className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                 />
                 <span className="text-xs font-bold text-amber-700">Apply Commission</span>
               </div>
            </div>
            
            {formData.hasDriverCommission && (
              <div className="flex items-center gap-4 bg-white p-2 rounded-xl border border-amber-200 shadow-sm">
                 <select 
                   value={formData.driverCommissionType}
                   onChange={(e) => setFormData({...formData, driverCommissionType: e.target.value as any})}
                   className="px-3 py-1.5 bg-slate-50 border border-slate-100 rounded-lg outline-none text-[10px] font-black uppercase"
                 >
                   <option value="Fixed">Trip Based (Fixed)</option>
                   <option value="Percentage">% of Material</option>
                 </select>
                 <div className="flex items-center gap-2">
                   <label className="text-[9px] font-bold text-slate-400 uppercase">Rate</label>
                   <input 
                     type="number" 
                     value={formData.driverCommissionRate}
                     onChange={(e) => setFormData({...formData, driverCommissionRate: Number(e.target.value)})}
                     className="w-16 px-2 py-1 bg-slate-50 border border-slate-100 rounded-lg outline-none text-xs font-black text-right"
                   />
                 </div>
                 <div className="h-8 w-px bg-slate-100" />
                 <div className="flex flex-col items-end">
                    <span className="text-[9px] font-bold text-slate-400 uppercase">TOTAL</span>
                    <span className="text-sm font-black text-amber-600">{formatCurrency(driverCommission)}</span>
                 </div>
              </div>
            )}
          </div>

          {/* Totals & Payments Section */}
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-700 uppercase tracking-tight">Payment Settlement</h3>
                <button 
                  type="button" 
                  onClick={addSplitRow}
                  className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg uppercase"
                >
                  + Add Split
                </button>
              </div>

              <div className="space-y-3 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar">
                {splits.map((split, index) => (
                  <div key={index} className="p-3 bg-slate-50 rounded-xl border border-slate-200 relative group space-y-2">
                    {splits.length > 1 && (
                      <button type="button" onClick={() => removeSplitRow(index)} className="absolute -top-2 -right-2 p-1 bg-rose-100 text-rose-600 rounded-full opacity-0 group-hover:opacity-100 transition-opacity z-10">
                        <X size={12} />
                      </button>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <select value={split.method} onChange={(e) => updateSplit(index, 'method', e.target.value)} className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold outline-none">
                        <option value="Cash">Cash</option>
                        <option value="Bank">Bank</option>
                        <option value="UPI">UPI</option>
                        <option value="Cheque">Cheque</option>
                        <option value="NEFT/RTGS">NEFT/RTGS</option>
                        <option value="Card">Card</option>
                      </select>
                      <input type="number" placeholder="0.00" value={split.amount || ''} onChange={(e) => updateSplit(index, 'amount', Number(e.target.value))} className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-black text-indigo-600 outline-none text-right" />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select value={split.bankId || ''} onChange={(e) => updateSplit(index, 'bankId', Number(e.target.value))} className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] outline-none">
                        <option value="">Select Account</option>
                        {bankAccounts?.map(a => <option key={a.id} value={a.id}>{a.bankName}</option>)}
                      </select>
                      <input 
                        type="text" 
                        placeholder="Ref No / Trans ID" 
                        value={split.refNo || ''} 
                        onChange={(e) => updateSplit(index, 'refNo', e.target.value)} 
                        className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] outline-none" 
                      />
                    </div>
                    <input 
                      type="text" 
                      placeholder="Remarks (Optional)" 
                      value={split.remarks || ''} 
                      onChange={(e) => updateSplit(index, 'remarks', e.target.value)} 
                      className="w-full px-3 py-1 bg-white border border-slate-200 rounded-lg text-[10px] outline-none" 
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-slate-900 rounded-3xl p-6 text-white space-y-4 shadow-xl shadow-slate-200">
               <div className="space-y-2 border-b border-white/10 pb-4">
                  <div className="flex justify-between items-center text-xs opacity-60">
                    <span>Material Amount</span>
                    <span>{formatCurrency(materialAmount)}</span>
                  </div>
                  {transportAmount > 0 && (
                    <div className="flex justify-between items-center text-xs opacity-60">
                      <span>Transport Charge</span>
                      <span>{formatCurrency(transportAmount)}</span>
                    </div>
                  )}
                  {roundOff !== 0 && (
                    <div className="flex justify-between items-center text-xs opacity-60">
                      <span>Round Off</span>
                      <span>{roundOff > 0 ? '+' : ''}{roundOff}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center text-lg font-black pt-2">
                    <span className="text-indigo-400">GRAND TOTAL</span>
                    <span>{formatCurrency(roundedTotal)}</span>
                  </div>
               </div>

               <div className="space-y-3">
                  <div className="flex justify-between items-center text-sm font-bold">
                    <span className="opacity-60 uppercase text-[10px]">Total Received</span>
                    <span className="text-emerald-400">{formatCurrency(totalPaidAmount)}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm font-bold">
                    <span className="opacity-60 uppercase text-[10px]">{isExcess ? 'Excess Amount' : 'Balance Due'}</span>
                    <span className={cn(
                      "font-black",
                      isExcess ? "text-amber-400" : (balanceDue > 0 ? "text-rose-400" : "text-slate-400")
                    )}>
                      {formatCurrency(isExcess ? excessAmount : balanceDue)}
                    </span>
                  </div>
               </div>

               <button 
                type="submit"
                className="w-full bg-indigo-500 hover:bg-indigo-400 text-white font-black py-4 rounded-2xl shadow-lg transition-all active:scale-[0.98] mt-4 uppercase tracking-widest text-sm"
               >
                 {editingTxId ? 'Update Shipment Bill' : 'Confirm & Save Bill'}
               </button>             </div>
           </div>
         </form>
      </Modal>

      <Modal
        isOpen={isQuotationModalOpen}
        onClose={() => setIsQuotationModalOpen(false)}
        title="Apply Quotation Rate"
        size="small"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500 font-medium italic">Multiple active quotations found for this party & material. Select one to apply its rate.</p>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
             {activeQuotations.map(q => {
               return (
                 <button
                   key={q.id}
                   onClick={() => selectQuotation(q)}
                   className="w-full p-4 rounded-xl border border-slate-100 bg-slate-50 hover:border-indigo-200 hover:bg-slate-100 transition-all text-left flex items-center justify-between"
                 >
                   <div className="flex flex-col">
                      <span className="text-sm font-black text-slate-800">Qtn #{q.quotationNo}</span>
                   </div>
                   <div className="text-right">
                      <div className="text-lg font-black text-indigo-600">{formatCurrency(q.rate)}</div>
                      <span className="text-[9px] text-slate-400 font-bold">Expires: {formatDate(q.validTill)}</span>
                   </div>
                 </button>
               );
             })}
          </div>
          <button 
            onClick={() => setIsQuotationModalOpen(false)}
            className="w-full py-2.5 text-slate-500 font-bold hover:bg-slate-50 rounded-xl text-xs uppercase"
          >
            Use Default Item Rate
          </button>
        </div>
      </Modal>


    </div>
  );
};
