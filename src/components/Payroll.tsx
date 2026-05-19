import React, { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { 
  Users, 
  Calendar, 
  Clock, 
  Wallet, 
  Plus, 
  Search, 
  Filter, 
  Download, 
  ChevronRight, 
  AlertCircle,
  CheckCircle2,
  XCircle,
  FileText,
  UserPlus,
  ArrowUpRight,
  ArrowDownLeft,
  TrendingUp,
  Briefcase,
  Timer,
  Plane,
  Coins,
  Receipt,
  MoreVertical,
  Printer,
  Share2,
  Copy
} from 'lucide-react';
import { 
  db, 
  type Employee, 
  type Attendance, 
  type Leave, 
  type Salary, 
  type Advance, 
  type Shift 
} from '../db';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Modal } from './Modal';
import { startOfMonth, endOfMonth, format, startOfDay, addDays, eachDayOfInterval, isSameDay } from 'date-fns';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area
} from 'recharts';

import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

type PayrollTab = 'dashboard' | 'employees' | 'leaves' | 'salaries' | 'advances' | 'shifts' | 'reports';

export const Payroll: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PayrollTab>('dashboard');
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSalaryPaymentModalOpen, setIsSalaryPaymentModalOpen] = useState(false);
  const [processingSalary, setProcessingSalary] = useState<Salary | null>(null);
  const [paymentBankId, setPaymentBankId] = useState<number | undefined>();

  // Status for Bank lookup
  const banks = useLiveQuery(() => db.bankAccounts.toArray());
  const employees = useLiveQuery(() => db.employees.toArray());
  const todayAttendance = useLiveQuery(() => {
    const today = startOfDay(new Date()).getTime();
    return db.attendance.where('date').equals(today).toArray();
  }, []);
  const pendingLeaves = useLiveQuery(() => db.leaves.where('status').equals('Pending').toArray());
  const unpaidSalaries = useLiveQuery(() => db.salaries.where('status').anyOf(['Draft', 'Approved']).toArray());
  const pendingAdvances = useLiveQuery(() => db.advances.where('status').equals('Pending').toArray());
  const salariesPaid = useLiveQuery(() => db.salaries.where('status').equals('Paid').toArray());

  const handleSalaryPayment = async (salary: Salary) => {
    setProcessingSalary(salary);
    const mainAcc = banks?.find(b => b.bankName.toLowerCase().includes('cash')) || banks?.[0];
    setPaymentBankId(mainAcc?.id);
    setIsSalaryPaymentModalOpen(true);
  };

  const confirmSalaryPayment = async () => {
    if (!processingSalary || !paymentBankId) return;
    try {
      await db.transaction('rw', [db.salaries, db.advances, db.transactions, db.bankAccounts, db.employees], async () => {
        const salary = processingSalary;
        const bankId = paymentBankId;
        if (salary.advanceDeduction > 0) {
          const advs = await db.advances.where('employeeId').equals(salary.employeeId).and(a => a.status === 'Pending').toArray();
          let rem = salary.advanceDeduction;
          for (const adv of advs) {
            if (rem <= 0) break;
            const avail = adv.amount - adv.recoveryAmount;
            const deduct = Math.min(avail, rem);
            const newRec = adv.recoveryAmount + deduct;
            await db.advances.update(adv.id!, { recoveryAmount: newRec, status: newRec >= adv.amount ? 'Recovered' : 'Pending' });
            rem -= deduct;
          }
        }
        const count = await db.transactions.count();
        const vNo = `SAL-${String(count + 1).padStart(5, '0')}`;
        await db.transactions.add({
          date: Date.now(),
          type: 'Payment',
          category: 'Salary Payment',
          amount: salary.netSalary,
          employeeId: salary.employeeId,
          paymentMethod: 'Bank',
          bankId: bankId,
          voucherNo: vNo,
          description: `Salary for ${salary.month}`,
          salaryMonth: salary.month
        });
        const bank = await db.bankAccounts.get(bankId);
        if (bank) {
          await db.bankAccounts.update(bank.id!, { balance: bank.balance - salary.netSalary, lastUpdated: Date.now() });
        }
        const emp = await db.employees.get(salary.employeeId);
        if (emp) {
          await db.employees.update(emp.id!, { currentBalance: (emp.currentBalance || 0) - salary.netSalary });
        }
        await db.salaries.update(salary.id!, { status: 'Paid', paymentDate: Date.now(), transactionId: vNo });
      });
      setIsSalaryPaymentModalOpen(false);
      setProcessingSalary(null);
      alert("Salary paid successfully!");
    } catch (err: any) { alert("Error: " + err.message); }
  };

  const stats = {
    totalEmployees: employees?.length || 0,
    presentToday: todayAttendance?.filter(a => a.status === 'Present').length || 0,
    absentToday: todayAttendance?.filter(a => a.status === 'Absent').length || 0,
    halfDayToday: todayAttendance?.filter(a => a.status === 'Half Day').length || 0,
    otToday: todayAttendance?.filter(a => (a.overtimeHours || 0) > 0).length || 0,
    totalPayable: unpaidSalaries?.reduce((acc, s) => acc + s.netSalary, 0) || 0,
    salaryPaid: salariesPaid?.reduce((acc, s) => acc + s.netSalary, 0) || 0,
    totalAdvances: pendingAdvances?.reduce((acc, a) => acc + (a.amount - a.recoveryAmount), 0) || 0
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Payroll & Attendance</h1>
          <p className="text-slate-500 text-sm font-medium mt-1">Manage employees, daily attendance, leaves and salary processing.</p>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700 transition-all shadow-sm active:scale-95"
          >
            <Plus size={18} />
            {activeTab === 'employees' ? 'Add Employee' : 'Generate Transaction'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto pb-1 gap-2 no-scrollbar">
        {[
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'employees', label: 'Employees', icon: Users },
          { id: 'leaves', label: 'Leave Mgmt', icon: Plane },
          { id: 'salaries', label: 'Salary Processing', icon: Wallet },
          { id: 'advances', label: 'Advances', icon: Coins },
          { id: 'shifts', label: 'Shifts', icon: Timer },
          { id: 'reports', label: 'Reports', icon: FileText },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as PayrollTab)}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm whitespace-nowrap transition-all",
              activeTab === tab.id 
                ? "bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200" 
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            )}
          >
            <tab.icon size={18} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Area */}
      <div className="min-h-[400px]">
        {activeTab === 'dashboard' && <PayrollDashboard stats={stats} employees={employees} salaries={unpaidSalaries} />}
        {activeTab === 'employees' && <EmployeeList employees={employees} />}
        {activeTab === 'leaves' && <LeaveManagement employees={employees} pendingLeaves={pendingLeaves} />}
        {activeTab === 'salaries' && (
          <SalaryProcessing 
            employees={employees} 
            handleSalaryPayment={handleSalaryPayment}
          />
        )}
        {activeTab === 'advances' && <AdvanceManagement employees={employees} advances={pendingAdvances} />}
        {activeTab === 'shifts' && <ShiftManagement />}
        {activeTab === 'reports' && <ReportsSection employees={employees} />}
      </div>

      {showAddModal && activeTab === 'employees' && (
        <AddEmployeeModal onClose={() => setShowAddModal(false)} />
      )}

      <Modal 
        isOpen={isSalaryPaymentModalOpen} 
        onClose={() => setIsSalaryPaymentModalOpen(false)}
        title="Confirm Salary Payment"
      >
        <div className="space-y-4">
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
            <p className="text-xs font-bold text-slate-500 uppercase">Employee</p>
            <p className="text-lg font-black text-slate-900">
              {employees?.find(e => e.id === processingSalary?.employeeId)?.name}
            </p>
            <div className="flex justify-between mt-2 pt-2 border-t border-slate-200">
              <span className="text-xs font-bold text-slate-500 uppercase">Amount Payable</span>
              <span className="text-lg font-black text-indigo-600">{formatCurrency(processingSalary?.netSalary || 0)}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Select Payment Account</label>
            <select 
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
              value={paymentBankId || ''}
              onChange={(e) => setPaymentBankId(Number(e.target.value))}
            >
              <option value="">Select Account...</option>
              {banks?.map(b => (
                <option key={b.id} value={b.id}>{b.bankName} (Bal: {formatCurrency(b.balance)})</option>
              ))}
            </select>
          </div>

          <button 
            onClick={confirmSalaryPayment}
            disabled={!paymentBankId}
            className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black shadow-lg shadow-emerald-100 hover:bg-emerald-700 transition-all active:scale-95 disabled:opacity-50"
          >
            Confirm & Pay Salary
          </button>
        </div>
      </Modal>
    </div>
  );
};

