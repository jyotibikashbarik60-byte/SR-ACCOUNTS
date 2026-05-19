import Dexie, { type Table } from 'dexie';

export interface Party {
  id?: number;
  name: string;
  code: string;
  isSupplier: boolean;
  isCustomer: boolean;
  isTransporter: boolean;
  isPartner: boolean;
  phone: string;
  alternatePhone?: string;
  village?: string;
  po?: string;
  district?: string;
  state?: string;
  address: string;
  gstNo?: string;
  panNo?: string;
  openingBalance: number;
  openingBalanceType: 'Debit' | 'Credit'; // Debit = Receivable, Credit = Payable
  currentBalance: number;
  creditLimit?: number;
  paymentTerms?: string;
  createdAt: number;
}

export interface BankAccount {
  id?: number;
  bankName: string;
  accountNumber: string;
  openingBalance: number;
  openingBalanceType: 'Debit' | 'Credit';
  balance: number;
  lastUpdated: number;
}

export interface Item {
  id?: number;
  name: string;
  code: string;
  category: 'Material' | 'Service' | 'Expense';
  unit: string;
  isPurchaseItem: boolean;
  isSaleItem: boolean;
  isServiceItem: boolean;
  purchaseRate: number;
  saleRate: number;
  isTransportApplicable: boolean;
  transportMode: 'Included' | 'Excluded';
  transportRate: number;
  maintainStock: boolean;
  openingStockQty: number;
  openingStockValue: number;
  minStockLevel: number;
  currentStock: number;
  isGSTApplicable: boolean;
  hsnSacCode?: string;
  machineModel?: string;
  machineSerialNo?: string;
  machineBrand?: string;
  engineHoursAtOpening?: number;
  remarks?: string;
  createdAt: number;
  defaultTransportPartyId?: number;
}

export interface PaymentSplit {
  id?: number;
  transactionId: number;
  method: string;
  amount: number;
  bankId?: number;
  refNo?: string;
  remarks?: string;
}

export interface BulkUploadHistory {
  id?: number;
  uploadDate: number;
  fileName: string;
  totalRows: number;
  successRows?: number;
  errorRows?: number;
  status: 'Completed' | 'Failed' | 'Partial' | 'Partially Completed';
  type: 'Stone Purchase';
  importedRows?: number;
  userName?: string;
  failedRows?: number;
  duplicateRows?: number;
}

export interface BulkUploadErrorLog {
  id?: number;
  uploadId: number;
  rowNumber: number;
  rowData: string;
  errorMessage: string;
}

export interface Transaction {
  id?: number;
  date: number;
  partyId?: number;
  employeeId?: number;
  type: 'Income' | 'Expense' | 'Payment' | 'Receipt' | 'Transfer' | 'Purchase' | 'Service' | 'Sale';
  category: string; // 'Diesel', 'Labour', 'Food', 'Maintenance', 'Material Sale', 'Purchase', 'Service', etc.
  amount: number;
  paymentMethod: 'Cash' | 'Bank' | 'UPI' | 'Credit';
  bankId?: number;
  description: string;
  refNo?: string; // Bill No, Truck No, etc.
  siteId?: string; // Multi-site support
  
  // Purchase & Sales Specific
  truckNo?: string;
  rstNo?: string;
  materialType?: string;
  quantity?: number; // tons/units/liters
  rate?: number;

  // Stone Purchase Specific
  invoiceNo?: string;
  purchaseType?: 'Supplier';
  grossWeight?: number;
  tareWeight?: number;
  netWeight?: number;
  
  // Transport Logic
  hasTransport?: boolean;
  isTransportIncluded?: boolean; // Included in same party bill or separate
  transportAmount?: number;
  transportPartyId?: number;
  materialAmount?: number; // Base cost before transport
  gstAmount?: number;
  totalBeforeRoundOff?: number;
  roundOff?: number;
  netPayable?: number;
  
