import React, { useState, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import * as XLSX from 'xlsx';
import { db, type Transaction, type Party, type Item } from '../db';
import { 
  Upload, 
  FileUp, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  Trash2, 
  FileSpreadsheet,
  AlertTriangle,
  History,
  Info,
  X,
  Loader2
} from 'lucide-react';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Modal } from './Modal';

interface BulkRow {
  purchaseDate: string;
  supplierName: string;
  supplierMobile?: string;
  invoiceNumber: string;
  stoneType: string;
  vehicleNumber: string;
  grossWeight: number;
  tareWeight: number;
  ratePerTon: number;
  transportType?: 'Customer' | 'Our' | 'Outside';
  distanceKM?: number;
  transportAmount?: number;
}

interface ValidatedRow extends BulkRow {
  id: string;
  netWeight: number;
  amount: number;
  status: 'valid' | 'invalid' | 'duplicate' | 'warning';
  errors: string[];
  isNewSupplier?: boolean;
  isNewStone?: boolean;
}

export const StonePurchaseBulkUpload: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const [file, setFile] = useState<File | null>(null);
  const [data, setData] = useState<ValidatedRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [importStatus, setImportStatus] = useState<{ current: number; total: number } | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const downloadSample = () => {
    const sampleData = [
      {
        "Purchase Date": "2024-05-01",
        "Supplier Name": "Maa Tarini Stone Crusher",
        "Supplier Mobile": "9876543210",
        "Invoice Number": "INV-1001",
        "Stone Type": "20mm Metal",
        "Vehicle Number": "OD-02-AK-1234",
        "Gross Weight": 25.50,
        "Tare Weight": 10.20,
        "Rate Per Ton": 650,
        "Transport Type": "Our",
        "Distance KM": 45,
        "Transport Amount": 1200
      }
    ];

    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Stone_Purchase_Format");
    XLSX.writeFile(wb, "Stone_Purchase_Sample.xlsx");
  };

  const validateRows = async (rows: any[]): Promise<ValidatedRow[]> => {
    const validated: ValidatedRow[] = [];
    const parties = await db.parties.toArray();
    const items = await db.items.toArray();
    const existingPurchases = await db.transactions.where('type').equals('Purchase').toArray();

    for (const [index, row] of rows.entries()) {
      const rowData: BulkRow = {
        purchaseDate: row["Purchase Date"] || row["purchaseDate"],
        supplierName: row["Supplier Name"] || row["supplierName"],
        supplierMobile: row["Supplier Mobile"] || row["supplierMobile"],
        invoiceNumber: row["Invoice Number"] || row["invoiceNumber"],
        stoneType: row["Stone Type"] || row["stoneType"],
        vehicleNumber: row["Vehicle Number"] || row["vehicleNumber"],
        grossWeight: Number(row["Gross Weight"] || row["grossWeight"] || 0),
        tareWeight: Number(row["Tare Weight"] || row["tareWeight"] || 0),
        ratePerTon: Number(row["Rate Per Ton"] || row["ratePerTon"] || 0),
        transportType: (row["Transport Type"] || row["transportType"] || 'Our') as any,
        distanceKM: Number(row["Distance KM"] || row["distanceKM"] || 0),
        transportAmount: Number(row["Transport Amount"] || row["transportAmount"] || 0)
      };

      const errors: string[] = [];
      const netWeight = Math.max(0, rowData.grossWeight - rowData.tareWeight);
      const amount = netWeight * rowData.ratePerTon;

      if (!rowData.purchaseDate) errors.push("Date missing");
      if (!rowData.supplierName) errors.push("Supplier missing");
      if (!rowData.stoneType) errors.push("Stone type missing");
      if (rowData.grossWeight <= rowData.tareWeight) errors.push("Invalid weights");
      if (rowData.ratePerTon <= 0) errors.push("Rate missing/invalid");

      // Duplicate Check
      const isDuplicate = existingPurchases.some(p => 
        (p.partyId && parties.find(pt => pt.name === rowData.supplierName)?.id === p.partyId && p.invoiceNo === rowData.invoiceNumber) ||
        (p.truckNo === rowData.vehicleNumber && 
         formatDate(p.date) === formatDate(new Date(rowData.purchaseDate).getTime()) && p.grossWeight === rowData.grossWeight)
      );

      const supplierExists = parties.find(p => p.name.toLowerCase() === rowData.supplierName?.toLowerCase());
      const stoneExists = items.find(i => i.name.toLowerCase() === rowData.stoneType?.toLowerCase());

      validated.push({
        ...rowData,
        id: `row-${index}`,
        netWeight,
        amount,
        status: errors.length > 0 ? 'invalid' : (isDuplicate ? 'duplicate' : 'valid'),
        errors,
        isNewSupplier: !supplierExists,
        isNewStone: !stoneExists
      });
    }

    return validated;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary', cellDates: true });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);
        
        const validated = await validateRows(data);
        setData(validated);
        setFile(file);
      } catch (err) {
        alert("Error reading file. Please check the format.");
      } finally {
        setLoading(false);
      }
    };
    reader.readAsBinaryString(file);
  };

  const finalizeImport = async () => {
    const validRows = data.filter(r => r.status !== 'invalid');
    if (validRows.length === 0) return alert("No valid rows to import");

    setLoading(true);
    setImportStatus({ current: 0, total: validRows.length });

    try {
      await db.transaction('rw', [
        db.transactions, 
        db.parties, 
        db.items, 
        db.bulkUploadHistory, 
        db.bulkUploadErrorLog
      ], async () => {
        
        for (let i = 0; i < validRows.length; i++) {
          const row = validRows[i];
          setImportStatus({ current: i + 1, total: validRows.length });

          // 1. Ensure Supplier Exists
          let supplier = await db.parties.where('name').equals(row.supplierName).first();
          if (!supplier) {
            const supplierId = await db.parties.add({
              name: row.supplierName,
              code: `SUP-${Date.now().toString().slice(-4)}`,
              isSupplier: true,
              isCustomer: false,
              isTransporter: false,
              isPartner: false,
              phone: row.supplierMobile || '',
              address: '',
              openingBalance: 0,
              openingBalanceType: 'Credit',
              currentBalance: 0,
              createdAt: Date.now()
            }) as number;
            supplier = await db.parties.get(supplierId);
          }

          // 2. Ensure Stone Item Exists
          let item = await db.items.where('name').equals(row.stoneType).first();
          if (!item) {
            await db.items.add({
              name: row.stoneType,
              code: `ITEM-${Date.now().toString().slice(-4)}`,
              category: 'Material',
              unit: 'Ton',
              isPurchaseItem: true,
              isSaleItem: true,
              isServiceItem: false,
              purchaseRate: row.ratePerTon,
              saleRate: row.ratePerTon * 1.2,
              isTransportApplicable: true,
              maintainStock: true,
              openingStockQty: 0,
              openingStockValue: 0,
              minStockLevel: 10,
              currentStock: 0,
              isGSTApplicable: false,
              hsnSacCode: '',
              remarks: 'Auto-created via import',
              createdAt: Date.now(),
              transportRate: 0,
              transportMode: 'Excluded'
            });
            item = await db.items.where('name').equals(row.stoneType).first();
          }

          // 4. Record Transaction
          const totalBill = row.amount + (row.transportAmount || 0);
          const txId = await db.transactions.add({
            date: new Date(row.purchaseDate).getTime(),
            partyId: supplier?.id,
            type: 'Purchase',
            category: 'Stone Purchase',
            amount: totalBill,
            materialAmount: row.amount,
            transportAmount: row.transportAmount || 0,
            materialType: row.stoneType,
            truckNo: row.vehicleNumber,
            quantity: row.netWeight,
            rate: row.ratePerTon,
            invoiceNo: row.invoiceNumber,
            grossWeight: row.grossWeight,
            tareWeight: row.tareWeight,
            netWeight: row.netWeight,
            transportType: row.transportType,
            distance: row.distanceKM,
            paymentMethod: 'Credit',
            description: `Bulk Import - Inv: ${row.invoiceNumber}`
          }) as number;

          // 5. Update Stock and Balances
          if (supplier) {
            await db.parties.update(supplier.id!, {
              currentBalance: supplier.currentBalance - totalBill
            });
          }

          if (item) {
            await db.items.update(item.id!, {
              currentStock: (item.currentStock || 0) + row.netWeight
            });
          }
        }

        // 6. Log History
        await db.bulkUploadHistory.add({
          uploadDate: Date.now(),
          fileName: file?.name || 'unknown',
          userName: 'Admin',
          totalRows: data.length,
          importedRows: validRows.length,
          failedRows: data.filter(r => r.status === 'invalid').length,
          duplicateRows: data.filter(r => r.status === 'duplicate').length,
          status: validRows.length === data.length ? 'Completed' : 'Partially Completed',
          type: 'Stone Purchase'
        });
      });

      alert("Import Successful!");
      onClose();
    } catch (err) {
      console.error(err);
      alert("Import failed during transaction. Check logs.");
    } finally {
      setLoading(false);
      setImportStatus(null);
    }
  };

  const removeRow = (id: string) => {
    setData(data.filter(r => r.id !== id));
  };

  const uploadHistory = useLiveQuery(() => db.bulkUploadHistory.orderBy('uploadDate').reverse().toArray());

  const undoImport = async (historyId: number) => {
    if (!confirm("Are you sure you want to undo this import? This will delete all transactions created during this upload.")) return;
    
    setLoading(true);
    try {
      const history = await db.bulkUploadHistory.get(historyId);
      if (!history) return;

      await db.transaction('rw', [db.transactions, db.parties, db.items, db.bulkUploadHistory], async () => {
        // Find transactions from this import
        const txs = await db.transactions
          .filter(t => t.description?.startsWith('Bulk Import -') && t.date >= history.uploadDate - 3600000 && t.date <= history.uploadDate + 3600000)
          .toArray();

        for (const tx of txs) {
          // Revert balances
          if (tx.partyId) {
            const party = await db.parties.get(tx.partyId);
            if (party) await db.parties.update(party.id!, { currentBalance: party.currentBalance + (tx.amount || 0) });
          }
          // Revert stock
          if (tx.materialType) {
            const item = await db.items.where('name').equals(tx.materialType).first();
            if (item) await db.items.update(item.id!, { currentStock: (item.currentStock || 0) - (tx.quantity || 0) });
          }

          await db.transactions.delete(tx.id!);
        }
        await db.bulkUploadHistory.delete(historyId);
      });
      alert("Import undone successfully");
    } catch (err) {
      alert("Undo failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Bulk Upload Stone Purchases" className="max-w-6xl">
      <div className="space-y-6">
        <div className="flex gap-2 border-b border-slate-100 pb-px">
          <button 
            onClick={() => setShowHistory(false)}
            className={cn(
              "px-4 py-2 text-sm font-bold transition-all border-b-2",
              !showHistory ? "text-indigo-600 border-indigo-600" : "text-slate-400 border-transparent"
            )}
          >
            Upload File
          </button>
          <button 
            onClick={() => setShowHistory(true)}
            className={cn(
              "px-4 py-2 text-sm font-bold transition-all border-b-2",
              showHistory ? "text-indigo-600 border-indigo-600" : "text-slate-400 border-transparent"
            )}
          >
            History & Undo
          </button>
        </div>

        {showHistory ? (
          <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase">
                  <th className="px-6 py-4">Upload Date</th>
                  <th className="px-6 py-4">File Name</th>
                  <th className="px-6 py-4">Imported Rows</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-sm">
                {!uploadHistory || uploadHistory.length === 0 ? (
                  <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-400 italic">No upload history.</td></tr>
                ) : (
                  uploadHistory.map(h => (
                    <tr key={h.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 text-slate-500 font-medium">{formatDate(h.uploadDate)}</td>
                      <td className="px-6 py-4 font-bold text-slate-800">{h.fileName}</td>
                      <td className="px-6 py-4 font-black text-indigo-600">{h.importedRows} / {h.totalRows}</td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-black uppercase",
                          h.status === 'Completed' ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                        )}>{h.status}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => undoImport(h.id!)}
                          className="text-rose-500 hover:text-rose-600 text-xs font-bold px-3 py-1 bg-rose-50 rounded-lg transition-all"
                        >
                          Undo Import
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : !file ? (
          <div className="p-12 border-2 border-dashed border-slate-200 rounded-3xl text-center bg-slate-50/50">
            <div className="mx-auto w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mb-4">
              <FileUp className="text-indigo-500" size={32} />
            </div>
            <h3 className="text-lg font-bold text-slate-800">Choose Excel or CSV file</h3>
            <p className="text-slate-500 text-sm mb-6 max-w-xs mx-auto">Upload your stone purchase logs to process them in bulk.</p>
            
            <div className="flex items-center justify-center gap-4">
              <label className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-bold cursor-pointer transition-all shadow-lg shadow-indigo-200">
                <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} className="hidden" />
                Select File
              </label>
              <button onClick={downloadSample} className="flex items-center gap-2 text-slate-600 hover:text-slate-800 font-bold px-4 py-2 text-sm">
                <Download size={18} />
                Sample Format
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="p-2 bg-emerald-50 rounded-lg">
                  <FileSpreadsheet className="text-emerald-600" size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800">{file.name}</h3>
                  <p className="text-xs text-slate-500">{(file.size / 1024).toFixed(2)} KB • {data.length} rows detected</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => { setFile(null); setData([]); }}
                  className="px-4 py-2 text-rose-600 font-bold text-sm hover:bg-rose-50 rounded-xl transition-all"
                >
                  Change File
                </button>
                <button 
                  onClick={finalizeImport}
                  disabled={loading}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-xl font-bold shadow-lg shadow-indigo-200 flex items-center gap-2 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Importing ({importStatus?.current}/{importStatus?.total})
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={18} />
                      Finalize Import
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-4">
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100">
                <p className="text-[10px] font-black text-emerald-600 uppercase">Valid Rows</p>
                <p className="text-2xl font-black text-emerald-700">{data.filter(r => r.status === 'valid').length}</p>
              </div>
              <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100">
                <p className="text-[10px] font-black text-amber-600 uppercase">Duplicates</p>
                <p className="text-2xl font-black text-amber-700">{data.filter(r => r.status === 'duplicate').length}</p>
              </div>
              <div className="p-4 bg-rose-50 rounded-2xl border border-rose-100">
                <p className="text-[10px] font-black text-rose-600 uppercase">Errors</p>
                <p className="text-2xl font-black text-rose-700">{data.filter(r => r.status === 'invalid').length}</p>
              </div>
              <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100">
                <p className="text-[10px] font-black text-indigo-600 uppercase">Warnings</p>
                <p className="text-2xl font-black text-indigo-700">{data.filter(r => r.isNewSupplier || r.isNewStone).length}</p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
              <div className="max-h-[400px] overflow-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-white shadow-sm">
                    <tr className="text-[10px] uppercase font-black text-slate-400">
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Supplier</th>
                      <th className="px-4 py-3">Stone Type</th>
                      <th className="px-4 py-3">Weight (Net)</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-xs">
                    {data.map((row) => (
                      <tr key={row.id} className={cn(
                        "hover:bg-slate-50 transition-colors",
                        row.status === 'invalid' ? 'bg-rose-50/30' : 
                        row.status === 'duplicate' ? 'bg-amber-50/30' : ''
                      )}>
                        <td className="px-4 py-3">
                          {row.status === 'valid' ? <CheckCircle2 size={16} className="text-emerald-500" /> : 
                           row.status === 'invalid' ? <AlertCircle size={16} className="text-rose-500" /> : 
                           <AlertTriangle size={16} className="text-amber-500" />}
                        </td>
                        <td className="px-4 py-3 font-medium">{row.purchaseDate}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-700">{row.supplierName}</span>
                            {row.isNewSupplier && <span className="text-[9px] text-indigo-500 font-bold uppercase">New Supplier</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col">
                            <span className="font-medium text-slate-600">{row.stoneType}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-bold">{row.netWeight.toFixed(2)} MT</td>
                        <td className="px-4 py-3 font-black text-indigo-600">{formatCurrency(row.amount)}</td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => removeRow(row.id)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg">
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 p-4 bg-amber-50 rounded-2xl border border-amber-100">
          <Info size={18} className="text-amber-600 shrink-0" />
          <p className="text-xs text-amber-800 leading-relaxed">
            <strong>Pro Tip:</strong> New suppliers and stone types will be created automatically if they don't exist. Duplicate detection works by checking Supplier + Invoice or Date + Vehicle + Weight.
          </p>
        </div>
      </div>
    </Modal>
  );
};