// Sub-Components
const LayoutDashboard = ({ size }: { size: number }) => <TrendingUp size={size} />;

const PayrollDashboard: React.FC<{ stats: any, employees?: Employee[], salaries?: Salary[] }> = ({ stats, salaries }) => {
  const chartData = [
    { name: 'Present', value: stats.presentToday, color: '#10b981' },
    { name: 'Absent', value: stats.absentToday, color: '#f43f5e' },
    { name: 'Half Day', value: stats.halfDayToday, color: '#f59e0b' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard title="Total Staff" value={stats.totalEmployees} icon={Users} color="indigo" />
        <StatCard title="Present Today" value={stats.presentToday} icon={CheckCircle2} color="emerald" />
        <StatCard title="Absent Today" value={stats.absentToday} icon={XCircle} color="rose" />
        <StatCard title="Half Day" value={stats.halfDayToday} icon={Clock} color="amber" />
        <StatCard title="OT Staff" value={stats.otToday} icon={Timer} color="blue" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-3 gap-4">
        <StatCard title="Salary Paid" value={formatCurrency(stats.salaryPaid)} icon={CheckCircle2} color="emerald" />
        <StatCard title="Unpaid Salaries" value={formatCurrency(stats.totalPayable)} icon={Wallet} color="rose" />
        <StatCard title="Pending Advance" value={formatCurrency(stats.totalAdvances)} icon={Coins} color="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <h3 className="text-lg font-black text-slate-900 mb-6">Today's Attendance Overview</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-6 mt-4">
            {chartData.map((item) => (
              <div key={item.name} className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-xs font-bold text-slate-600">{item.name}: {item.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <h3 className="text-lg font-black text-slate-900 mb-6">Recent Activity</h3>
          <div className="space-y-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="flex items-center gap-4 p-3 rounded-2xl hover:bg-slate-50 transition-colors">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                  {i}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Attendance marked for May 14</p>
                  <p className="text-xs text-slate-500 font-medium">Auto-calculated by system • 2 hours ago</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, icon: Icon, color }: any) => {
  const colors = {
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    rose: "bg-rose-50 text-rose-600",
    amber: "bg-amber-50 text-amber-600",
    blue: "bg-blue-50 text-blue-600"
  };
  return (
    <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
      <div className="flex items-start justify-between">
        <div className={cn("p-3 rounded-2xl", colors[color as keyof typeof colors])}>
          <Icon size={24} />
        </div>
      </div>
      <div className="mt-4">
        <p className="text-sm font-bold text-slate-500">{title}</p>
        <h4 className="text-2xl font-black text-slate-900 mt-1 tracking-tight">{value}</h4>
      </div>
    </div>
  );
};

const EmployeeList: React.FC<{ employees?: Employee[] }> = ({ employees }) => {
  return (
    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
        <h3 className="font-black text-slate-900">Active Employees</h3>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input type="text" placeholder="Search employees..." className="pl-9 pr-4 py-1.5 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 transition-all" />
          </div>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest uppercase">
            <tr>
              <th className="px-6 py-4">Employee ID</th>
              <th className="px-6 py-4">Name</th>
              <th className="px-6 py-4">Department</th>
              <th className="px-6 py-4">Designation</th>
              <th className="px-6 py-4">Type</th>
              <th className="px-6 py-4">Salary</th>
              <th className="px-6 py-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {employees?.map(emp => (
              <tr key={emp.id} className="hover:bg-slate-50 transition-colors group">
                <td className="px-6 py-4 font-mono text-xs text-indigo-600 font-bold">{emp.employeeId}</td>
                <td className="px-6 py-4 font-black text-slate-900 group-hover:text-indigo-600 transition-colors">{emp.name}</td>
                <td className="px-6 py-4 text-xs font-bold text-slate-600 uppercase">{emp.department}</td>
                <td className="px-6 py-4 text-xs font-bold text-slate-500">{emp.designation}</td>
                <td className="px-6 py-4">
                  <span className="px-2 py-1 rounded-lg bg-slate-100 text-[10px] font-black text-slate-600 uppercase">
                    {emp.type}
                  </span>
                </td>
                <td className="px-6 py-4 font-black text-slate-900">{formatCurrency(emp.baseSalary)}<span className="text-[10px] text-slate-400 ml-1">/{emp.salaryType}</span></td>
                <td className="px-6 py-4">
                  <span className={cn(
                    "px-2 py-0.5 rounded-full text-[10px] font-bold",
                    emp.status === 'Active' ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
                  )}>
                    {emp.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const LeaveManagement: React.FC<{ employees?: Employee[], pendingLeaves?: Leave[] }> = ({ employees, pendingLeaves }) => {
  const handleApprove = async (leaveId: number) => {
    try {
      const leave = await db.leaves.get(leaveId);
      if (!leave) return;

      const startInterval = startOfDay(new Date(leave.fromDate));
      const endInterval = startOfDay(new Date(leave.toDate));
      const dates: number[] = [];
      let current = startInterval;

      while (current <= endInterval) {
        dates.push(startOfDay(current).getTime());
        current = addDays(current, 1);
      }

      // Add attendance records
      for (const d of dates) {
        await db.attendance.add({
          employeeId: leave.employeeId,
          date: d,
          status: 'Leave',
          remarks: `Approved Leave: ${leave.type}`
        });
      }

      await db.leaves.update(leaveId, { status: 'Approved' });
      alert("Leave approved and attendance marked.");
    } catch (err) {
      console.error(err);
    }
  };

  const handleReject = async (leaveId: number) => {
    await db.leaves.update(leaveId, { status: 'Rejected' });
  };

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);
    const from = new Date(formData.get('from') as string).getTime();
    const to = new Date(formData.get('to') as string).getTime();
    
    if (!from || !to) return;

    await db.leaves.add({
      employeeId: Number(formData.get('employeeId')),
      fromDate: from,
      toDate: to,
      totalDays: Math.ceil((to - from) / (1000 * 60 * 60 * 24)) + 1,
      type: formData.get('type') as any,
      reason: formData.get('reason') as string,
      status: 'Pending'
    });
    form.reset();
    alert("Leave request submitted!");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-1 space-y-6">
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <h3 className="text-lg font-black text-slate-900 mb-4">Request Leave</h3>
          <form onSubmit={handleSubmitLeave} className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Employee</label>
              <select name="employeeId" required className="w-full bg-slate-50 border border-slate-100 p-3 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500">
                {employees?.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-500 uppercase ml-1">From</label>
                <input name="from" required type="date" className="w-full bg-slate-50 border border-slate-100 p-3 rounded-2xl text-sm font-bold outline-none" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-500 uppercase ml-1">To</label>
                <input name="to" required type="date" className="w-full bg-slate-50 border border-slate-100 p-3 rounded-2xl text-sm font-bold outline-none" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Leave Type</label>
              <select name="type" required className="w-full bg-slate-50 border border-slate-100 p-3 rounded-2xl text-sm font-bold outline-none">
                <option value="Casual">Casual Leave</option>
                <option value="Sick">Sick Leave</option>
                <option value="Paid">Paid Leave</option>
                <option value="Emergency">Emergency Leave</option>
                <option value="Unpaid">Unpaid Leave</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Reason</label>
              <textarea name="reason" required rows={3} className="w-full bg-slate-50 border border-slate-100 p-3 rounded-2xl text-sm font-bold outline-none" placeholder="Enter reason..."></textarea>
            </div>
            <button type="submit" className="w-full py-3 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg shadow-indigo-100 active:scale-95 transition-all">Submit Request</button>
          </form>
        </div>
      </div>

      <div className="lg:col-span-2">
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-50 bg-slate-50/50">
            <h3 className="font-black text-slate-900">Pending Approvals</h3>
          </div>
          <div className="divide-y divide-slate-50">
            {pendingLeaves?.length === 0 ? (
              <div className="p-12 text-center text-slate-400">
                <AlertCircle className="mx-auto mb-2 opacity-20" size={48} />
                <p className="font-bold">No pending leave requests</p>
              </div>
            ) : (
              pendingLeaves?.map(leave => (
                <div key={leave.id} className="p-6 flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-600">
                      <Plane size={24} />
                    </div>
                    <div>
                      <p className="font-black text-slate-900">{employees?.find(e => e.id === leave.employeeId)?.name}</p>
                      <p className="text-xs font-bold text-slate-500">{leave.type} • {leave.totalDays} Days</p>
                      <p className="text-xs text-slate-400 mt-1 font-medium">{formatDate(leave.fromDate)} to {formatDate(leave.toDate)}</p>
                      {leave.reason && <p className="text-xs text-slate-500 mt-2 bg-slate-50 p-2 rounded-lg italic">"{leave.reason}"</p>}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => handleApprove(leave.id!)}
                      className="p-2 bg-emerald-50 text-emerald-600 rounded-xl hover:bg-emerald-100 transition-colors shadow-sm"
                    >
                      <CheckCircle2 size={18} />
                    </button>
                    <button 
                      onClick={() => handleReject(leave.id!)}
                      className="p-2 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100 transition-colors shadow-sm"
                    >
                      <XCircle size={18} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const SalaryProcessing: React.FC<{ employees?: Employee[], handleSalaryPayment: (s: Salary) => void }> = ({ employees, handleSalaryPayment }) => {
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
  const salaries = useLiveQuery(() => db.salaries.where('month').equals(selectedMonth).toArray(), [selectedMonth]);
  const transactions = useLiveQuery(() => db.transactions.toArray());
  
  const markAsPaid = async (salaryId: number) => {
    const salary = await db.salaries.get(salaryId);
    if (salary) handleSalaryPayment(salary);
  };

  const generateSlipPDF = (salary: Salary) => {
    const emp = employees?.find(e => e.id === salary.employeeId);
    if (!emp) return;

    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(22);
    doc.text('CRUSHLEDGER ERP', 105, 20, { align: 'center' });
    doc.setFontSize(10);
    doc.text('Stone Crusher & Industrial Management Software', 105, 26, { align: 'center' });
    
    doc.line(20, 35, 190, 35);
    
    doc.setFontSize(14);
    doc.text('SALARY SLIP - ' + format(new Date(salary.month), 'MMMM yyyy').toUpperCase(), 105, 45, { align: 'center' });
    
    // Employee Info
    doc.setFontSize(10);
    doc.text(`Employee Name: ${emp.name}`, 20, 60);
    doc.text(`Employee ID: ${emp.employeeId}`, 20, 66);
    doc.text(`Designation: ${emp.designation}`, 20, 72);
    doc.text(`Department: ${emp.department}`, 20, 78);
    
    doc.text(`Payment Status: ${salary.status}`, 140, 60);
    doc.text(`Salary Type: ${emp.salaryType}`, 140, 66);
    
    // Attendance Table
    (doc as any).autoTable({
      startY: 90,
      head: [['Present', 'Absent', 'Half Day', 'OT Hours']],
      body: [[salary.presentDays, salary.absentDays, salary.halfDays, salary.overtimeHours]],
      theme: 'grid',
      headStyles: { fillColor: [79, 70, 229] }
    });

    // Earnings & Deductions
    (doc as any).autoTable({
      startY: (doc as any).lastAutoTable.finalY + 10,
      head: [['Description', 'Earnings', 'Deductions']],
      body: [
        ['Basic Salary', formatCurrency(salary.basicSalary), '-'],
        ['Overtime Pay', formatCurrency(salary.overtimeAmount), '-'],
        ['Bonus/Incentive', formatCurrency(salary.bonus + salary.incentives), '-'],
        ['Advance Deduction', '-', formatCurrency(salary.advanceDeduction)],
        ['PF Deduction', '-', formatCurrency(salary.pfDeduction)],
        ['ESI Deduction', '-', formatCurrency(salary.esiDeduction)],
        ['Other Deductions', '-', formatCurrency(salary.otherDeductions)],
      ],
      theme: 'striped'
    });

    const finalY = (doc as any).lastAutoTable.finalY + 10;
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text(`NET PAYABLE: ${formatCurrency(salary.netSalary)}`, 190, finalY, { align: 'right' });
    
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text('This is a computer generated salary slip and does not require a physical signature.', 105, 280, { align: 'center' });

    doc.save(`SalarySlip_${emp.employeeId}_${salary.month}.pdf`);
  };

  const shareViaWhatsApp = (salary: Salary) => {
    const emp = employees?.find(e => e.id === salary.employeeId);
    if (!emp) return;
    const text = `*Salary Slip - ${format(new Date(salary.month), 'MMMM yyyy')}*\nEmployee: ${emp.name} (${emp.employeeId})\nPresent: ${salary.presentDays} | Absent: ${salary.absentDays}\nNet Salary: *${formatCurrency(salary.netSalary)}*\nStatus: ${salary.status}\n\nGenerated via CrushLedger ERP`;
    window.open(`https://wa.me/${emp.phone}?text=${encodeURIComponent(text)}`, '_blank');
  };

  const generateSalary = async () => {
    if (!employees) return;
    const confirm = window.confirm(`Generate draft salary for ${employees.length} employees for ${selectedMonth}?`);
    if (!confirm) return;

    const [year, month] = selectedMonth.split('-').map(Number);
    const start = startOfMonth(new Date(year, month - 1));
    const end = endOfMonth(new Date(year, month - 1));
    const totalDays = eachDayOfInterval({ start, end }).length;

    for (const emp of employees) {
      const attendance = await db.attendance
        .where('employeeId').equals(emp.id!)
        .and(a => a.date >= start.getTime() && a.date <= end.getTime())
        .toArray();

      const present = attendance.filter(a => a.status === 'Present').length;
      const absent = attendance.filter(a => a.status === 'Absent').length;
      const half = attendance.filter(a => a.status === 'Half Day').length;
      const otHours = attendance.reduce((acc, a) => acc + (a.overtimeHours || 0), 0);

      // Advances recovery
      const activeAdvances = await db.advances.where('employeeId').equals(emp.id!).and(a => a.status === 'Pending').toArray();
      const advanceRecovery = activeAdvances.reduce((acc, a) => acc + (a.amount - a.recoveryAmount), 0);
      const recoveryToDeduct = Math.min(advanceRecovery, emp.baseSalary * 0.2); // Deduct max 20% by default

      // Trip logic for drivers
      let tripBonus = 0;
      if (emp.type === 'Driver' || emp.type === 'Labour') {
        const salaryMonthStr = selectedMonth; // e.g. "2024-03"
        const driverTrips = transactions?.filter(t => t.vehicleOwnerId === emp.id && t.salaryMonth === salaryMonthStr);
        tripBonus = driverTrips?.reduce((acc, t) => acc + (t.driverCommissionAmount || 0), 0) || 0;
      }

      // Formula: (Basic Salary / Total Days * (Present + Half * 0.5)) + OT Amount + Bonus - Deductions
      const basePayable = (emp.baseSalary / totalDays) * (present + (half * 0.5));
      const overtimeAmount = otHours * (emp.overtimeRate || 0);
      const incentives = (emp.type === 'Driver' || emp.type === 'Labour') ? tripBonus : 0;
      
      const netSalary = Math.round(basePayable + overtimeAmount + incentives - recoveryToDeduct);

      // Check if already exists then update or add
      const existing = await db.salaries.where({ employeeId: emp.id!, month: selectedMonth }).first();
      const salaryObj: Salary = {
        employeeId: emp.id!,
        month: selectedMonth,
        year,
        basicSalary: emp.baseSalary,
        presentDays: present,
        absentDays: absent,
        halfDays: half,
        overtimeHours: otHours,
        overtimeAmount: Math.round(overtimeAmount),
        bonus: 0,
        incentives: Math.round(incentives),
        allowances: 0,
        advanceDeduction: Math.round(recoveryToDeduct),
        otherDeductions: 0,
        pfDeduction: 0,
        esiDeduction: 0,
        netSalary: Math.round(netSalary),
        status: 'Draft',
        remarks: 'System Generated'
      };

      if (existing) {
        await db.salaries.update(existing.id!, salaryObj);
      } else {
        await db.salaries.add(salaryObj);
      }
    }
    alert("Salary drafts generated successfully!");
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-3xl border border-slate-100 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-col">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1">Salary Month</label>
            <input 
              type="month" 
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2 font-black text-sm outline-none" 
            />
          </div>
          <div className="bg-indigo-50 px-4 py-2 rounded-2xl border border-indigo-100">
             <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Selected Period</p>
             <p className="text-sm font-black text-indigo-600">{format(new Date(selectedMonth), 'MMMM yyyy')}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={generateSalary}
            className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-2xl font-black text-sm shadow-xl active:scale-95 transition-all"
          >
            <Plus size={18} />
            Generate Pay Slips
          </button>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest">
            <tr>
              <th className="px-6 py-4">Employee</th>
              <th className="px-6 py-4">Days (P/A/H)</th>
              <th className="px-6 py-4">Earnings</th>
              <th className="px-6 py-4">Deductions</th>
              <th className="px-6 py-4 text-right">Net Salary</th>
              <th className="px-6 py-4 text-center">Status</th>
              <th className="px-6 py-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 text-xs">
            {salaries?.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-slate-400 font-bold italic">
                  No salary slips generated for this month. Click "Generate" to start.
                </td>
              </tr>
            ) : salaries?.map(salary => (
              <tr key={salary.id} className="hover:bg-slate-50 transition-colors group">
                <td className="px-6 py-4">
                  <p className="font-black text-slate-900 text-sm">{employees?.find(e => e.id === salary.employeeId)?.name}</p>
                  <p className="text-[10px] font-black text-slate-400 uppercase">
                    {employees?.find(e => e.id === salary.employeeId)?.employeeId} • {employees?.find(e => e.id === salary.employeeId)?.type}
                  </p>
                </td>
                <td className="px-6 py-4">
                  <div className="flex gap-2 text-[10px] font-black">
                    <span className="text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">P: {salary.presentDays}</span>
                    <span className="text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">A: {salary.absentDays}</span>
                    <span className="text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">H: {salary.halfDays}</span>
                  </div>
                  <div className="text-[9px] text-slate-400 mt-1 font-bold">OT: {salary.overtimeHours} HRS</div>
                </td>
                <td className="px-6 py-4">
                  <p className="font-black text-slate-900">{formatCurrency(salary.basicSalary + salary.overtimeAmount + salary.incentives + salary.bonus)}</p>
                  <p className="text-[9px] text-slate-400 font-bold">Inc: {formatCurrency(salary.incentives)}</p>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-[8px] font-black text-slate-400 uppercase">Bonus:</span>
                    <input 
                      type="number" 
                      value={salary.bonus} 
                      onChange={(e) => db.salaries.update(salary.id!, { bonus: Number(e.target.value), netSalary: Math.round(salary.basicSalary + salary.overtimeAmount + salary.incentives + Number(e.target.value) - (salary.advanceDeduction + salary.otherDeductions)) })}
                      className="w-12 bg-slate-50 border border-slate-200 rounded px-1 py-0.5 text-[10px] font-black outline-none"
                    />
                  </div>
                </td>
                <td className="px-6 py-4">
                  <p className="font-black text-rose-600">-{formatCurrency(salary.advanceDeduction + salary.pfDeduction + salary.esiDeduction + salary.otherDeductions)}</p>
                  <p className="text-[9px] text-slate-400 font-bold">Adv: {formatCurrency(salary.advanceDeduction)}</p>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-[8px] font-black text-slate-400 uppercase">Other:</span>
                    <input 
                      type="number" 
                      value={salary.otherDeductions} 
                      onChange={(e) => db.salaries.update(salary.id!, { otherDeductions: Number(e.target.value), netSalary: Math.round(salary.basicSalary + salary.overtimeAmount + salary.incentives + salary.bonus - (salary.advanceDeduction + Number(e.target.value))) })}
                      className="w-12 bg-slate-50 border border-slate-200 rounded px-1 py-0.5 text-[10px] font-black outline-none"
                    />
                  </div>
                </td>
                <td className="px-6 py-4 text-right">
                  <span className="text-base font-black text-indigo-600">{formatCurrency(salary.netSalary)}</span>
                </td>
                <td className="px-6 py-4 text-center">
                  <span className={cn(
                    "px-2 py-0.5 rounded-full text-[10px] font-black uppercase",
                    salary.status === 'Paid' ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                  )}>
                    {salary.status}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={() => generateSlipPDF(salary)}
                      title="Download PDF"
                      className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                    >
                      <Download size={16} />
                    </button>
                    <button 
                      onClick={() => shareViaWhatsApp(salary)}
                      title="Share via WhatsApp"
                      className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                    >
                      <Share2 size={16} />
                    </button>
                    {salary.status !== 'Paid' && (
                      <button 
                         onClick={() => markAsPaid(salary.id!)}
                         title="Mark as Paid"
                         className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                      >
                         <CheckCircle2 size={16} />
                      </button>
                    )}
                    <button className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-all"><Printer size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const AdvanceManagement: React.FC<{ employees?: Employee[], advances?: Advance[] }> = ({ employees, advances }) => {
  const handleDisburse = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);
    
    await db.advances.add({
      employeeId: Number(formData.get('employeeId')),
      amount: Number(formData.get('amount')),
      date: Date.now(),
      description: formData.get('description') as string,
      recoveryAmount: 0,
      status: 'Pending'
    });
    
    form.reset();
    alert("Advance disbursed successfully!");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-1 space-y-6">
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <h3 className="text-lg font-black text-slate-900 mb-4">Give Advance</h3>
          <form onSubmit={handleDisburse} className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Employee</label>
              <select name="employeeId" required className="w-full bg-slate-50 border border-slate-100 p-3 rounded-2xl text-sm font-bold outline-none">
                 {employees?.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Amount</label>
              <div className="relative">
                <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input name="amount" required type="number" className="w-full bg-slate-50 border border-slate-100 pl-10 pr-4 py-3 rounded-2xl text-sm font-black outline-none" placeholder="0.00" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Description</label>
              <input name="description" type="text" className="w-full bg-slate-50 border border-slate-100 p-3 rounded-2xl text-sm font-bold outline-none" placeholder="Purpose of advance..." />
            </div>
            <button type="submit" className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-lg shadow-indigo-100 active:scale-95 transition-all">Disburse Advance</button>
          </form>
        </div>
      </div>

      <div className="lg:col-span-2">
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-50 bg-slate-50/50 flex items-center justify-between">
            <h3 className="font-black text-slate-900 tracking-tight">Active Advances</h3>
            <span className="text-[10px] font-black text-slate-400 uppercase">Total: {advances?.length || 0}</span>
          </div>
          <div className="divide-y divide-slate-50">
            {advances?.map(adv => (
              <div key={adv.id} className="p-6 flex items-center justify-between hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 font-black">
                     ₹
                  </div>
                  <div>
                    <p className="font-black text-slate-900">{employees?.find(e => e.id === adv.employeeId)?.name}</p>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">{adv.description || 'Advance Payment'}</p>
                    <p className="text-[10px] font-medium text-slate-400 mt-1">{formatDate(adv.date)}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-lg font-black text-rose-600">{formatCurrency(adv.amount)}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Recovered: {formatCurrency(adv.recoveryAmount)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const ShiftManagement: React.FC = () => {
  const shifts = useLiveQuery(() => db.shifts.toArray());
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {shifts?.map(shift => (
        <div key={shift.id} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
              <Clock size={20} />
            </div>
            <button className="text-slate-300 hover:text-slate-600"><MoreVertical size={18} /></button>
          </div>
          <h4 className="font-black text-slate-900 uppercase text-xs tracking-widest">{shift.name}</h4>
          <div className="mt-4 space-y-2">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-slate-400">Timing</span>
              <span className="text-slate-900 font-black">{shift.startTime} - {shift.endTime}</span>
            </div>
            <div className="flex justify-between text-xs font-bold">
              <span className="text-slate-400">Break</span>
              <span className="text-slate-900 font-black">{shift.breakTime} Min</span>
            </div>
          </div>
        </div>
      ))}
      <button className="bg-slate-50 border-2 border-dashed border-slate-200 p-6 rounded-3xl flex flex-col items-center justify-center text-slate-400 hover:border-indigo-300 hover:text-indigo-400 transition-all group">
        <Plus size={32} className="mb-2 group-hover:scale-110 transition-transform" />
        <span className="text-xs font-bold uppercase tracking-widest">New Shift</span>
      </button>
    </div>
  );
};

const ReportsSection: React.FC<{ employees?: Employee[] }> = ({ employees }) => {
  const [reportType, setReportType] = useState('Salary');
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
  
  const salaries = useLiveQuery(() => db.salaries.where('month').equals(selectedMonth).toArray(), [selectedMonth]);
  const advances = useLiveQuery(() => db.advances.toArray());
  const attendance = useLiveQuery(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    return db.attendance.where('date').between(startOfMonth(new Date(year, month - 1)).getTime(), endOfMonth(new Date(year, month - 1)).getTime(), true, true).toArray();
  }, [selectedMonth]);

  const exportToExcel = () => {
    alert("Exporting to Excel...");
    // In a real app, we'd use a library like xlsx
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-3xl border border-slate-100 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <select 
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2 font-black text-xs outline-none"
          >
            <option>Salary Report</option>
            <option>Attendance Summary</option>
            <option>Pending Advances</option>
            <option>Overtime Report</option>
          </select>
          <input 
            type="month" 
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2 font-black text-xs outline-none" 
          />
        </div>
        <button 
          onClick={exportToExcel}
          className="flex items-center gap-2 px-6 py-2 bg-slate-900 text-white rounded-2xl font-black text-xs shadow-lg active:scale-95 transition-all"
        >
          <Download size={16} />
          Export Report
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        {reportType === 'Salary Report' && (
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest">
              <tr>
                <th className="px-6 py-4">Employee</th>
                <th className="px-6 py-4">Basic</th>
                <th className="px-6 py-4">OT</th>
                <th className="px-6 py-4">Deductions</th>
                <th className="px-6 py-4">Net Payable</th>
                <th className="px-6 py-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-xs">
              {salaries?.map(s => (
                <tr key={s.id}>
                  <td className="px-6 py-4 font-black">{employees?.find(e => e.id === s.employeeId)?.name}</td>
                  <td className="px-6 py-4 font-bold">{formatCurrency(s.basicSalary)}</td>
                  <td className="px-6 py-4 font-bold">{formatCurrency(s.overtimeAmount)}</td>
                  <td className="px-6 py-4 font-bold text-rose-500">-{formatCurrency(s.advanceDeduction + s.otherDeductions)}</td>
                  <td className="px-6 py-4 font-black text-indigo-600">{formatCurrency(s.netSalary)}</td>
                  <td className="px-6 py-4">
                    <span className={cn("px-2 py-0.5 rounded-lg text-[10px] font-black uppercase", s.status === 'Paid' ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600")}>
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {reportType === 'Attendance Summary' && (
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest">
              <tr>
                <th className="px-6 py-4">Employee</th>
                <th className="px-6 py-4 text-center">Present</th>
                <th className="px-6 py-4 text-center">Absent</th>
                <th className="px-6 py-4 text-center">Half Day</th>
                <th className="px-6 py-4 text-center">Leave</th>
                <th className="px-6 py-4 text-center">OT Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-xs font-black">
              {employees?.map(emp => {
                const empAtt = attendance?.filter(a => a.employeeId === emp.id);
                return (
                  <tr key={emp.id}>
                    <td className="px-6 py-4">{emp.name}</td>
                    <td className="px-6 py-4 text-center text-emerald-600">{empAtt?.filter(a => a.status === 'Present').length}</td>
                    <td className="px-6 py-4 text-center text-rose-600">{empAtt?.filter(a => a.status === 'Absent').length}</td>
                    <td className="px-6 py-4 text-center text-amber-600">{empAtt?.filter(a => a.status === 'Half Day').length}</td>
                    <td className="px-6 py-4 text-center text-indigo-600">{empAtt?.filter(a => a.status === 'Leave').length}</td>
                    <td className="px-6 py-4 text-center">{empAtt?.reduce((acc, a) => acc + (a.overtimeHours || 0), 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {reportType === 'Pending Advances' && (
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest">
              <tr>
                <th className="px-6 py-4">Employee</th>
                <th className="px-6 py-4">Advance Date</th>
                <th className="px-6 py-4">Original Amount</th>
                <th className="px-6 py-4">Recovered</th>
                <th className="px-6 py-4">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-xs font-black">
              {advances?.filter(a => a.status === 'Pending').map(adv => (
                <tr key={adv.id}>
                  <td className="px-6 py-4">{employees?.find(e => e.id === adv.employeeId)?.name}</td>
                  <td className="px-6 py-4 text-slate-500">{formatDate(adv.date)}</td>
                  <td className="px-6 py-4 font-bold">{formatCurrency(adv.amount)}</td>
                  <td className="px-6 py-4 text-emerald-600">{formatCurrency(adv.recoveryAmount)}</td>
                  <td className="px-6 py-4 text-rose-600">{formatCurrency(adv.amount - adv.recoveryAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {reportType === 'Overtime Report' && (
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest">
              <tr>
                <th className="px-6 py-4">Employee</th>
                <th className="px-6 py-4">Total OT Hours</th>
                <th className="px-6 py-4">OT Rate/Hr</th>
                <th className="px-6 py-4">OT Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-xs font-black">
              {employees?.map(emp => {
                const totalOT = attendance?.filter(a => a.employeeId === emp.id).reduce((acc, a) => acc + (a.overtimeHours || 0), 0) || 0;
                if (totalOT === 0) return null;
                return (
                  <tr key={emp.id}>
                    <td className="px-6 py-4">{emp.name}</td>
                    <td className="px-6 py-4">{totalOT} HRS</td>
                    <td className="px-6 py-4 font-bold text-slate-500">{formatCurrency(emp.overtimeRate || 0)}</td>
                    <td className="px-6 py-4 text-indigo-600">{formatCurrency(totalOT * (emp.overtimeRate || 0))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

const AddEmployeeModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [formData, setFormData] = useState<Partial<Employee>>({
    status: 'Active',
    joiningDate: Date.now(),
    type: 'Labour',
    salaryType: 'Monthly',
    department: 'Production',
    baseSalary: 0
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!formData.name || !formData.employeeId) return;
      await db.employees.add(formData as Employee);
      onClose();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-2xl rounded-[32px] shadow-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[90vh]">
        <div className="px-8 py-6 border-b border-slate-50 flex items-center justify-between bg-slate-50/50 flex-shrink-0">
          <div>
            <h3 className="text-xl font-black text-slate-900 tracking-tight">Onboard New Employee</h3>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">HR Management System</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400 transition-colors">
            <XCircle size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-8 overflow-y-auto space-y-6">
          <div className="grid grid-cols-2 gap-6">
             <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Full Name</label>
               <input 
                 required
                 type="text" 
                 value={formData.name || ''}
                 onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                 className="w-full bg-slate-50 border border-slate-100 p-3 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500" 
                 placeholder="John Doe"
               />
             </div>
             <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Employee ID</label>
               <input 
                 required
                 type="text" 
                 value={formData.employeeId || ''}
                 onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                 className="w-full bg-slate-50 border border-slate-100 p-3 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500" 
                 placeholder="EMP-001"
               />
             </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
             <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Category</label>
               <select 
                 className="w-full bg-slate-50 border border-slate-100 p-3 rounded-2xl text-sm font-bold outline-none"
                 value={formData.type}
                 onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
               >
                 <option value="Labour">Labour</option>
                 <option value="Driver">Driver</option>
                 <option value="Operator">Operator</option>
                 <option value="Staff">Regular Staff</option>
               </select>
             </div>
             <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Designation</label>
               <input 
                 type="text" 
                 value={formData.designation || ''}
                 onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                 className="w-full bg-slate-50 border border-slate-100 p-3 rounded-2xl text-sm font-bold outline-none" 
                 placeholder="e.g. Crusher Operator"
               />
             </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
             <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Base Salary</label>
               <input 
                 type="number" 
                 value={formData.baseSalary || ''}
                 onChange={(e) => setFormData({ ...formData, baseSalary: Number(e.target.value) })}
                 className="w-full bg-slate-50 border border-slate-100 p-3 rounded-2xl text-sm font-black outline-none" 
                 placeholder="0.00"
               />
             </div>
             <div className="space-y-1">
               <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Salary Cycle</label>
               <select 
                 className="w-full bg-slate-50 border border-slate-100 p-3 rounded-2xl text-sm font-bold outline-none"
                 value={formData.salaryType}
                 onChange={(e) => setFormData({ ...formData, salaryType: e.target.value as any })}
               >
                 <option value="Monthly">Monthly Salary</option>
                 <option value="Daily">Daily Wage</option>
                 <option value="Hourly">Hourly</option>
                 <option value="Trip-based">Trip Based</option>
               </select>
             </div>
          </div>

          <button type="submit" className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black text-lg shadow-xl shadow-indigo-100 hover:bg-slate-900 transition-all active:scale-95">
            Onboard Employee
          </button>
        </form>
      </div>
    </div>
  );
};

const IndianRupee = ({ size, className }: { size: number, className?: string }) => <span className={className}>₹</span>;