  // Transport Fields
  transportType?: 'Customer' | 'Our' | 'Outside';
  vehicleOwnerId?: number;
  vehicleOwnerName?: string;
  driverName?: string;
  driverPhone?: string;
  trips?: number;
  distance?: number;
  transportRateMode?: 'Fixed' | 'TonKM' | 'Per Trip' | 'Per Ton';
  perTripRate?: number;
  perTonRate?: number;
  totalTrips?: number;
  totalTon?: number;
  transportRate?: number;
  dieselExpense?: number;
  loadingCharge?: number;
  unloadingCharge?: number;
  tollCharge?: number;
  miscExpense?: number;

  // Driver Commission
  hasDriverCommission?: boolean;
  driverCommissionType?: 'Fixed' | 'Percentage';
  driverCommissionRate?: number;
  driverCommissionAmount?: number;
  driverCommissionStatus?: 'Paid' | 'Unpaid';
  
  // Service Specific
  serviceType?: string; // Excavator, JCB, etc.
  workingHours?: number;
  startReading?: number;
  closeReading?: number;
  dieselProvided?: boolean;
  operatorIncluded?: boolean;
  siteLocation?: string;

  // Payment Specific
  voucherNo?: string;
  toBankId?: number; // For Bank-to-Bank or Bank-to-Cash transfers
  salaryMonth?: string; // e.g. "2024-03"
  bonus?: number;
  deductions?: number;
  paymentCategory?: string; // Additional granularity
  status?: 'Pending' | 'Completed' | 'Rejected';
  
  tripId?: number;
  machineId?: number;
  advanceDeducted?: number;
  dieselDeducted?: number;
}

export interface Quotation {
  id?: number;
  quotationNo: string;
  date: number;
  customerName: string;
  partyId?: number;
  mobile?: string;
  vehicleNo?: string;
  driverName?: string;
  address?: string;
  remarks?: string;
  status: 'Active' | 'Closed';
  validTill?: number;
  closingReason?: string;
  closingDate?: number;
  transportCharge?: number;
  gstAmount?: number;
  discount?: number;
  grandTotal: number;
  createdAt: number;
  updatedAt?: number;
}

export interface QuotationPriceHistory {
  id?: number;
  quotationId: number;
  partyId: number;
  materialName: string;
  oldPrice: number;
  newPrice: number;
  difference: number;
  percentageChange: number;
  updatedBy: string;
  updateReason: string;
  createdAt: number;
}

export interface QuotationItem {
  id?: number;
  quotationId: number;
  materialName: string;
  quantity: number;
  rate: number;
  amount: number;
  gstPercent: number;
  gstAmount: number;
  total: number;
}

export interface QuotationShareDetail {
  id?: number;
  quotationId: number;
  partyName: string;
  shareType: 'Price' | 'Percentage';
  shareValue: number;
  calculatedAmount: number;
}

export interface QuotationLedger {
  id?: number;
  partnerId: number;
  date: number;
  type: 'Quotation Share' | 'Payment' | 'Opening Balance' | 'Purchase Share';
  description: string;
  debit: number;
  credit: number;
  balance: number;
  quotationId?: number;
  paymentId?: number;
}

export interface QuotationPayment {
  id?: number;
  partnerId: number;
  date: number;
  amount: number;
  method: 'Cash' | 'Bank' | 'UPI';
  bankId?: number;
  refNo?: string;
  remarks?: string;
}

export interface DieselPurchase {
  id?: number;
  date: number;
  invoiceNo: string;
  partyId: number; // Supplier
  quantity: number; // Liters
  rate: number;
  totalAmount: number;
  transportCharge: number;
  finalAmount: number;
  paymentType: 'Cash' | 'Bank';
  paymentStatus: 'Paid' | 'Pending';
  tankLocation: string;
  remarks: string;
}

export interface DieselSale {
  id?: number;
  date: number;
  partyId: number; // Customer/Party
  vehicleNo: string;
  driverName?: string;
  quantity: number;
  rate: number;
  totalAmount: number;
  paymentStatus: 'Paid' | 'Pending';
  remarks: string;
}

export interface DieselIssue {
  id?: number;
  date: number;
  vehicleNo: string;
  driverName?: string;
  machineType?: string;
  quantity: number;
  currentReading?: number; // Meter/Hour
  purpose: string;
  remarks: string;
}

