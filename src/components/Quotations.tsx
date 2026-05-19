import React, { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Quotation, type QuotationItem, type QuotationShareDetail, type QuotationPriceHistory } from '../db';
import { 
  FileText, 
  Plus, 
  Search, 
  Trash2, 
  Edit2, 
  Download, 
  Printer, 
  ChevronDown,
  Trash,
  PlusCircle,
  Clock,
  User,
  Truck,
  Building2,
  Calendar,
  Save,
  X,
  Share2,
  IndianRupee,
  Percent,
  CheckCircle2,
  XCircle,
  History,
  TrendingUp,
  AlertCircle,
  Copy,
  MessageSquare,
  Mail,
  ArrowRight
} from 'lucide-react';
import { Modal } from './Modal';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

interface QuotationItemRow extends Partial<QuotationItem> {
  tempId: string;
}

export const Quotations: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'active' | 'closed' | 'timeline' | 'reports'>('active');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editingQuotation, setEditingQuotation] = useState<Quotation | null>(null);
  const [closingModal, setClosingModal] = useState<{ isOpen: boolean, qtn: Quotation | null, reason: string }>({ isOpen: false, qtn: null, reason: '' });

  const parties = useLiveQuery(() => db.parties.toArray());
  const quotations = useLiveQuery(() => db.quotations.reverse().toArray());
  
  const filteredQuotations = quotations?.filter(q => {
    const matchesSearch = q.quotationNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.vehicleNo?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.mobile?.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (activeTab === 'active') return q.status === 'Active' && matchesSearch;
    if (activeTab === 'closed') return q.status === 'Closed' && matchesSearch;
    return matchesSearch;
  });

  const [formData, setFormData] = useState<Partial<Quotation>>({
    quotationNo: '',
    date: Date.now(),
    customerName: '',
    mobile: '',
    vehicleNo: '',
    driverName: '',
    address: '',
    remarks: '',
    status: 'Active',
    validTill: Date.now() + (30 * 24 * 60 * 60 * 1000), // 30 days default
    transportCharge: 0,
    gstAmount: 0,
    discount: 0,
    grandTotal: 0
  });

  const [items, setItems] = useState<QuotationItemRow[]>([
    { tempId: Math.random().toString(), materialName: '', quantity: 0, rate: 0, amount: 0, gstPercent: 0, gstAmount: 0, total: 0 }
  ]);

  const [shares, setShares] = useState<Partial<QuotationShareDetail>[]>([]);

  // Auto-generate Quotation Number
  useEffect(() => {
    if (!editingQuotation && isModalOpen) {
      const generateNo = async () => {
        const count = await db.quotations.count();
        const nextNo = `QTN-${(count + 1).toString().padStart(4, '0')}`;
        setFormData(prev => ({ ...prev, quotationNo: nextNo }));
      };
      generateNo();
    }
  }, [editingQuotation, isModalOpen]);

  const calculateShares = (currentItems: QuotationItemRow[], currentShares: Partial<QuotationShareDetail>[]) => {
    const totalAmount = currentItems.reduce((sum, item) => sum + (item.amount || 0), 0);
    const totalQty = currentItems.reduce((sum, item) => sum + (item.quantity || 0), 0);

    return currentShares.map(share => {
      let calculatedAmount = 0;
      if (share.shareType === 'Percentage') {
        calculatedAmount = (totalAmount * (Number(share.shareValue) || 0)) / 100;
      } else {
        calculatedAmount = (Number(share.shareValue) || 0) * totalQty;
      }
      return { ...share, calculatedAmount };
    });
  };

  const calculateRow = (item: QuotationItemRow) => {
    const qty = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;
    const gstPct = Number(item.gstPercent) || 0;
    
    const amount = qty * rate;
    const gstAmount = (amount * gstPct) / 100;
    const total = amount + gstAmount;

    return { ...item, amount, gstAmount, total };
  };

  const calculateGrandTotal = (currentItems: QuotationItemRow[], transport: number = 0, gst: number = 0, disc: number = 0) => {
    const itemsTotal = currentItems.reduce((sum, item) => sum + (item.total || 0), 0);
    return itemsTotal + (Number(transport) || 0) + (Number(gst) || 0) - (Number(disc) || 0);
  };

  const handleAddItem = () => {
    setItems([
      ...items,
      { tempId: Math.random().toString(), materialName: '', quantity: 0, rate: 0, amount: 0, gstPercent: 0, gstAmount: 0, total: 0 }
    ]);
  };

  const handleRemoveItem = (tempId: string) => {
    if (items.length > 1) {
      const newItems = items.filter(item => item.tempId !== tempId);
      setItems(newItems);
      setFormData(prev => ({ ...prev, grandTotal: calculateGrandTotal(newItems, prev.transportCharge, prev.gstAmount, prev.discount) }));
    }
  };

  const handleItemChange = (tempId: string, field: keyof QuotationItem, value: any) => {
    const newItems = items.map(item => {
      if (item.tempId === tempId) {
        const updated = { ...item, [field]: value };
        return calculateRow(updated);
      }
      return item;
    });
    setItems(newItems);
    setFormData(prev => ({ ...prev, grandTotal: calculateGrandTotal(newItems, prev.transportCharge, prev.gstAmount, prev.discount) }));
    setShares(calculateShares(newItems, shares));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const quotationData: Quotation = {
        ...(formData as Quotation),
        date: typeof formData.date === 'string' ? new Date(formData.date).getTime() : (formData.date || Date.now()),
        validTill: typeof formData.validTill === 'string' ? new Date(formData.validTill).getTime() : (formData.validTill || Date.now() + 30 * 24 * 60 * 60 * 1000),
        status: formData.status || 'Active',
        createdAt: formData.createdAt || Date.now(),
        updatedAt: Date.now(),
        grandTotal: calculateGrandTotal(items, formData.transportCharge, formData.gstAmount, formData.discount)
      };

      let quotationId: number;

      // Prepare items and shares to save
      const itemsToSave: QuotationItem[] = items.map(({ tempId, ...rest }) => ({
        ...(rest as QuotationItem),
        quotationId: 0 // Will be set later
      }));

      const sharesToSave = shares.map(s => ({
        ...s,
        quotationId: 0, // Will be set later
        partyName: s.partyName || '',
        shareType: s.shareType || 'Percentage',
        shareValue: Number(s.shareValue) || 0,
        calculatedAmount: Number(s.calculatedAmount) || 0
      })) as QuotationShareDetail[];

      await db.transaction('rw', [db.quotations, db.quotationItems, db.quotationShareDetails, db.quotationLedgers, db.parties, db.transactions, db.quotationPriceHistory], async () => {
        if (editingQuotation?.id) {
          quotationId = editingQuotation.id;
          
          // --- PRICE HISTORY TRACKING ---
          const oldItems = await db.quotationItems.where('quotationId').equals(quotationId).toArray();
          for (const newItem of itemsToSave) {
            const oldItem = oldItems.find(oi => oi.materialName === newItem.materialName);
            if (oldItem && oldItem.rate !== newItem.rate) {
              const diff = newItem.rate - oldItem.rate;
              const pct = oldItem.rate !== 0 ? (diff / oldItem.rate) * 100 : 0;
              
              await db.quotationPriceHistory.add({
                quotationId,
                partyId: quotationData.partyId || 0,
                materialName: newItem.materialName,
                oldPrice: oldItem.rate,
                newPrice: newItem.rate,
                difference: diff,
                percentageChange: pct,
                updatedBy: 'Admin', // In real app can use user context
                updateReason: (formData as any).updateReason || 'Rate update',
                createdAt: Date.now()
              });
            }
          }
          // ------------------------------

          // Reverse balance for partners of OLD shares
          const oldShares = await db.quotationShareDetails.where('quotationId').equals(quotationId).toArray();
          for (const os of oldShares) {
            const party = await db.parties.where('name').equals(os.partyName).first();
            if (party && party.isPartner) {
              await db.parties.update(party.id!, {
                currentBalance: (party.currentBalance || 0) - os.calculatedAmount
              });
            }
          }

          // Reverse OLD customer balance if linked to a party
          const oldQtn = await db.quotations.get(quotationId);
          if (oldQtn && oldQtn.partyId) {
            const oldParty = await db.parties.get(oldQtn.partyId);
            if (oldParty) {
              await db.parties.update(oldParty.id!, {
                currentBalance: (oldParty.currentBalance || 0) - oldQtn.grandTotal
              });
            }
            // Delete linked transaction from ledger
            await db.transactions.where('refNo').equals(oldQtn.quotationNo).and(t => t.partyId === oldQtn.partyId).delete();
          }

          await db.quotations.put({ ...quotationData, id: quotationId });
          // Clear old items, shares and ledger entries
          await db.quotationItems.where('quotationId').equals(quotationId).delete();
          await db.quotationShareDetails.where('quotationId').equals(quotationId).delete();
          await db.quotationLedgers.where('quotationId').equals(quotationId).delete();
        } else {
          quotationId = await db.quotations.add(quotationData) as number;
        }

        // Set the link ID
        itemsToSave.forEach(i => i.quotationId = quotationId);
        sharesToSave.forEach(s => s.quotationId = quotationId);

        await db.quotationItems.bulkAdd(itemsToSave);
        await db.quotationShareDetails.bulkAdd(sharesToSave);

        // Update Customer Ledger if linked to a party
        if (quotationData.partyId) {
          const party = await db.parties.get(quotationData.partyId);
          if (party) {
            await db.parties.update(party.id!, {
              currentBalance: (party.currentBalance || 0) + quotationData.grandTotal
            });

            // Create a pseudo Sale transaction for the ledger visibility
            await db.transactions.add({
              date: quotationData.date,
              partyId: party.id,
              type: 'Sale',
              category: 'Material Sale (Qtn)',
              amount: quotationData.grandTotal,
              description: `Sale via Quotation #${quotationData.quotationNo}`,
              refNo: quotationData.quotationNo,
              truckNo: quotationData.vehicleNo,
              paymentMethod: 'Credit'
            });
          }
        }

        // Record in Quotation Ledger for partners
        for (const share of sharesToSave) {
          const party = await db.parties.where('name').equals(share.partyName).first();
          if (party && party.isPartner) {
            // Share is a CREDIT in partner ledger (Earnings)
            await db.quotationLedgers.add({
              partnerId: party.id!,
              date: quotationData.date,
              type: 'Quotation Share',
              description: `Share for Qtn ${formData.quotationNo} (${share.shareValue}${share.shareType === 'Percentage' ? '%' : ' p/t'})`,
              debit: 0,
              credit: share.calculatedAmount,
              balance: 0, // Ledger calculates this dynamically or from last total
              quotationId: quotationId
            });

            // Update overall party balance (Partner earning increases what the firm owes them, making it more negative/Credit)
            await db.parties.update(party.id!, {
              currentBalance: (party.currentBalance || 0) - share.calculatedAmount
            });
          }
        }
      });

      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error(err);
      alert("Error saving quotation");
    }
  };

  const resetForm = () => {
    setEditingQuotation(null);
    setFormData({
      quotationNo: '',
      date: Date.now(),
      customerName: '',
      mobile: '',
      vehicleNo: '',
      driverName: '',
      address: '',
      remarks: '',
      status: 'Active',
      validTill: Date.now() + (30 * 24 * 60 * 60 * 1000),
      transportCharge: 0,
      gstAmount: 0,
      discount: 0,
      grandTotal: 0
    });
    setItems([{ tempId: Math.random().toString(), materialName: '', quantity: 0, rate: 0, amount: 0, gstPercent: 0, gstAmount: 0, total: 0 }]);
    setShares([]);
  };

  const handleDuplicate = async (qtn: Quotation) => {
    const qtnItems = await db.quotationItems.where('quotationId').equals(qtn.id!).toArray();
    const qtnShares = await db.quotationShareDetails.where('quotationId').equals(qtn.id!).toArray();
    
    // Generate new number
    const count = await db.quotations.count();
    const nextNo = `QTN-${(count + 1).toString().padStart(4, '0')}`;
    
    setEditingQuotation(null);
    setFormData({
      ...qtn,
      id: undefined,
      quotationNo: nextNo,
      date: Date.now(),
      status: 'Active',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    setItems(qtnItems.map(item => ({ ...item, id: undefined, quotationId: 0, tempId: Math.random().toString() })));
    setShares(qtnShares.map(s => ({ ...s, id: undefined, quotationId: 0 })));
    setIsModalOpen(true);
  };

  const closeQuotation = async () => {
    if (!closingModal.qtn || !closingModal.reason) return;
    try {
      await db.quotations.update(closingModal.qtn.id!, {
        status: 'Closed',
        closingReason: closingModal.reason,
        closingDate: Date.now(),
        updatedAt: Date.now()
      });
      setClosingModal({ isOpen: false, qtn: null, reason: '' });
    } catch (err) {
      console.error(err);
      alert("Error closing quotation");
    }
  };

  const handleEdit = async (qtn: Quotation) => {
    const qtnItems = await db.quotationItems.where('quotationId').equals(qtn.id!).toArray();
    const qtnShares = await db.quotationShareDetails.where('quotationId').equals(qtn.id!).toArray();
    setEditingQuotation(qtn);
    setFormData(qtn);
    setItems(qtnItems.map(item => ({ ...item, tempId: Math.random().toString() })));
    setShares(qtnShares);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (confirm("Are you sure you want to delete this quotation?")) {
      await db.transaction('rw', [db.quotations, db.quotationItems, db.quotationShareDetails, db.quotationLedgers, db.parties, db.transactions], async () => {
        const qtn = await db.quotations.get(id);
        if (!qtn) return;

        // Reverse balance for partners before deleting shares
        const sharesToDelete = await db.quotationShareDetails.where('quotationId').equals(id).toArray();
        for (const share of sharesToDelete) {
          const party = await db.parties.where('name').equals(share.partyName).first();
          if (party && party.isPartner) {
            // Revert the Credit (Partner earned) -> increases balance back
            await db.parties.update(party.id!, {
              currentBalance: (party.currentBalance || 0) + share.calculatedAmount
            });
          }
        }

        // Reverse Customer balance if linked
        if (qtn.partyId) {
          const party = await db.parties.get(qtn.partyId);
          if (party) {
            await db.parties.update(party.id!, {
              currentBalance: (party.currentBalance || 0) - qtn.grandTotal
            });
          }
          // Delete ledger record
          await db.transactions.where('refNo').equals(qtn.quotationNo).and(t => t.partyId === qtn.partyId).delete();
        }

        await db.quotations.delete(id);
        await db.quotationItems.where('quotationId').equals(id).delete();
        await db.quotationShareDetails.where('quotationId').equals(id).delete();
        await db.quotationLedgers.where('quotationId').equals(id).delete();
      });
    }
  };

  const handlePrint = (qtn: Quotation, qtnItems: QuotationItem[]) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const styles = `
      body { font-family: 'Inter', sans-serif; padding: 40px; color: #1e293b; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #4f46e5; padding-bottom: 20px; margin-bottom: 30px; }
      .title { color: #4f46e5; margin: 0; font-size: 28px; font-weight: 800; }
      .info-grid { display: grid; grid-template-cols: 1fr 1fr; gap: 30px; margin-bottom: 40px; }
      .info-section h3 { font-size: 10px; text-transform: uppercase; color: #64748b; margin-bottom: 8px; letter-spacing: 1px; }
      .info-section p { margin: 2px 0; font-weight: 600; font-size: 14px; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
      th { background: #f8fafc; text-align: left; padding: 12px; font-size: 11px; text-transform: uppercase; color: #64748b; border-bottom: 1px solid #e2e8f0; }
      td { padding: 12px; font-size: 14px; border-bottom: 1px solid #f1f5f9; }
      .text-right { text-align: right; }
      .totals { margin-left: auto; width: 300px; }
      .total-row { display: flex; justify-content: space-between; padding: 8px 0; }
      .grand-total { border-top: 2px solid #4f46e5; padding-top: 12px; margin-top: 8px; font-size: 18px; font-weight: 800; color: #4f46e5; }
      .footer { margin-top: 100px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 20px; }
    `;

    printWindow.document.write(`
      <html>
        <head>
          <title>Quotation ${qtn.quotationNo}</title>
          <style>${styles}</style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">QUOTATION</h1>
              <p style="font-weight: 700; color: #6366f1; margin: 5px 0;"># ${qtn.quotationNo}</p>
            </div>
            <div class="text-right">
              <p style="margin: 0; font-weight: 600;">Date: ${formatDate(qtn.date)}</p>
            </div>
          </div>

          <div class="info-grid">
            <div class="info-section">
              <h3>Customer Details</h3>
              <p>${qtn.customerName}</p>
              <p>${qtn.mobile || 'N/A'}</p>
              <p>${qtn.address || ''}</p>
            </div>
            <div class="info-section">
              <h3>Vehicle & Transport</h3>
              <p>Vehicle No: ${qtn.vehicleNo || 'N/A'}</p>
              <p>Driver: ${qtn.driverName || 'N/A'}</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Sr.</th>
                <th>Material Description</th>
                <th class="text-right">Quantity</th>
                <th class="text-right">Rate</th>
                <th class="text-right">Amount</th>
                <th class="text-right">GST %</th>
                <th class="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              ${qtnItems.map((item, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td><strong>${item.materialName}</strong></td>
                  <td class="text-right">${item.quantity} Ton</td>
                  <td class="text-right">${formatCurrency(item.rate)}</td>
                  <td class="text-right">${formatCurrency(item.amount)}</td>
                  <td class="text-right">${item.gstPercent}%</td>
                  <td class="text-right"><strong>${formatCurrency(item.total)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="totals">
            <div class="total-row">
              <span>Sub Total</span>
              <span>${formatCurrency(qtnItems.reduce((s, i) => s + i.amount, 0))}</span>
            </div>
            <div class="total-row">
              <span>Total GST</span>
              <span>${formatCurrency(qtnItems.reduce((s, i) => s + i.gstAmount, 0))}</span>
            </div>
            <div class="total-row grand-total">
              <span>Grand Total</span>
              <span>${formatCurrency(qtn.grandTotal)}</span>
            </div>
          </div>

          ${qtn.remarks ? `
            <div style="margin-top: 40px; padding: 15px; background: #f8fafc; border-radius: 8px;">
              <h3 style="font-size: 10px; text-transform: uppercase; color: #64748b; margin-top: 0;">REMARKS / TERMS</h3>
              <p style="margin: 0; font-size: 13px;">${qtn.remarks}</p>
            </div>
          ` : ''}

          <div class="footer">
            <p>This is a computer generated quotation for business inquiry purposes.</p>
          </div>
        </body>
      </html>
    `);
    
    printWindow.document.close();
    printWindow.print();
  };

  const exportPDF = (qtn: Quotation, qtnItems: QuotationItem[]) => {
    const doc = new jsPDF();
    
    doc.setFontSize(20);
    doc.setTextColor(79, 70, 229);
    doc.text('QUOTATION', 14, 22);
    
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(`Quotation No: ${qtn.quotationNo}`, 14, 30);
    doc.text(`Date: ${formatDate(qtn.date)}`, 14, 35);
    
    (doc as any).autoTable({
      startY: 45,
      head: [['Customer Details', 'Vehicle Details']],
      body: [[
        `${qtn.customerName}\n${qtn.mobile || ''}\n${qtn.address || ''}`,
        `Vehicle: ${qtn.vehicleNo || 'N/A'}\nDriver: ${qtn.driverName || 'N/A'}`
      ]],
      theme: 'plain',
      styles: { fontSize: 9 }
    });

    (doc as any).autoTable({
      startY: (doc as any).lastAutoTable.finalY + 10,
      head: [['Material', 'Quantity', 'Rate', 'Amount', 'GST %', 'Total']],
      body: qtnItems.map(item => [
        item.materialName,
        `${item.quantity} Ton`,
        item.rate.toFixed(2),
        item.amount.toFixed(2),
        `${item.gstPercent}%`,
        item.total.toFixed(2)
      ]),
      headStyles: { fillColor: [79, 70, 229] }
    });

    const finalY = (doc as any).lastAutoTable.finalY + 10;
    doc.setFontSize(14);
    doc.setTextColor(79, 70, 229);
    doc.text(`Grand Total: ${formatCurrency(qtn.grandTotal)}`, 140, finalY);

    doc.save(`${qtn.quotationNo}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Quotation Management</h1>
          <p className="text-slate-500 text-sm">Manage Active/Closed quotations and track price changes</p>
        </div>
        <div className="flex items-center gap-2">
           <button 
             onClick={() => setActiveTab('timeline')}
             className={cn(
               "flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all",
               activeTab === 'timeline' ? "bg-indigo-50 text-indigo-600" : "text-slate-500 hover:bg-slate-50"
             )}
           >
             <History size={18} /> Price Tracking
           </button>
          <button 
            onClick={() => {
              resetForm();
              setIsModalOpen(true);
            }}
            className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-semibold shadow-lg shadow-indigo-200 transition-all active:scale-95"
          >
            <Plus size={18} />
            Add Quotation
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-2xl w-fit">
        {[
          { id: 'active', label: 'Active', icon: CheckCircle2, color: 'text-emerald-600' },
          { id: 'closed', label: 'Closed', icon: XCircle, color: 'text-rose-600' },
          { id: 'timeline', label: 'Timeline History', icon:TrendingUp, color: 'text-indigo-600' },
          { id: 'reports', label: 'Status Reports', icon: FileText, color: 'text-slate-600' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-black transition-all",
              activeTab === tab.id ? "bg-white shadow-sm " + tab.color : "text-slate-500 hover:bg-white/50"
            )}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'timeline' ? (
        <QuotationPriceTimeline />
      ) : activeTab === 'reports' ? (
        <QuotationReports />
      ) : (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-50 flex flex-wrap gap-4 items-center justify-between">
          <div className="relative max-w-md w-full">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Search by Qtn, Customer or Vehicle..." 
              value={searchTerm || ''}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                <th className="px-6 py-4">Qtn # / Date</th>
                <th className="px-6 py-4">Status / Valid Till</th>
                <th className="px-6 py-4">Customer</th>
                <th className="px-6 py-4">Vehicle Details</th>
                <th className="px-6 py-4 text-right">Grand Total</th>
                <th className="px-6 py-4 text-right">Actions</th>
                <th className="px-6 py-4 text-center">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-sm">
              {!filteredQuotations || filteredQuotations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400 italic">No {activeTab} quotations found.</td>
                </tr>
              ) : (
                filteredQuotations.map((q) => (
                  <React.Fragment key={q.id}>
                    <tr className={cn(
                      "hover:bg-slate-50/50 transition-colors",
                      q.status === 'Closed' && "opacity-75 bg-slate-50/20"
                    )}>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-black text-indigo-600">{q.quotationNo}</span>
                          <span className="text-[10px] text-slate-400 font-bold">{formatDate(q.date)}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                         <div className="flex flex-col gap-1">
                            <span className={cn(
                              "text-[10px] font-black px-2 py-0.5 rounded-full w-fit uppercase",
                              q.status === 'Active' ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                            )}>
                              {q.status}
                            </span>
                            {q.validTill && (
                              <span className={cn(
                                "text-[10px] font-bold",
                                q.validTill < Date.now() && q.status === 'Active' ? "text-rose-500 flex items-center gap-1" : "text-slate-400"
                              )}>
                                {q.validTill < Date.now() && q.status === 'Active' && <AlertCircle size={10} />}
                                Valid till: {formatDate(q.validTill)}
                              </span>
                            )}
                         </div>
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-800">{q.customerName}</td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">{q.vehicleNo || 'N/A'}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right font-black text-slate-900">
                        {formatCurrency(q.grandTotal)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {q.status === 'Active' && (
                            <button 
                              onClick={() => {
                                // Direct path to Sales with qtn context
                                window.location.hash = '#/sales';
                                sessionStorage.setItem('convert_qtn_id', q.id!.toString());
                              }}
                              className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all"
                              title="Convert to Sale Invoice"
                            >
                               <ArrowRight size={16} />
                            </button>
                          )}
                          {q.status === 'Active' && (
                            <button 
                              onClick={() => setClosingModal({ isOpen: true, qtn: q, reason: '' })}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                              title="Close Quotation"
                            >
                               <XCircle size={16} />
                            </button>
                          )}
                          <button 
                            onClick={() => handleDuplicate(q)}
                            className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                            title="Duplicate"
                          >
                             <Copy size={16} />
                          </button>
                          <button 
                            onClick={async () => {
                              const items = await db.quotationItems.where('quotationId').equals(q.id!).toArray();
                              handlePrint(q, items);
                            }}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                            title="Print"
                          >
                            <Printer size={16} />
                          </button>
                          <button 
                            onClick={async () => {
                              const items = await db.quotationItems.where('quotationId').equals(q.id!).toArray();
                              exportPDF(q, items);
                            }}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                            title="Export PDF"
                          >
                            <Download size={16} />
                          </button>
                          {q.status === 'Active' && (
                            <button 
                              onClick={() => handleEdit(q)}
                              className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                              title="Edit"
                            >
                              <Edit2 size={16} />
                            </button>
                          )}
                          <button 
                            onClick={() => handleDelete(q.id!)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button 
                          onClick={() => setExpandedId(expandedId === q.id ? null : q.id!)}
                          className={cn("p-1 text-slate-400 hover:bg-slate-100 rounded transition-all", expandedId === q.id && "rotate-180")}
                        >
                          <ChevronDown size={18} />
                        </button>
                      </td>
                    </tr>
                    {expandedId === q.id && (
                      <tr>
                        <td colSpan={6} className="px-6 py-4 bg-slate-50/50 border-y border-indigo-50">
                          <div className="space-y-4">
                            <ItemsTable quotationId={q.id!} />
                            <SharesTable quotationId={q.id!} />
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      )}

      <Modal
        isOpen={closingModal.isOpen}
        onClose={() => setClosingModal({ isOpen: false, qtn: null, reason: '' })}
        title="Close Quotation"
        size="small"
      >
        <div className="space-y-4">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex gap-3">
            <AlertCircle className="text-amber-500 shrink-0" size={20} />
            <p className="text-xs text-amber-700 font-medium">
              Closing this quotation will make it read-only and hide it from active auto-fetch in transactions.
            </p>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase">Closing Reason *</label>
            <textarea 
              autoFocus
              value={closingModal.reason}
              onChange={(e) => setClosingModal({ ...closingModal, reason: e.target.value })}
              placeholder="e.g. Validity expired, Order completed, Customer rejected..."
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 h-24 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button 
              onClick={() => setClosingModal({ isOpen: false, qtn: null, reason: '' })}
              className="px-4 py-2 text-slate-500 font-bold hover:bg-slate-50 rounded-lg text-sm"
            >
              Cancel
            </button>
            <button 
              onClick={closeQuotation}
              disabled={!closingModal.reason}
              className="px-6 py-2 bg-rose-600 text-white rounded-lg font-bold hover:bg-rose-700 disabled:opacity-50 text-sm shadow-lg shadow-rose-200"
            >
              Confirm Close
            </button>
          </div>
        </div>
      </Modal>

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={editingQuotation ? `Edit Quotation ${formData.quotationNo}` : "Create New Quotation"}
        size="large"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">
                <FileText size={12} /> Quotation No
              </label>
              <input 
                readOnly
                type="text" 
                value={formData.quotationNo || ''}
                className="w-full px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl outline-none font-black text-indigo-600"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">
                <Calendar size={12} /> Date
              </label>
              <input 
                required
                type="date" 
                value={formData.date ? new Date(formData.date).toISOString().split('T')[0] : ''}
                onChange={(e) => setFormData({...formData, date: Number(new Date(e.target.value).getTime())})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">
                <Calendar size={12} /> Valid Till
              </label>
              <input 
                required
                type="date" 
                value={formData.validTill ? new Date(formData.validTill).toISOString().split('T')[0] : ''}
                onChange={(e) => setFormData({...formData, validTill: Number(new Date(e.target.value).getTime())})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5 col-span-1 md:col-span-2">
              <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">
                <User size={12} /> Select Customer / Party
              </label>
              <select 
                value={formData.partyId || ''}
                onChange={(e) => {
                  const pid = e.target.value ? Number(e.target.value) : undefined;
                  const party = parties?.find(p => p.id === pid);
                  setFormData({
                    ...formData,
                    partyId: pid,
                    customerName: party?.name || formData.customerName || '',
                    mobile: party?.phone || formData.mobile || ''
                  });
                }}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
              >
                <option value="">Select Existing Party (Optional)</option>
                {parties?.map(p => (
                  <option key={p.id} value={p.id}>{p.name} - {p.phone || 'No Phone'}</option>
                ))}
              </select>
              <p className="text-[10px] text-slate-400">Linking to a party ensures this entry shows up in their ledger.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">
                <User size={12} /> Customer Name *
              </label>
              <input 
                required
                type="text" 
                value={formData.customerName || ''}
                onChange={(e) => setFormData({...formData, customerName: e.target.value})}
                placeholder="Full Name"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Mobile Number</label>
              <input 
                type="text" 
                value={formData.mobile || ''}
                onChange={(e) => setFormData({...formData, mobile: e.target.value})}
                placeholder="+91 ..."
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">
                <Truck size={12} /> Vehicle Number
              </label>
              <input 
                type="text" 
                value={formData.vehicleNo || ''}
                onChange={(e) => setFormData({...formData, vehicleNo: e.target.value})}
                placeholder="UP00XX0000"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold uppercase"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase">Driver Name</label>
              <input 
                type="text" 
                value={formData.driverName || ''}
                onChange={(e) => setFormData({...formData, driverName: e.target.value})}
                placeholder="Name of driver"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase">Address</label>
            <input 
              type="text" 
              value={formData.address || ''}
              onChange={(e) => setFormData({...formData, address: e.target.value})}
              placeholder="Delivery address"
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="border-t border-slate-100 pt-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                <Clock size={16} className="text-indigo-600" /> Item Details
              </h3>
              <button 
                type="button"
                onClick={handleAddItem}
                className="text-xs font-bold text-indigo-600 flex items-center gap-1 hover:underline"
              >
                <PlusCircle size={14} /> Add Item
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                    <th className="pb-3 text-left">Material Name</th>
                    <th className="pb-3 text-right">Qty/Ton</th>
                    <th className="pb-3 text-right">Rate</th>
                    <th className="pb-3 text-right">Amount</th>
                    <th className="pb-3 text-right">GST %</th>
                    <th className="pb-3 text-right">Total</th>
                    <th className="pb-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {items.map((item) => (
                    <tr key={item.tempId}>
                      <td className="py-3">
                        <input 
                          required
                          type="text" 
                          value={item.materialName || ''}
                          onChange={(e) => handleItemChange(item.tempId, 'materialName', e.target.value)}
                          placeholder="e.g. Boulder"
                          className="w-full bg-transparent border-none outline-none focus:ring-0 font-bold text-slate-800 p-0"
                        />
                      </td>
                      <td className="py-3 w-20">
                        <input 
                          required
                          type="number" 
                          step="0.01"
                          value={item.quantity || ''}
                          onChange={(e) => handleItemChange(item.tempId, 'quantity', e.target.value)}
                          className="w-full bg-transparent border-none outline-none focus:ring-0 text-right font-black p-0"
                        />
                      </td>
                      <td className="py-3 w-24">
                        <input 
                          required
                          type="number" 
                          step="0.01"
                          value={item.rate || ''}
                          onChange={(e) => handleItemChange(item.tempId, 'rate', e.target.value)}
                          className="w-full bg-transparent border-none outline-none focus:ring-0 text-right font-black p-0"
                        />
                      </td>
                      <td className="py-3 text-right font-medium text-slate-500 w-24">
                        {formatCurrency(item.amount || 0)}
                      </td>
                      <td className="py-3 w-16">
                        <input 
                          type="number" 
                          value={item.gstPercent || ''}
                          onChange={(e) => handleItemChange(item.tempId, 'gstPercent', e.target.value)}
                          className="w-full bg-transparent border-none outline-none focus:ring-0 text-right font-bold text-indigo-600 p-0"
                        />
                      </td>
                      <td className="py-3 text-right font-black text-slate-900 w-28">
                        {formatCurrency(item.total || 0)}
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <button 
                          type="button"
                          onClick={() => handleRemoveItem(item.tempId)}
                          className="p-1 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded"
                        >
                          <Trash size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex flex-col items-end gap-2 p-4 bg-slate-50 rounded-2xl">
              <div className="grid grid-cols-2 gap-4 w-full md:w-80 mb-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">Transport</label>
                  <input 
                    type="number" 
                    value={formData.transportCharge || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, transportCharge: Number(e.target.value), grandTotal: calculateGrandTotal(items, Number(e.target.value), prev.gstAmount, prev.discount) }))}
                    className="w-full bg-white px-3 py-1.5 border border-slate-200 rounded-lg text-right font-bold text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">GST Amt</label>
                  <input 
                    type="number" 
                    value={formData.gstAmount || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, gstAmount: Number(e.target.value), grandTotal: calculateGrandTotal(items, prev.transportCharge, Number(e.target.value), prev.discount) }))}
                    className="w-full bg-white px-3 py-1.5 border border-slate-200 rounded-lg text-right font-bold text-sm text-indigo-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-rose-400 uppercase">Discount</label>
                  <input 
                    type="number" 
                    value={formData.discount || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, discount: Number(e.target.value), grandTotal: calculateGrandTotal(items, prev.transportCharge, prev.gstAmount, Number(e.target.value)) }))}
                    className="w-full bg-white px-3 py-1.5 border border-slate-200 rounded-lg text-right font-bold text-sm text-rose-600"
                  />
                </div>
                <div className="space-y-1">
                   <label className="text-[10px] font-black text-slate-400 uppercase">Total Items</label>
                   <div className="w-full py-1.5 text-right font-black text-slate-700">{items.length}</div>
                </div>
              </div>
              <div className="flex justify-between w-full md:w-80 text-sm border-t border-slate-200 pt-2">
                <span className="text-slate-500 font-black uppercase text-[10px]">Grand Total:</span>
                <span className="font-black text-[#4f46e5] text-2xl">{formatCurrency(formData.grandTotal || 0)}</span>
              </div>
            </div>
          </div>

          {editingQuotation && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-indigo-500 uppercase flex items-center gap-1">
                <History size={12} /> Update Reason *
              </label>
              <input 
                required
                type="text" 
                value={(formData as any).updateReason || ''}
                onChange={(e) => setFormData({...formData, updateReason: e.target.value} as any)}
                placeholder="Why are you updating this quotation? (e.g. Rate revision)"
                className="w-full px-4 py-2.5 bg-indigo-50/50 border border-indigo-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 italic"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase">Remarks / Special Notes</label>
            <textarea 
              value={formData.remarks || ''}
              onChange={(e) => setFormData({...formData, remarks: e.target.value})}
              placeholder="Any additional terms or notes..."
              className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 h-20"
            />
          </div>

          {shares.length > 0 && (
            <div className="bg-indigo-50/50 rounded-2xl p-4 space-y-3">
              <h3 className="text-xs font-black text-indigo-600 uppercase tracking-widest flex items-center gap-2">
                <Share2 size={14} /> Partner Share Distribution
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                {shares.map((share, idx) => (
                  <div key={idx} className="bg-white p-3 rounded-xl border border-indigo-100 shadow-sm">
                    <div className="text-[10px] font-black text-slate-400 uppercase leading-none mb-1">{share.partyName}</div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-sm font-black text-slate-800">{formatCurrency(share.calculatedAmount || 0)}</span>
                      <span className="text-[10px] font-bold text-slate-400">
                        ({share.shareValue}{share.shareType === 'Percentage' ? '%' : ' p/t'})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-6">
            <button 
              type="button" 
              onClick={() => setIsModalOpen(false)}
              className="px-6 py-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-all"
            >
              Cancel
            </button>
            <button 
              type="submit"
              className="px-8 py-2.5 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all flex items-center gap-2"
            >
              <Save size={18} />
              {editingQuotation ? "Update Quotation" : "Save Quotation"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

const SharesTable: React.FC<{ quotationId: number }> = ({ quotationId }) => {
  const shares = useLiveQuery(() => db.quotationShareDetails.where('quotationId').equals(quotationId).toArray(), [quotationId]);
  const partners = useLiveQuery(async () => {
    const list = await db.parties.toArray();
    return list.filter(p => p.isPartner);
  }, []);
  
  if (!shares || shares.length === 0) return null;

  return (
    <div className="pt-4 border-t border-slate-100">
      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1">
        <Share2 size={10} /> Partner Share Details
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {shares.map(share => {
          const party = partners?.find(p => p.name === share.partyName);
          return (
            <div key={share.id} className="flex flex-col bg-slate-50 p-2 rounded-lg border border-slate-200/50">
              <span className="text-[11px] font-bold text-slate-500">{share.partyName}</span>
              <div className="flex items-center gap-2 justify-between">
                <div className="flex items-center gap-1">
                  <span className="text-sm font-black text-indigo-600">{formatCurrency(share.calculatedAmount)}</span>
                  <span className="text-[10px] font-black bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded leading-none">
                    {share.shareValue}{share.shareType === 'Percentage' ? '%' : ''}
                    {share.shareType === 'Price' ? <IndianRupee size={8} className="inline ml-0.5" /> : ''}
                  </span>
                </div>
                <div className="flex flex-col items-end">
                   <span className="text-[8px] font-black text-slate-400 uppercase">Balance</span>
                   <span className={cn(
                     "text-[10px] font-black",
                     (party?.currentBalance || 0) > 0 ? "text-rose-600" : "text-emerald-600"
                   )}>
                     {formatCurrency(party?.currentBalance || 0)}
                   </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ItemsTable: React.FC<{ quotationId: number }> = ({ quotationId }) => {
  const items = useLiveQuery(() => db.quotationItems.where('quotationId').equals(quotationId).toArray(), [quotationId]);
  
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">
            <th className="pb-2">Material Name</th>
            <th className="pb-2 text-right">Quantity</th>
            <th className="pb-2 text-right">Rate</th>
            <th className="pb-2 text-right">GST</th>
            <th className="pb-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-indigo-50/50">
          {items?.map(item => (
            <tr key={item.id} className="text-slate-600">
              <td className="py-2 font-bold">{item.materialName}</td>
              <td className="py-2 text-right">{item.quantity} Ton</td>
              <td className="py-2 text-right">{formatCurrency(item.rate)}</td>
              <td className="py-2 text-right text-[10px] font-black text-indigo-400">{item.gstPercent}% ({formatCurrency(item.gstAmount)})</td>
              <td className="py-2 text-right font-black text-slate-800">{formatCurrency(item.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const QuotationPriceTimeline: React.FC = () => {
  const history = useLiveQuery(() => db.quotationPriceHistory.reverse().toArray());
  const parties = useLiveQuery(() => db.parties.toArray());

  if (!history || history.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-slate-200 shadow-sm">
         <History className="mx-auto text-slate-300 mb-4" size={48} />
         <h3 className="text-lg font-bold text-slate-700">No Price History Found</h3>
         <p className="text-slate-500 text-sm">Update quotation rates to see price tracking here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
         <div className="bg-white p-4 rounded-2xl border border-slate-100 flex items-center gap-4 shadow-sm">
           <div className="bg-emerald-100 text-emerald-600 p-3 rounded-xl"><TrendingUp size={24} /></div>
           <div>
             <div className="text-[10px] font-black text-slate-400 uppercase">Average Hike</div>
             <div className="text-xl font-black text-slate-800">
               {((history.reduce((acc, h) => acc + h.percentageChange, 0) / history.length) || 0).toFixed(2)}%
             </div>
           </div>
         </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <th className="px-6 py-4">Date & Update</th>
                <th className="px-6 py-4">Party</th>
                <th className="px-6 py-4">Material</th>
                <th className="px-6 py-4 text-right">Old Price</th>
                <th className="px-6 py-4 text-right">New Price</th>
                <th className="px-6 py-4 text-right">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-sm">
              {history.map(h => {
                const party = parties?.find(p => p.id === h.partyId);
                return (
                  <tr key={h.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900">{formatDate(h.createdAt)}</span>
                        <span className="text-[10px] text-slate-400 font-medium italic">{h.updateReason}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                         <span className="text-slate-700 font-bold">{party?.name || 'Walk-in'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-black uppercase text-indigo-600">{h.materialName}</td>
                    <td className="px-6 py-4 text-right text-slate-500">{formatCurrency(h.oldPrice)}</td>
                    <td className="px-6 py-4 text-right font-black text-slate-900">{formatCurrency(h.newPrice)}</td>
                    <td className="px-6 py-4 text-right">
                       <div className={cn(
                         "flex items-center justify-end gap-1 font-black",
                         h.difference > 0 ? "text-rose-600" : "text-emerald-600"
                       )}>
                         {h.difference > 0 ? <TrendingUp size={12} /> : <TrendingUp size={12} className="rotate-180" />}
                         {Math.abs(h.percentageChange).toFixed(1)}%
                       </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const QuotationReports: React.FC = () => {
  const quotations = useLiveQuery(() => db.quotations.toArray());
  const activeCount = quotations?.filter(q => q.status === 'Active').length || 0;
  const closedCount = quotations?.filter(q => q.status === 'Closed').length || 0;
  const totalValue = quotations?.reduce((acc, q) => acc + q.grandTotal, 0) || 0;
  const expiredCount = quotations?.filter(q => q.status === 'Active' && q.validTill && q.validTill < Date.now()).length || 0;

  return (
    <div className="space-y-6">
       <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
             <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Quotations</div>
             <div className="text-3xl font-black text-slate-800">{quotations?.length || 0}</div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
             <div className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-1">Active Status</div>
             <div className="text-3xl font-black text-emerald-600">{activeCount}</div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
             <div className="text-[10px] font-black text-rose-400 uppercase tracking-widest mb-1">Closed Status</div>
             <div className="text-3xl font-black text-rose-600">{closedCount}</div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
             <div className="text-[10px] font-black text-amber-400 uppercase tracking-widest mb-1">Expired (Active)</div>
             <div className="text-3xl font-black text-amber-600">{expiredCount}</div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
             <div className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-1">Estimated Value</div>
             <div className="text-2xl font-black text-indigo-600">{formatCurrency(totalValue)}</div>
          </div>
       </div>

       <div className="bg-indigo-600 rounded-2xl p-8 text-white flex flex-col items-center gap-4 text-center shadow-xl shadow-indigo-900/20">
          <TrendingUp size={48} className="animate-pulse" />
          <div>
            <h2 className="text-2xl font-black">Advanced Reports Coming Soon</h2>
            <p className="text-indigo-100 text-sm max-w-md mx-auto">
              We are building deep analytics for material-wise conversion rates and profitability models.
            </p>
          </div>
          <button className="bg-white text-indigo-600 px-6 py-2 rounded-xl font-bold text-sm">
             Explore Current History
          </button>
       </div>
    </div>
  );
};
