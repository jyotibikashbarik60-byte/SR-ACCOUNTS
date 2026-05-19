import React, { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Transaction, type Party, type PaymentSplit } from '../db';
import { 
  Building2, 
  ShoppingCart, 
  Truck, 
  Plus, 
  FileUp,
  Users,
  Search, 
  Calendar, 
  IndianRupee, 
  ChevronDown,
  Info,
  Trash2,
  Edit2,
  Printer,
  X
} from 'lucide-react';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Modal } from './Modal';
import { StonePurchaseBulkUpload } from './StonePurchaseBulkUpload';

export const Purchases: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [editingTxId, setEditingTxId] = useState<number | null>(null);
  const [formData, setFormData] = useState<Partial<Transaction> & { transportPartyId?: number, isTransportIncluded?: boolean, transportAmount?: number }>({
    date: Date.now(),
    type: 'Purchase',
    purchaseType: 'Supplier',
    category: 'Material Purchase',
    materialType: '',
    quantity: 0,
    rate: 0,
    invoiceNo: `PUR-${Math.floor(Date.now() / 1000)}`,
    description: '',
    hasTransport: false,
    isTransportIncluded: true,
    transportAmount: 0,
    transportPartyId: undefined,
    transportRateMode: 'Fixed',
    totalTrips: 0,
    perTripRate: 0,
    totalTon: 0,
    perTonRate: 0,
    distance: 0,
    dieselExpense: 0,
    loadingCharge: 0,
    unloadingCharge: 0,
    tollCharge: 0
  });

  const [splits, setSplits] = useState<Partial<PaymentSplit>[]>([
    { method: 'Cash', amount: 0 }
  ]);

  const suppliers = useLiveQuery(() => db.parties.filter(p => p.isSupplier).toArray());
  const transporters = useLiveQuery(() => db.parties.filter(p => p.isTransporter).toArray());
  const items = useLiveQuery(() => db.items.filter(i => !!i.isPurchaseItem).toArray());
  const bankAccounts = useLiveQuery(() => db.bankAccounts.toArray());
  const purchases = useLiveQuery(() => db.transactions.where('type').equals('Purchase').reverse().sortBy('date'));

  // Defaults effect
  useEffect(() => {
    if (formData.purchaseType === 'Supplier' && suppliers?.length && !formData.partyId) {
      setFormData(prev => ({ ...prev, partyId: suppliers[0].id }));
    }
    if (items?.length && !formData.materialType) {
       handleItemChange(items[0].id!.toString());
    }
  }, [suppliers, items, formData.purchaseType]);

  const handleItemChange = (itemId: string) => {
    const item = items?.find(i => i.id === Number(itemId));
    if (item) {
      setFormData(prev => ({
        ...prev,
        materialType: item.name,
        rate: item.purchaseRate,
        hasTransport: item.isTransportApplicable,
        transportAmount: item.transportRate,
        transportPartyId: item.defaultTransportPartyId
      }));
    }
  };

  const handleEdit = async (tx: Transaction) => {
    // Load splits for this transaction
    const txSplits = await db.paymentSplits.where('transactionId').equals(tx.id!).toArray();
    
    setEditingTxId(tx.id!);
    setFormData({
      ...tx,
      date: tx.date,
    } as any);
    setSplits(txSplits.length > 0 ? txSplits : [{ method: 'Cash', amount: 0 }]);
    setIsModalOpen(true);
  };

  const calculateMaterialAmount = () => (formData.quantity || 0) * (formData.rate || 0);

  const calculateTransportAmount = () => {
    if (!formData.hasTransport) return 0;
    if (formData.transportRateMode === 'Per Trip') {
      return (formData.totalTrips || 0) * (formData.perTripRate || 0);
    } else if (formData.transportRateMode === 'Per Ton') {
      return (formData.totalTon || 0) * (formData.perTonRate || 0);
    }
    return Number(formData.transportAmount) || 0;
  };

  const totalAmount = useMemo(() => {
    const matAmount = calculateMaterialAmount();
    const transAmount = calculateTransportAmount();
    return matAmount + transAmount;
  }, [formData.quantity, formData.rate, formData.hasTransport, formData.transportAmount, formData.transportRateMode, formData.totalTrips, formData.perTripRate, formData.totalTon, formData.perTonRate]);

  const totalPaidAmount = useMemo(() => {
    return splits.reduce((sum, split) => sum + (Number(split.amount) || 0), 0);
  }, [splits]);

  const addSplitRow = () => {
    setSplits([...splits, { method: 'Cash', amount: 0 }]);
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
    if (formData.purchaseType === 'Supplier' && !formData.partyId) return alert("Please select a Supplier");
    if (totalAmount <= 0) return alert("Total amount must be greater than zero");

    const materialAmount = calculateMaterialAmount();
    const transportAmount = calculateTransportAmount();

    if (formData.hasTransport) {
      if (!formData.transportRateMode) return alert("Please select transport mode");
      if (formData.transportRateMode === 'Per Trip' && (!formData.totalTrips || !formData.perTripRate)) {
         return alert("Please enter trip count and rate");
      }
      if (formData.transportRateMode === 'Per Ton' && (!formData.totalTon || !formData.perTonRate)) {
         return alert("Please enter ton quantity and rate");
      }
      if (transportAmount < 0) return alert("Transport amount cannot be negative");
    }

    const txDate = typeof formData.date === 'string' ? new Date(formData.date).getTime() : (formData.date || Date.now());
    const isEdit = !!editingTxId;

    await db.transaction('rw', [db.transactions, db.parties, db.bankAccounts, db.paymentSplits, db.items, db.quotationLedgers], async () => {

      if (isEdit) {
        // REVERT original state
        const oldTx = await db.transactions.get(editingTxId!);
        if (oldTx) {
          // Revert bank balances
          const oldSplits = await db.paymentSplits.where('transactionId').equals(oldTx.id!).toArray();
          for (const split of oldSplits) {
            if (split.bankId && split.amount) {
              const acc = await db.bankAccounts.get(split.bankId);
              if (acc) {
                await db.bankAccounts.update(acc.id!, {
                  balance: acc.balance + split.amount
                });
              }
            }
          }
          await db.paymentSplits.where('transactionId').equals(oldTx.id!).delete();

          // Revert party balance
          const oldTotalPaid = oldSplits.reduce((s, split) => s + (split.amount || 0), 0);
          const oldBalanceDue = (oldTx.amount || 0) - oldTotalPaid;
          if (oldTx.partyId) {
             const party = await db.parties.get(oldTx.partyId);
             if (party) {
               await db.parties.update(party.id!, { currentBalance: party.currentBalance + oldBalanceDue });
             }
          }

          // Revert Stock
          if (oldTx.materialType) {
            const item = await db.items.where('name').equals(oldTx.materialType).first();
            if (item) {
              await db.items.update(item.id!, {
                currentStock: Math.max(0, (item.currentStock || 0) - (oldTx.quantity || 0))
              });
            }
          }
        }
      }

      // 1. Create/Update Purchase Entry
      let mainTxId: number;
      const txData = {
        ...(formData as any),
        date: txDate,
        amount: totalAmount,
        materialAmount,
        transportAmount,
        category: 'Stone Purchase',
        type: 'Purchase'
      };

      if (isEdit) {
        await db.transactions.update(editingTxId!, txData);
        mainTxId = editingTxId!;
      } else {
        mainTxId = await db.transactions.add(txData) as number;
      }

      if (formData.purchaseType === 'Supplier' && formData.partyId) {
        const party = await db.parties.get(formData.partyId);
        if (party) {
          await db.parties.update(party.id!, {
            currentBalance: party.currentBalance - (totalAmount - totalPaidAmount)
          });
        }
      }

      // Update Item Stock (General)
      if (formData.materialType) {
        const item = await db.items.where('name').equals(formData.materialType).first();
        if (item) {
          await db.items.update(item.id!, {
            currentStock: (item.currentStock || 0) + (formData.quantity || 0)
          });
        }
      }

      // 2. Add Splits and Update Bank
      for (const split of splits) {
        const amt = Number(split.amount) || 0;
        if (amt > 0) {
          await db.paymentSplits.add({
            ...(split as any),
            id: undefined,
            transactionId: mainTxId,
            amount: amt
          });

          if (split.bankId) {
            const acc = await db.bankAccounts.get(split.bankId);
            if (acc) {
              await db.bankAccounts.update(acc.id!, {
                balance: acc.balance - amt,
                lastUpdated: Date.now()
              });
            }
          }
        }
      }
    });

    setIsModalOpen(false);
    setEditingTxId(null);
    setFormData({ ...formData, quantity: 0, rate: 0, transportAmount: 0, description: '' });
    setSplits([{ method: 'Cash', amount: 0 }]);
  };

  const handleDelete = async (tx: Transaction) => {
    if (!confirm("Are you sure you want to delete this purchase? This will revert all associated balances and stock.")) return;
    
    await db.transaction('rw', [db.transactions, db.parties, db.bankAccounts, db.paymentSplits, db.vouchers, db.voucherEntries, db.ledgers, db.items], async () => {
      // 1. Revert Party Balance
      const totalPaidAmount = (await db.paymentSplits.where('transactionId').equals(tx.id!).toArray()).reduce((s, split) => s + split.amount, 0);
      const balanceDue = tx.amount - totalPaidAmount;
      if (tx.partyId) {
        const party = await db.parties.get(tx.partyId);
        if (party) {
          await db.parties.update(party.id!, {
            currentBalance: party.currentBalance + balanceDue
          });
        }
      }

      // Revert Stock
      const item = await db.items.get(tx.materialType as any); // Assuming materialType might be an ID or needs lookup
      // In this app, many records use materialName. We might need to find by name.
      const dbItem = item || (await db.items.where('name').equals(tx.materialType || '').first());
      if (dbItem) {
        await db.items.update(dbItem.id!, {
          currentStock: Math.max(0, (dbItem.currentStock || 0) - (tx.quantity || 0))
        });
      }

      // 2. Revert Share Holder Earnings
      const ledgerEntries = await db.quotationLedgers.where('quotationId').equals(tx.id!).toArray();
      for (const entry of ledgerEntries) {
         await db.quotationLedgers.delete(entry.id!);
      }

      // 3. Revert Bank Splits
      const splits = await db.paymentSplits.where('transactionId').equals(tx.id!).toArray();
      for (const split of splits) {
        if (split.bankId) {
          const bank = await db.bankAccounts.get(split.bankId);
          if (bank) {
            await db.bankAccounts.update(bank.id!, {
              balance: bank.balance + split.amount
            });
          }
        }
        await db.paymentSplits.delete(split.id!);
      }

      // 4. Revert Stock
      if (tx.materialType) {
        const item = await db.items.where('name').equals(tx.materialType).first();
        if (item) {
          await db.items.update(item.id!, {
            currentStock: Math.max(0, (item.currentStock || 0) - (tx.quantity || 0))
          });
        }
      }

      // 5. Delete the transaction itself
      await db.transactions.delete(tx.id!);
    });
  };

  const handlePrint = (tx: Transaction) => {
    const supplier = suppliers?.find(s => s.id === tx.partyId);
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = `
      <html>
        <head>
          <title>Purchase Invoice - ${tx.invoiceNo || tx.id}</title>
          <style>
            body { font-family: sans-serif; padding: 20px; color: #333; }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #eee; padding-bottom: 10px; margin-bottom: 20px; }
            .section { margin-bottom: 20px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #eee; padding: 10px; text-align: left; }
            th { background-color: #f9f9f9; }
            .total-row { font-weight: bold; background: #f5f5f5; }
            .footer { margin-top: 30px; font-size: 12px; color: #777; text-align: center; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 style="margin: 0; color: #4f46e5;">PURCHASE INVOICE</h1>
              <p>Invoice No: ${tx.invoiceNo || 'N/A'}</p>
            </div>
            <div style="text-align: right;">
              <p>Date: ${formatDate(tx.date)}</p>
              <p>Status: POSTED</p>
            </div>
          </div>

          <div class="grid section">
            <div>
              <h3>Supplier Details</h3>
              <p><strong>${supplier?.name || 'Unknown'}</strong></p>
              <p>${supplier?.phone || ''}</p>
              <p>${supplier?.address || ''}</p>
            </div>
            <div>
              <h3>Vehicle Details</h3>
              <p>Truck No: <strong>${tx.truckNo || 'N/A'}</strong></p>
            </div>
          </div>

          <div class="section">
            <h3>Material Details</h3>
            <table>
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Quantity</th>
                  <th>Rate</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>${tx.materialType}</td>
                  <td>${tx.quantity} units</td>
                  <td>${formatCurrency(tx.rate || 0)}</td>
                  <td>${formatCurrency(tx.materialAmount || 0)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          ${tx.hasTransport ? `
          <div class="section">
            <h3>Transport Details</h3>
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Vehicle Info</th>
                  <th>Details</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>${tx.transportType || 'Outside'}</td>
                  <td>${tx.truckNo || 'N/A'} (Owner: ${tx.vehicleOwnerName || 'N/A'})</td>
                  <td>
                    Mode: ${tx.transportRateMode || 'Fixed'}<br/>
                    ${tx.transportRateMode === 'Per Trip' ? `Trips: ${tx.totalTrips} @ ${tx.perTripRate}` : ''}
                    ${tx.transportRateMode === 'Per Ton' ? `Tons: ${tx.totalTon} @ ${tx.perTonRate}` : ''}
                  </td>
                  <td>${formatCurrency(tx.transportAmount || 0)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          ` : ''}

          <div class="section" style="width: 50%; margin-left: auto;">
            <table>
              <tr>
                <td>Material Total</td>
                <td style="text-align: right;">${formatCurrency(tx.materialAmount || 0)}</td>
              </tr>
              <tr>
                <td>Transport Charges</td>
                <td style="text-align: right;">${formatCurrency(tx.transportAmount || 0)}</td>
              </tr>
              <tr class="total-row">
                <td>GRAND TOTAL</td>
                <td style="text-align: right; color: #e11d48;">${formatCurrency(tx.amount)}</td>
              </tr>
            </table>
          </div>

          <div class="footer">
            <p>This is a computer generated document. No signature required.</p>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Material Purchases</h1>
          <p className="text-slate-500 text-sm">Manage inventory intake and supplier accounts</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setIsBulkModalOpen(true)}
            className="flex items-center justify-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-5 py-2.5 rounded-xl font-bold transition-all active:scale-95"
          >
            <FileUp size={18} className="text-indigo-500" />
            Bulk Upload
          </button>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-semibold shadow-lg shadow-indigo-200 transition-all active:scale-95"
          >
            <ShoppingCart size={18} />
            Log Purchase
          </button>
        </div>
      </div>

      <StonePurchaseBulkUpload isOpen={isBulkModalOpen} onClose={() => setIsBulkModalOpen(false)} />

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Source / Supplier</th>
                <th className="px-6 py-4">Material / Qty</th>
                <th className="px-6 py-4">Total Amount</th>
                <th className="px-6 py-4">Transport</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-sm">
              {!purchases || purchases.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400 italic">No purchase records found.</td>
                </tr>
              ) : (
                purchases.map((tx) => {
                  const supplier = suppliers?.find(s => s.id === tx.partyId);
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="px-6 py-4 text-slate-500">{formatDate(tx.date)}</td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                             <span className="font-bold text-slate-900">
                               {supplier?.name || "Unknown"}
                             </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[10px] text-slate-400 uppercase font-semibold tracking-tight">INV: {tx.invoiceNo || 'N/A'}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-medium text-slate-800">{tx.materialType}</span>
                          <span className="text-xs text-slate-500">{tx.quantity} units @ {tx.rate}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-black text-rose-600">
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="px-6 py-4">
                        {tx.hasTransport ? (
                          <div className="flex flex-col">
                            <span className="text-[10px] bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded font-bold uppercase w-fit">
                              Included: {tx.isTransportIncluded ? 'Yes' : 'No'}
                            </span>
                            <span className="text-xs text-slate-500 mt-0.5">{formatCurrency(tx.transportAmount || 0)}</span>
                          </div>
                        ) : (
                          <span className="text-slate-300 text-[10px] uppercase font-bold">No Transport</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={() => handlePrint(tx)}
                            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                            title="Print Invoice"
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
          setFormData({
            date: Date.now(),
            type: 'Purchase',
            purchaseType: 'Supplier',
            category: 'Material Purchase',
            materialType: '',
            quantity: 0,
            rate: 0,
            invoiceNo: `PUR-${Math.floor(Date.now() / 1000)}`,
            description: '',
            hasTransport: false,
            isTransportIncluded: true,
            transportAmount: 0,
            transportPartyId: undefined,
            transportRateMode: 'Fixed',
            totalTrips: 0,
            perTripRate: 0,
            totalTon: 0,
            perTonRate: 0,
            distance: 0,
            dieselExpense: 0,
            loadingCharge: 0,
            unloadingCharge: 0,
            tollCharge: 0
          });
          setSplits([{ method: 'Cash', amount: 0 }]);
        }} 
        title={editingTxId ? "Edit Purchase Entry" : "Log Material Purchase"} 
        className="max-w-4xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Purchase Date</label>
              <input 
                type="date" 
                defaultValue={new Date().toISOString().split('T')[0]}
                onChange={(e) => setFormData({...formData, date: new Date(e.target.value).getTime()})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Supplier</label>
              <select 
                required
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                value={formData.partyId || ''}
                onChange={(e) => setFormData({...formData, partyId: Number(e.target.value)})}
              >
                <option value="">Select Supplier</option>
                {suppliers?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Purchase Bill / Invoice No *</label>
              <input 
                type="text"
                required
                placeholder="PRO-2024-..."
                value={formData.invoiceNo || ''}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                onChange={(e) => setFormData({...formData, invoiceNo: e.target.value})}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Vehicle Number *</label>
              <input 
                type="text"
                required
                placeholder="OD-02-..."
                value={formData.truckNo || ''}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold uppercase"
                onChange={(e) => setFormData({...formData, truckNo: e.target.value})}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Driver Name (Optional)</label>
              <input 
                type="text"
                placeholder="Enter driver name"
                value={formData.driverName || ''}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
                onChange={(e) => setFormData({...formData, driverName: e.target.value})}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Material Item *</label>
              <select 
                required
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-lg"
                value={items?.find(i => i.name === formData.materialType)?.id || ''}
                onChange={(e) => handleItemChange(e.target.value)}
              >
                <option value="">Select Material</option>
                {items?.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Gross Weight</label>
              <input 
                type="number"
                placeholder="0.00"
                value={formData.grossWeight || ''}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                onChange={(e) => {
                  const gross = Number(e.target.value);
                  const net = Math.max(0, gross - (formData.tareWeight || 0));
                  setFormData({...formData, grossWeight: gross, netWeight: net, quantity: net});
                }}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Tare Weight</label>
              <input 
                type="number"
                placeholder="0.00"
                value={formData.tareWeight || ''}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                onChange={(e) => {
                  const tare = Number(e.target.value);
                  const net = Math.max(0, (formData.grossWeight || 0) - tare);
                  setFormData({...formData, tareWeight: tare, netWeight: net, quantity: net});
                }}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Net Quantity</label>
              <input 
                type="number"
                readOnly
                value={formData.quantity || 0}
                className="w-full px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl outline-none focus:ring-0 font-bold text-slate-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Rate</label>
              <input 
                type="number"
                placeholder="0.00"
                value={formData.rate || ''}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                onChange={(e) => setFormData({...formData, rate: Number(e.target.value)})}
              />
            </div>
            <div className="space-y-1.5">
               <label className="text-xs font-bold text-slate-500 uppercase">Description</label>
               <input 
                 type="text"
                 placeholder="Optional remarks"
                 value={formData.description || ''}
                 className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                 onChange={(e) => setFormData({...formData, description: e.target.value})}
               />
            </div>
          </div>

          <div className="space-y-4 p-4 bg-slate-50 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Truck size={18} className="text-slate-600" />
                <span className="text-sm font-bold text-slate-700">Transport Option</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  className="sr-only peer" 
                  checked={formData.hasTransport}
                  onChange={(e) => setFormData({...formData, hasTransport: e.target.checked})}
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>

            {formData.hasTransport && (
              <div className="space-y-4 pt-2">
                <div className="flex flex-wrap gap-4 p-3 bg-white rounded-xl border border-slate-200">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input 
                      type="radio" 
                      name="trans-type" 
                      checked={formData.isTransportIncluded}
                      onChange={() => setFormData({...formData, isTransportIncluded: true, transportPartyId: formData.partyId})}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-xs font-bold text-slate-600">With Transport (Same Party)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input 
                      type="radio" 
                      name="trans-type" 
                      checked={!formData.isTransportIncluded}
                      onChange={() => setFormData({...formData, isTransportIncluded: false, transportPartyId: undefined})}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-xs font-bold text-slate-600">Separate Transport Party</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">Transport Mode</label>
                    <select 
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs font-bold"
                      value={formData.transportRateMode}
                      onChange={(e) => setFormData({...formData, transportRateMode: e.target.value as any})}
                    >
                      <option value="Fixed">Fixed Amount</option>
                      <option value="Per Trip">Per Trip</option>
                      <option value="Per Ton">Per Ton</option>
                    </select>
                  </div>
                  
                  {!formData.isTransportIncluded && (
                    <div className="space-y-1.5 col-span-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase">Transport Party</label>
                      <select 
                        required
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs font-bold"
                        value={formData.transportPartyId || ''}
                        onChange={(e) => setFormData({...formData, transportPartyId: Number(e.target.value)})}
                      >
                        <option value="">Select Transporter</option>
                        {transporters?.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </div>
                  )}
                </div>

                {formData.transportRateMode === 'Per Trip' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase">Total Trips</label>
                      <input 
                        type="number"
                        placeholder="0"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs"
                        value={formData.totalTrips || ''}
                        onChange={(e) => {
                          const trips = Number(e.target.value);
                          setFormData({...formData, totalTrips: trips, transportAmount: trips * (formData.perTripRate || 0)});
                        }}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase">Rate Per Trip</label>
                      <input 
                        type="number"
                        placeholder="0.00"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs font-bold"
                        value={formData.perTripRate || ''}
                        onChange={(e) => {
                          const rate = Number(e.target.value);
                          setFormData({...formData, perTripRate: rate, transportAmount: (formData.totalTrips || 0) * rate});
                        }}
                      />
                    </div>
                  </div>
                )}

                {formData.transportRateMode === 'Per Ton' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase">Total Ton</label>
                      <input 
                        type="number"
                        placeholder="0.00"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs"
                        value={formData.totalTon || ''}
                        onChange={(e) => {
                          const tons = Number(e.target.value);
                          setFormData({...formData, totalTon: tons, transportAmount: tons * (formData.perTonRate || 0)});
                        }}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase">Rate Per Ton</label>
                      <input 
                        type="number"
                        placeholder="0.00"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs font-bold"
                        value={formData.perTonRate || ''}
                        onChange={(e) => {
                          const rate = Number(e.target.value);
                          setFormData({...formData, perTonRate: rate, transportAmount: (formData.totalTon || 0) * rate});
                        }}
                      />
                    </div>
                  </div>
                )}

                {formData.transportRateMode === 'Fixed' && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">Fixed Transport Amount</label>
                    <input 
                      type="number"
                      placeholder="0.00"
                      value={formData.transportAmount || 0}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs font-bold"
                      onChange={(e) => setFormData({...formData, transportAmount: Number(e.target.value)})}
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-slate-200 pt-4">
                   <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">Vehicle Owner</label>
                    <input 
                      type="text"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-[10px]"
                      value={formData.vehicleOwnerName || ''}
                      onChange={(e) => setFormData({...formData, vehicleOwnerName: e.target.value})}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">Distance (KM)</label>
                    <input 
                      type="number"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-[10px]"
                      value={formData.distance || ''}
                      onChange={(e) => setFormData({...formData, distance: Number(e.target.value)})}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">Diesel Exp.</label>
                    <input 
                      type="number"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-[10px]"
                      value={formData.dieselExpense || ''}
                      onChange={(e) => setFormData({...formData, dieselExpense: Number(e.target.value)})}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">Toll Charge</label>
                    <input 
                      type="number"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-[10px]"
                      value={formData.tollCharge || ''}
                      onChange={(e) => setFormData({...formData, tollCharge: Number(e.target.value)})}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">Loading Charge</label>
                    <input 
                      type="number"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-[10px]"
                      value={formData.loadingCharge || ''}
                      onChange={(e) => setFormData({...formData, loadingCharge: Number(e.target.value)})}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">Unloading Charge</label>
                    <input 
                      type="number"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-[10px]"
                      value={formData.unloadingCharge || ''}
                      onChange={(e) => setFormData({...formData, unloadingCharge: Number(e.target.value)})}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 p-4 bg-slate-900 rounded-2xl text-white">
            <div className="flex justify-between items-center opacity-80 text-xs font-bold uppercase tracking-widest">
              <span>Bill Summary</span>
              <span>Ref: {formData.refNo || 'New Draft'}</span>
            </div>
            <div className="flex justify-between items-end mt-2">
              <div>
                <p className="text-[10px] opacity-70">Base Material</p>
                <p className="text-lg font-bold">{formatCurrency(calculateMaterialAmount())}</p>
              </div>
              <div className="text-center">
                <Plus size={16} className="mb-1 opacity-50" />
              </div>
              <div>
                <p className="text-[10px] opacity-70">Transport</p>
                <p className="text-lg font-bold">{formatCurrency(calculateTransportAmount())}</p>
              </div>
              <div className="h-10 w-px bg-white/20 mx-2" />
              <div className="text-right">
                <p className="text-[10px] opacity-70">Total Payable</p>
                <p className="text-2xl font-black">{formatCurrency(totalAmount)}</p>
              </div>
            </div>
          </div>

          {/* Multiple Payment Methods Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-700 uppercase tracking-tight">Payment Details</h3>
              <button 
                type="button" 
                onClick={addSplitRow}
                className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-2.5 py-1.5 rounded-lg transition-colors"
              >
                <Plus size={14} />
                Add Payment Row
              </button>
            </div>
            
            <div className="space-y-3">
              {splits.map((split, index) => (
                <div key={index} className="grid grid-cols-12 gap-3 items-end bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <div className="col-span-3 space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">Method</label>
                    <select 
                      value={split.method}
                      onChange={(e) => updateSplit(index, 'method', e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs font-bold"
                    >
                      <option value="Cash">Cash</option>
                      <option value="Bank">Bank</option>
                      <option value="UPI">UPI</option>
                      <option value="Cheque">Cheque</option>
                      <option value="NEFT/RTGS">NEFT/RTGS</option>
                      <option value="Card">Card</option>
                    </select>
                  </div>
                  <div className="col-span-3 space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">Account</label>
                    <select 
                      value={split.bankId || ''}
                      onChange={(e) => updateSplit(index, 'bankId', Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs font-bold"
                    >
                      <option value="">Select Account</option>
                      {bankAccounts?.map(a => <option key={a.id} value={a.id}>{a.bankName}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2 space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">Amount</label>
                    <input 
                      type="number"
                      value={split.amount || ''}
                      onChange={(e) => updateSplit(index, 'amount', Number(e.target.value))}
                      placeholder="0.00"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-xs font-black text-rose-600"
                    />
                  </div>
                  <div className="col-span-3 space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">Ref / Transaction ID</label>
                    <input 
                      type="text"
                      value={split.refNo || ''}
                      onChange={(e) => updateSplit(index, 'refNo', e.target.value)}
                      placeholder="ID / Cheque No"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none text-[10px]"
                    />
                  </div>
                  <div className="col-span-1 pb-1 text-right">
                    {splits.length > 1 && (
                      <button 
                        type="button" 
                        onClick={() => removeSplitRow(index)}
                        className="p-2 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Purchase Payment Summary */}
          <div className="grid grid-cols-4 gap-4 pt-4 border-t border-slate-100">
             <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                <p className="text-[10px] font-black text-slate-400 uppercase">Total Payable</p>
                <p className="text-sm font-black text-slate-700">{formatCurrency(totalAmount)}</p>
             </div>
             <div className="bg-rose-50 p-3 rounded-xl border border-rose-100">
                <p className="text-[10px] font-black text-rose-500 uppercase">Paid Now</p>
                <p className="text-sm font-black text-rose-600">{formatCurrency(totalPaidAmount)}</p>
             </div>
             <div className={cn(
               "p-3 rounded-xl border",
               (totalAmount - totalPaidAmount) > 0 ? "bg-amber-50 border-amber-100" : "bg-blue-50 border-blue-100"
             )}>
                <p className={cn("text-[10px] font-black uppercase", (totalAmount - totalPaidAmount) > 0 ? "text-amber-500" : "text-blue-500")}>
                  {(totalAmount - totalPaidAmount) >= 0 ? "Balance Due" : "Excess Payment"}
                </p>
                <p className={cn("text-sm font-black", (totalAmount - totalPaidAmount) > 0 ? "text-amber-600" : "text-blue-600")}>
                  {formatCurrency(Math.abs(totalAmount - totalPaidAmount))}
                </p>
             </div>
             <div className="flex items-end">
                <button 
                  type="submit"
                  disabled={totalAmount <= 0}
                  className="w-full py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95"
                >
                  {editingTxId ? 'Update Purchase' : 'Post Purchase'}
                </button>
             </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