export interface DieselPriceHistory {
  id?: number;
  date: number;
  oldPrice: number;
  newPrice: number;
  difference: number;
  supplierName: string;
}

export interface DieselStock {
  id?: number;
  tankName: string;
  currentStock: number;
  lastUpdated: number;
}

export interface ExpenseProduct {
  id?: number;
  name: string;
  code: string;
  category: string;
  unit: string;
  openingStock: number;
  currentStock: number;
  minStockAlert: number;
  purchaseRate: number;
  saleRate: number;
  hsnCode?: string;
  location?: string;
  status: 'Active' | 'Inactive';
}

export interface ExpenseProductPurchase {
  id?: number;
  date: number;
  invoiceNo: string;
  partyId: number; // Supplier
  productId: number;
  quantity: number;
  rate: number;
  gstAmount: number;
  transportCharge: number;
  totalAmount: number;
  paymentStatus: 'Paid' | 'Pending';
  remarks?: string;
}

export interface ExpenseProductSale {
  id?: number;
  date: number;
  partyId: number; // Customer
  productId: number;
  quantity: number;
  rate: number;
  gstAmount: number;
  totalAmount: number;
  paymentStatus: 'Paid' | 'Pending';
  remarks?: string;
}

export interface ExpenseMachineUsage {
  id?: number;
  date: number;
  machineId: number; // Linked to service items or machine table
  operatorName?: string;
  productId: number;
  quantity: number;
  purpose: string;
  remarks?: string;
}

export interface ExpenseProductPriceHistory {
  id?: number;
  date: number;
  productId: number;
  oldPurchaseRate: number;
  newPurchaseRate: number;
  oldSaleRate: number;
  newSaleRate: number;
  partyName: string;
}

// Payroll & Attendance Interfaces
export interface Employee {
  id?: number;
  employeeId: string;
  name: string;
  type: 'Labour' | 'Driver' | 'Operator' | 'Staff';
  department: string;
  designation: string;
  phone: string;
  baseSalary: number;
  salaryType: 'Monthly' | 'Daily' | 'Hourly' | 'Trip-based';
  bankName?: string;
  accountNo?: string;
  ifsc?: string;
  joiningDate: number;
  status: 'Active' | 'Inactive';
  shiftId?: number;
  overtimeRate?: number;
  currentBalance?: number; // For tracking advances and dues
}

export interface Attendance {
  id?: number;
  employeeId: number;
  date: number; // timestamp (day start)
  status: 'Present' | 'Absent' | 'Half Day' | 'Leave' | 'Holiday' | 'Weekly Off';
  checkIn?: string; // HH:mm
  checkOut?: string;
  totalHours?: number;
  overtimeHours?: number;
  shiftId?: number;
  remarks?: string;
}

export interface Shift {
  id?: number;
  name: string;
  startTime: string;
  endTime: string;
  breakTime: number; // minutes
  graceTime: number; // minutes
}

export interface Leave {
  id?: number;
  employeeId: number;
  fromDate: number;
  toDate: number;
  totalDays: number;
  type: 'Casual' | 'Sick' | 'Paid' | 'Emergency' | 'Unpaid';
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
}

export interface Advance {
  id?: number;
  employeeId: number;
  date: number;
  amount: number;
  recoveryAmount: number; // Amount deducted from salaries so far
  description?: string;
  status: 'Pending' | 'Recovered' | 'Cancelled';
}

export interface Salary {
  id?: number;
  employeeId: number;
  month: string; // YYYY-MM
  year: number;
  basicSalary: number;
  presentDays: number;
  absentDays: number;
  halfDays: number;
  overtimeHours: number;
  overtimeAmount: number;
  bonus: number;
  incentives: number;
  allowances: number;
  advanceDeduction: number;
  otherDeductions: number;
  pfDeduction: number;
  esiDeduction: number;
  netSalary: number;
  paymentDate?: number;
  paymentMethod?: string;
  transactionId?: string;
  status: 'Draft' | 'Approved' | 'Paid';
  remarks?: string;
}

export interface LedgerGroup {
  id?: number;
  name: string;
  type: 'Asset' | 'Liability' | 'Income' | 'Expense' | 'Equity';
  parentId?: number;
}

export interface Ledger {
  id?: number;
  name: string;
  groupId: number;
  code?: string;
  openingBalance: number;
  openingBalanceType: 'Debit' | 'Credit';
  currentBalance: number;
  partyId?: number; // Optional: Link to party
  bankAccountId?: number; // Optional: Link to bank account
  isSystem?: boolean;
  createdAt: number;
}

export interface Voucher {
  id?: number;
  date: number;
  voucherNo: string;
  type: 'Payment' | 'Receipt' | 'Journal' | 'Contra' | 'Sales' | 'Purchase';
  partyId?: number;
  narration?: string;
  totalAmount: number;
  refDate?: number;
  refNo?: string;
  createdAt: number;
}

export interface VoucherEntry {
  id?: number;
  voucherId: number;
  ledgerId: number;
  type: 'Debit' | 'Credit';
  amount: number;
  narration?: string;
}

export class AccountingDB extends Dexie {
  parties!: Table<Party>;
  bankAccounts!: Table<BankAccount>;
  transactions!: Table<Transaction>;
  items!: Table<Item>;
  paymentSplits!: Table<PaymentSplit>;
  bulkUploadHistory!: Table<BulkUploadHistory>;
  bulkUploadErrorLog!: Table<BulkUploadErrorLog>;
  
  // Accounting Tables
  ledgerGroups!: Table<LedgerGroup>;
  ledgers!: Table<Ledger>;
  vouchers!: Table<Voucher>;
  voucherEntries!: Table<VoucherEntry>;

  // Quotation Tables
  quotations!: Table<Quotation>;
  quotationItems!: Table<QuotationItem>;
  quotationLedgers!: Table<QuotationLedger>;
  quotationShareDetails!: Table<QuotationShareDetail>;
  quotationPriceHistory!: Table<QuotationPriceHistory>;

  // Diesel Tables
  dieselPurchases!: Table<DieselPurchase>;
  dieselSales!: Table<DieselSale>;
  dieselIssues!: Table<DieselIssue>;
  dieselPriceHistory!: Table<DieselPriceHistory>;
  dieselStock!: Table<DieselStock>;
  expenseProducts!: Table<ExpenseProduct>;
  expenseProductPurchases!: Table<ExpenseProductPurchase>;
  expenseProductSales!: Table<ExpenseProductSale>;
  expenseMachineUsage!: Table<ExpenseMachineUsage>;
  expenseProductPriceHistory!: Table<ExpenseProductPriceHistory>;

  // Payroll & Attendance Tables
  employees!: Table<Employee>;
  attendance!: Table<Attendance>;
  leaves!: Table<Leave>;
  shifts!: Table<Shift>;
  salaries!: Table<Salary>;
  advances!: Table<Advance>;

  constructor() {
    super('AccountingDB');
    this.version(20).stores({
      parties: '++id, name, code, isSupplier, isCustomer, isTransporter, isPartner',
      bankAccounts: '++id, bankName',
      transactions: '++id, date, partyId, type, category, bankId, toBankId, voucherNo, truckNo, rstNo, siteId, transportPartyId',
      items: '++id, name, code, category',
      paymentSplits: '++id, transactionId, method, bankId',
      bulkUploadHistory: '++id, uploadDate, status, type',
      bulkUploadErrorLog: '++id, uploadId',
      
      // Accounting Stores
      ledgerGroups: '++id, name, type, parentId',
      ledgers: '++id, name, groupId, partyId, bankAccountId, isSystem',
      vouchers: '++id, date, voucherNo, type, partyId',
      voucherEntries: '++id, voucherId, ledgerId, type',

      // Quotation Stores
      quotations: '++id, quotationNo, date, customerName, partyId, vehicleNo, status',
      quotationItems: '++id, quotationId, materialName',
      quotationLedgers: '++id, partnerId, date, quotationId',
      quotationShareDetails: '++id, quotationId, partyName',
      quotationPriceHistory: '++id, quotationId, partyId, materialName',

      // Diesel Stores
      dieselPurchases: '++id, date, partyId, invoiceNo',
      dieselSales: '++id, date, partyId, vehicleNo',
      dieselIssues: '++id, date, vehicleNo',
      dieselPriceHistory: '++id, date',
      dieselStock: '++id, &tankName',

      // Product Stores
      expenseProducts: '++id, name, code, category',
      expenseProductPurchases: '++id, date, partyId, productId',
      expenseProductSales: '++id, date, partyId, productId',
      expenseMachineUsage: '++id, date, machineId, productId',
      expenseProductPriceHistory: '++id, date, productId',

      // Payroll Stores
      employees: '++id, name, employeeId, type, department, status',
      attendance: '++id, employeeId, date, status, shiftId',
      leaves: '++id, employeeId, fromDate, toDate, status',
      shifts: '++id, name',
      salaries: '++id, employeeId, month, year, status',
      advances: '++id, employeeId, date, status'
    });
  }
}

export const db = new AccountingDB();

// Initial data seeder if needed
export async function seedInitialData() {
  const groupCount = await db.ledgerGroups.count();
  if (groupCount === 0) {
    // Basic Ledger Groups
    await db.ledgerGroups.bulkAdd([
      { name: 'Current Assets', type: 'Asset' },
      { name: 'Current Liabilities', type: 'Liability' },
      { name: 'Direct Income', type: 'Income' },
      { name: 'Indirect Income', type: 'Income' },
      { name: 'Direct Expenses', type: 'Expense' },
      { name: 'Indirect Expenses', type: 'Expense' },
      { name: 'Fixed Assets', type: 'Asset' },
      { name: 'Capital Account', type: 'Equity' },
      { name: 'Bank Accounts', type: 'Asset' },
      { name: 'Cash-in-Hand', type: 'Asset' },
      { name: 'Duties & Taxes', type: 'Liability' }
    ]);
  }

  const ledgerCount = await db.ledgers.count();
  if (ledgerCount === 0) {
    const assets = await db.ledgerGroups.where('name').equals('Current Assets').first();
    const cash = await db.ledgerGroups.where('name').equals('Cash-in-Hand').first();
    const bank = await db.ledgerGroups.where('name').equals('Bank Accounts').first();
    const directIncome = await db.ledgerGroups.where('name').equals('Direct Income').first();
    const directExp = await db.ledgerGroups.where('name').equals('Direct Expenses').first();
    const duties = await db.ledgerGroups.where('name').equals('Duties & Taxes').first();

    await db.ledgers.bulkAdd([
      { name: 'Cash', groupId: cash?.id || 1, openingBalance: 0, openingBalanceType: 'Debit', currentBalance: 0, isSystem: true, createdAt: Date.now() },
      { name: 'Sales Account', groupId: directIncome?.id || 3, openingBalance: 0, openingBalanceType: 'Credit', currentBalance: 0, isSystem: true, createdAt: Date.now() },
      { name: 'Purchase Account', groupId: directExp?.id || 5, openingBalance: 0, openingBalanceType: 'Debit', currentBalance: 0, isSystem: true, createdAt: Date.now() },
      { name: 'Output GST', groupId: duties?.id || 11, openingBalance: 0, openingBalanceType: 'Credit', currentBalance: 0, isSystem: true, createdAt: Date.now() },
      { name: 'Input GST', groupId: duties?.id || 11, openingBalance: 0, openingBalanceType: 'Debit', currentBalance: 0, isSystem: true, createdAt: Date.now() },
      { name: 'Diesel Expense', groupId: directExp?.id || 5, openingBalance: 0, openingBalanceType: 'Debit', currentBalance: 0, isSystem: true, createdAt: Date.now() },
      { name: 'Salary Expense', groupId: directExp?.id || 5, openingBalance: 0, openingBalanceType: 'Debit', currentBalance: 0, isSystem: true, createdAt: Date.now() }
    ]);
  }

  const bankCount = await db.bankAccounts.count();
  if (bankCount === 0) {
    await db.bankAccounts.bulkAdd([
      { bankName: 'Main Cash', accountNumber: 'CASH-001', openingBalance: 500000, openingBalanceType: 'Debit', balance: 500000, lastUpdated: Date.now() },
      { bankName: 'Standard Chartered', accountNumber: '987654321', openingBalance: 1250000, openingBalanceType: 'Debit', balance: 1250000, lastUpdated: Date.now() }
    ]);

    await db.parties.bulkAdd([
      { 
        name: 'Durga Construction', code: 'PRTY-001', isSupplier: true, isCustomer: true, isTransporter: false, isPartner: true,
        phone: '9876543210', address: 'Bhubaneswar, Odisha', openingBalance: 0, openingBalanceType: 'Debit', 
        currentBalance: 0, createdAt: Date.now() 
      },
      { 
        name: 'Maa Tarini Logistics', code: 'PRTY-002', isSupplier: false, isCustomer: false, isTransporter: true, isPartner: false,
        phone: '9988776655', address: 'Cuttack, Odisha', openingBalance: 0, openingBalanceType: 'Debit', 
        currentBalance: 0, createdAt: Date.now() 
      },
      { 
        name: 'Odisha Mining Corp', code: 'PRTY-003', isSupplier: true, isCustomer: false, isTransporter: false, isPartner: false,
        phone: '8877665544', address: 'Keonjhar, Odisha', openingBalance: -100000, openingBalanceType: 'Credit', 
        currentBalance: -100000, createdAt: Date.now() 
      }
    ]);

    await db.items.bulkAdd([
      { name: '20mm Crushed Metal', code: 'MTL-20', category: 'Material', unit: 'Ton', isPurchaseItem: true, isSaleItem: true, isServiceItem: false, purchaseRate: 450, saleRate: 750, isTransportApplicable: true, transportMode: 'Excluded', transportRate: 200, maintainStock: true, openingStockQty: 1000, openingStockValue: 450000, minStockLevel: 100, currentStock: 1000, isGSTApplicable: true, hsnSacCode: '2517', remarks: 'Standard metal', createdAt: Date.now() },
      { name: 'JCB / Excavator Hire', code: 'SVC-HRE', category: 'Service', unit: 'Hour', isPurchaseItem: true, isSaleItem: false, isServiceItem: true, purchaseRate: 1200, saleRate: 1800, isTransportApplicable: false, transportMode: 'Excluded', transportRate: 0, maintainStock: false, openingStockQty: 0, openingStockValue: 0, minStockLevel: 0, currentStock: 0, isGSTApplicable: true, hsnSacCode: '9973', remarks: 'Hourly machine cost', createdAt: Date.now() }
    ]);

    await db.shifts.bulkAdd([
      { name: 'Morning Shift', startTime: '06:00', endTime: '14:00', breakTime: 30, graceTime: 15 },
      { name: 'Day Shift', startTime: '09:00', endTime: '18:00', breakTime: 60, graceTime: 15 },
      { name: 'Night Shift', startTime: '22:00', endTime: '06:00', breakTime: 30, graceTime: 15 }
    ]);

    await db.employees.bulkAdd([
      { employeeId: 'EMP-001', name: 'Rajesh Kumar', type: 'Operator', department: 'Crusher Plant', designation: 'Main Operator', phone: '9876543210', baseSalary: 25000, salaryType: 'Monthly', status: 'Active', joiningDate: Date.now(), overtimeRate: 150 },
      { employeeId: 'EMP-002', name: 'Suresh Singh', type: 'Driver', department: 'Logistics', designation: 'Dumper Driver', phone: '9988776655', baseSalary: 18000, salaryType: 'Monthly', status: 'Active', joiningDate: Date.now(), overtimeRate: 100 },
      { employeeId: 'EMP-003', name: 'Amit Mohanty', type: 'Labour', department: 'Production', designation: 'Helper', phone: '8877665544', baseSalary: 12000, salaryType: 'Monthly', status: 'Active', joiningDate: Date.now(), overtimeRate: 80 }
    ]);
  }
}

