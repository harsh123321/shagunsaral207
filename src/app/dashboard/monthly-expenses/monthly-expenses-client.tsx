"use client";

import { useState, useTransition } from "react";
import { formatCurrency } from "@/lib/utils";
import { getMonthlyExpensesData, reverseExpense } from "@/actions/monthly-expenses";
import { recordExpense } from "@/actions/finance";
import {
  Receipt,
  PlusCircle,
  Search,
  Filter,
  Download,
  Printer,
  TrendingUp,
  TrendingDown,
  Clock,
  CheckCircle2,
  AlertTriangle,
  X,
  FileText,
  Calendar,
  Building2,
  ShieldAlert,
} from "lucide-react";

export default function MonthlyExpensesClient({
  initialData,
  initialMonth,
}: {
  initialData: any;
  initialMonth?: string;
}) {
  const [data, setData] = useState(initialData);
  const [selectedMonth, setSelectedMonth] = useState(data.targetMonth || initialMonth || "");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState("ALL");

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showReverseModal, setShowReverseModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState<any | null>(null);
  const [selectedExpenseForReversal, setSelectedExpenseForReversal] = useState<any | null>(null);
  const [reversalReason, setReversalReason] = useState("");

  // Transitions
  const [isPending, startTransition] = useTransition();

  const isCommittee = data?.isCommittee || false;

  const handleMonthChange = (newMonth: string) => {
    setSelectedMonth(newMonth);
    startTransition(async () => {
      const res = await getMonthlyExpensesData(newMonth);
      if (res.success) {
        setData(res);
      }
    });
  };

  const handleCreateExpenseSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await recordExpense(formData);
      if ("error" in res && res.error) {
        alert(res.error);
      } else {
        alert(res.message || "Expense voucher created successfully.");
        setShowAddModal(false);
        const refreshed = await getMonthlyExpensesData(selectedMonth);
        if (refreshed.success) setData(refreshed);
      }
    });
  };

  const handleReverseExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExpenseForReversal || !reversalReason.trim() || reversalReason.trim().length < 5) {
      alert("A mandatory written justification (min 5 characters) is required to reverse an expense.");
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("expenseId", selectedExpenseForReversal.id);
      formData.append("reversalReason", reversalReason.trim());

      const res = await reverseExpense(formData);
      if (res.error) {
        alert(res.error);
      } else {
        alert(res.message);
        setShowReverseModal(false);
        setSelectedExpenseForReversal(null);
        setReversalReason("");
        const refreshed = await getMonthlyExpensesData(selectedMonth);
        if (refreshed.success) setData(refreshed);
      }
    });
  };

  // CSV Export
  const downloadCSV = () => {
    if (!data?.expenses) return;
    const headers = ["Transaction ID", "Date", "Category", "Payee", "Amount (INR)", "Payment Method", "Status", "Description"];
    const rows = filteredExpenses.map((e: any) => [
      e.transactionId,
      new Date(e.date).toLocaleDateString("en-IN"),
      `"${e.category.name}"`,
      `"${e.vendorName || "-"}"`,
      (e.amount / 100).toFixed(2),
      e.paymentMethod || "-",
      e.status,
      `"${(e.description || "").replace(/"/g, '""')}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r: any) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `SS207_Monthly_Expenses_${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtering
  const filteredExpenses = (data?.expenses || []).filter((e: any) => {
    const matchesSearch =
      e.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (e.vendorName && e.vendorName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      e.transactionId.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = categoryFilter === "ALL" || e.category.id === categoryFilter;
    const matchesStatus = statusFilter === "ALL" || e.status === statusFilter;
    const matchesMethod = paymentMethodFilter === "ALL" || e.paymentMethod === paymentMethodFilter;

    return matchesSearch && matchesCategory && matchesStatus && matchesMethod;
  });

  const metrics = data?.metrics || {
    currentMonthApprovedPaise: 0,
    prevMonthApprovedPaise: 0,
    diffPaise: 0,
    diffPercentage: 0,
    pendingApprovalPaise: 0,
    totalEntriesCount: 0,
    approvedEntriesCount: 0,
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-200 dark:border-surface-700 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center shadow-xs">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-surface-900 dark:text-white leading-tight">
                Monthly Society Expenses
              </h1>
              <p className="text-xs text-surface-500 dark:text-surface-400">
                Transparent month-wise expenditure ledger, maker-checker approvals, and MoM tracking for Shagun Saral 207.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Month Selector */}
          <div className="flex items-center gap-2 bg-white dark:bg-[#111827] border border-surface-200 dark:border-surface-700 rounded-lg px-3 py-1.5 shadow-2xs">
            <Calendar className="w-4 h-4 text-surface-400" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => handleMonthChange(e.target.value)}
              className="text-xs font-semibold bg-transparent text-surface-900 dark:text-white focus:outline-none"
            />
          </div>

          <button onClick={downloadCSV} className="btn btn-outline py-1.5 px-3 text-xs flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button onClick={() => window.print()} className="btn btn-outline py-1.5 px-3 text-xs flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>

          {isCommittee && (
            <button
              onClick={() => setShowAddModal(true)}
              className="btn btn-primary py-1.5 px-3.5 text-xs flex items-center gap-1.5 shadow-xs"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Record Expense</span>
            </button>
          )}
        </div>
      </div>

      {/* DASHBOARD AT THE TOP (Section 4 requirements) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Current Month Approved */}
        <div className="card p-5 border-l-4 border-l-primary-600 bg-white dark:bg-[#111827]">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider">
              Approved ({selectedMonth})
            </span>
            <Receipt className="w-4 h-4 text-primary-600 dark:text-primary-400" />
          </div>
          <p className="text-2xl font-black text-surface-900 dark:text-white">
            {formatCurrency(metrics.currentMonthApprovedPaise)}
          </p>
          <p className="text-xs text-surface-400 mt-1">
            {metrics.approvedEntriesCount} approved vouchers posted
          </p>
        </div>

        {/* Metric 2: Previous Month Approved */}
        <div className="card p-5 border-l-4 border-l-surface-400 bg-white dark:bg-[#111827]">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider">
              Previous Month
            </span>
            <Calendar className="w-4 h-4 text-surface-400" />
          </div>
          <p className="text-2xl font-bold text-surface-700 dark:text-surface-300">
            {formatCurrency(metrics.prevMonthApprovedPaise)}
          </p>
          <p className="text-xs text-surface-400 mt-1">Benchmark baseline</p>
        </div>

        {/* Metric 3: MoM Difference (₹ & %) */}
        <div className={`card p-5 border-l-4 ${metrics.diffPaise <= 0 ? "border-l-accent-500" : "border-l-amber-500"} bg-white dark:bg-[#111827]`}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider">
              Month-over-Month Diff
            </span>
            {metrics.diffPaise <= 0 ? (
              <TrendingDown className="w-4 h-4 text-accent-600" />
            ) : (
              <TrendingUp className="w-4 h-4 text-amber-600" />
            )}
          </div>
          <p className={`text-2xl font-extrabold ${metrics.diffPaise <= 0 ? "text-accent-600 dark:text-accent-400" : "text-amber-600 dark:text-amber-400"}`}>
            {metrics.diffPaise > 0 ? `+${formatCurrency(metrics.diffPaise)}` : formatCurrency(metrics.diffPaise)}
          </p>
          <p className="text-xs text-surface-400 mt-1">
            {metrics.diffPercentage > 0 ? `+${metrics.diffPercentage}%` : `${metrics.diffPercentage}%`} vs previous month
          </p>
        </div>

        {/* Metric 4: Pending Approval */}
        <div className="card p-5 border-l-4 border-l-amber-500 bg-white dark:bg-[#111827]">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider">
              Pending Approvals
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatCurrency(metrics.pendingApprovalPaise)}
          </p>
          <p className="text-xs text-surface-400 mt-1">
            {metrics.pendingEntriesCount} vouchers awaiting review
          </p>
        </div>
      </div>

      {/* Category-Wise Expense Breakdown Chips */}
      {data?.categoryBreakdown && data.categoryBreakdown.length > 0 && (
        <div className="card p-4 bg-white dark:bg-[#111827]">
          <span className="text-xs font-bold text-surface-500 dark:text-surface-400 uppercase tracking-wider block mb-3">
            Category-Wise Breakdown ({selectedMonth})
          </span>
          <div className="flex flex-wrap gap-2">
            {data.categoryBreakdown.map((cat: any) => (
              <div
                key={cat.name}
                className="px-3 py-1.5 rounded-lg bg-surface-50 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 text-xs flex items-center gap-2"
              >
                <span className="font-semibold text-surface-800 dark:text-surface-200">{cat.name}:</span>
                <span className="font-black text-primary-700 dark:text-primary-400">{formatCurrency(cat.amountPaise)}</span>
                <span className="text-[10px] text-surface-400">({cat.count})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="card p-4 bg-white dark:bg-[#111827]">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-surface-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search payee, description, or txn ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input pl-9 w-full text-xs"
            />
          </div>

          <div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="input w-full text-xs"
            >
              <option value="ALL">All Categories</option>
              {(data?.categories || []).map((cat: any) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={paymentMethodFilter}
              onChange={(e) => setPaymentMethodFilter(e.target.value)}
              className="input w-full text-xs"
            >
              <option value="ALL">All Payment Methods</option>
              <option value="BANK_TRANSFER">Bank Transfer (NEFT/RTGS)</option>
              <option value="UPI">UPI / QR</option>
              <option value="CHEQUE">Bank Cheque</option>
              <option value="CASH">Cash in Hand</option>
            </select>
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input w-full text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="APPROVED">Approved / Paid</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Voided / Reversed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Expenses Table */}
      <div className="card overflow-hidden bg-white dark:bg-[#111827]">
        <div className="overflow-x-auto">
          <table className="data-table text-xs">
            <thead>
              <tr>
                <th>Date</th>
                <th>Txn #</th>
                <th>Category</th>
                <th>Vendor / Payee</th>
                <th>Description</th>
                <th>Mode</th>
                <th>Two-Person Approval</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredExpenses.length > 0 ? (
                filteredExpenses.map((exp: any) => (
                  <tr key={exp.id}>
                    <td className="whitespace-nowrap font-medium text-surface-600 dark:text-surface-300">
                      {new Date(exp.date).toLocaleDateString("en-IN")}
                    </td>
                    <td className="font-mono text-[11px] font-bold text-surface-700 dark:text-surface-300">
                      {exp.transactionId}
                    </td>
                    <td>
                      <span className="badge badge-neutral text-[10px]">{exp.category.name}</span>
                    </td>
                    <td className="font-semibold text-surface-900 dark:text-white">
                      {exp.vendorName || "-"}
                    </td>
                    <td className="max-w-xs truncate" title={exp.description}>
                      {exp.isEmergency && (
                        <span className="mr-1 text-[10px] font-bold text-red-600 bg-red-50 dark:bg-red-950/40 px-1 py-0.5 rounded">
                          EMERGENCY
                        </span>
                      )}
                      {exp.description}
                    </td>
                    <td className="whitespace-nowrap text-surface-500">
                      {exp.paymentMethod || "-"}
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="text-[11px] space-y-0.5">
                        <p className="text-surface-500">By: {exp.creator?.name || "System"}</p>
                        {exp.approver ? (
                          <p className="text-accent-600 dark:text-accent-400 font-semibold">
                            Appr: {exp.approver.name}
                          </p>
                        ) : (
                          <p className="text-amber-600 font-medium italic">Pending Review</p>
                        )}
                      </div>
                    </td>
                    <td className="font-black text-surface-900 dark:text-white text-sm whitespace-nowrap">
                      {formatCurrency(exp.amount)}
                    </td>
                    <td>
                      <span
                        className={`badge text-[10px] ${
                          exp.status === "APPROVED" || exp.status === "PAID"
                            ? "badge-success"
                            : exp.status === "PENDING_APPROVAL"
                            ? "badge-warning"
                            : "badge-danger"
                        }`}
                      >
                        {exp.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setShowDetailModal(exp)}
                          className="btn btn-ghost py-1 px-2 text-[11px]"
                          title="View Details"
                        >
                          View
                        </button>
                        {isCommittee && !exp.isReversed && (
                          <button
                            onClick={() => {
                              setSelectedExpenseForReversal(exp);
                              setReversalReason("");
                              setShowReverseModal(true);
                            }}
                            className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline px-2 py-1 rounded bg-red-50 dark:bg-red-950/40"
                            title="Reverse or Void Expense Voucher"
                          >
                            Void
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={10} className="text-center py-12 text-surface-400 italic">
                    No expense records found for {selectedMonth}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: ADD EXPENSE */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="card max-w-lg w-full p-6 animate-scaleIn bg-white dark:bg-[#111827] border border-surface-200 dark:border-surface-700 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-surface-100 dark:border-surface-800">
              <h3 className="font-bold text-surface-900 dark:text-white text-base">
                Record Society Expense Voucher
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExpenseSubmit} className="space-y-4 pt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Expense Category <span className="text-red-500">*</span>
                  </label>
                  <select name="categoryId" required className="input w-full text-xs">
                    {(data?.categories || []).map((cat: any) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Amount (₹ INR) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    name="amount"
                    required
                    placeholder="2500"
                    className="input w-full text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Expense Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="transactionDate"
                    required
                    defaultValue={new Date().toISOString().split("T")[0]}
                    className="input w-full text-xs"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Payment Method <span className="text-red-500">*</span>
                  </label>
                  <select name="paymentMethod" required className="input w-full text-xs">
                    <option value="BANK_TRANSFER">Bank Transfer (NEFT/RTGS)</option>
                    <option value="UPI">UPI / QR</option>
                    <option value="CHEQUE">Bank Cheque</option>
                    <option value="CASH">Cash in Hand</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                  Payee / Vendor Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="vendorName"
                  required
                  placeholder="e.g. Apex Security Agency / Torrent Power"
                  className="input w-full text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                  Description &amp; Purpose <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="description"
                  required
                  rows={2}
                  placeholder="Detailed description of goods/services provided"
                  className="input w-full text-xs"
                />
              </div>

              {/* Two-Person Maker Notice */}
              <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-lg text-xs text-blue-800 dark:text-blue-300">
                <p className="font-semibold">Two-Person Maker-Checker Rule:</p>
                <p className="text-[11px] mt-0.5">
                  This expense voucher will be posted in <strong>Pending Approval</strong> stage. Another authorized committee member must review and approve it before funds are deducted from society accounts.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100 dark:border-surface-800">
                <button type="button" onClick={() => setShowAddModal(false)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={isPending} className="btn btn-primary text-xs">
                  {isPending ? "Submitting..." : "Submit for Approval"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REVERSE EXPENSE */}
      {showReverseModal && selectedExpenseForReversal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn bg-white dark:bg-[#111827] border border-red-200 dark:border-red-900/60 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-surface-100 dark:border-surface-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                <h3 className="font-bold text-surface-900 dark:text-white text-base">
                  Reverse / Void Expense
                </h3>
              </div>
              <button onClick={() => setShowReverseModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReverseExpenseSubmit} className="space-y-4 pt-4">
              <div className="p-3 bg-red-50 dark:bg-red-950/40 rounded-lg text-xs text-red-800 dark:text-red-300 space-y-1">
                <p><strong>Voucher:</strong> {selectedExpenseForReversal.transactionId}</p>
                <p><strong>Payee:</strong> {selectedExpenseForReversal.vendorName}</p>
                <p><strong>Amount:</strong> {formatCurrency(selectedExpenseForReversal.amount)}</p>
                <p className="text-[11px] text-red-700/80 dark:text-red-400/80 mt-1">
                  Reversing this expense will cancel the voucher, restore funds, and permanently log an audit entry.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                  Mandatory Written Justification <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  placeholder="e.g. Duplicate voucher submitted by treasurer; cancelled bill."
                  required
                  rows={3}
                  className="input w-full text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100 dark:border-surface-800">
                <button type="button" onClick={() => setShowReverseModal(false)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending || !reversalReason.trim()}
                  className="btn btn-primary text-xs bg-red-600 hover:bg-red-700 text-white"
                >
                  {isPending ? "Voiding..." : "Confirm & Void Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DETAIL MODAL */}
      {showDetailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="card max-w-lg w-full p-6 animate-scaleIn bg-white dark:bg-[#111827] border border-surface-200 dark:border-surface-700 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-surface-100 dark:border-surface-800">
              <div>
                <h3 className="font-bold text-surface-900 dark:text-white text-base">
                  Expense Voucher Details
                </h3>
                <p className="text-xs font-mono text-surface-500">{showDetailModal.transactionId}</p>
              </div>
              <button onClick={() => setShowDetailModal(null)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b border-surface-100 dark:border-surface-800">
                <span className="text-surface-500">Date:</span>
                <span className="font-semibold">{new Date(showDetailModal.date).toLocaleDateString("en-IN")}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-surface-100 dark:border-surface-800">
                <span className="text-surface-500">Category:</span>
                <span className="font-semibold">{showDetailModal.category.name}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-surface-100 dark:border-surface-800">
                <span className="text-surface-500">Vendor / Payee:</span>
                <span className="font-bold text-surface-900 dark:text-white">{showDetailModal.vendorName || "-"}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-surface-100 dark:border-surface-800">
                <span className="text-surface-500">Amount:</span>
                <span className="text-base font-black text-primary-700 dark:text-primary-400">
                  {formatCurrency(showDetailModal.amount)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-surface-100 dark:border-surface-800">
                <span className="text-surface-500">Payment Mode:</span>
                <span className="font-medium">{showDetailModal.paymentMethod || "-"}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-surface-100 dark:border-surface-800">
                <span className="text-surface-500">Status:</span>
                <span className="badge badge-neutral text-xs">{showDetailModal.status}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-surface-100 dark:border-surface-800">
                <span className="text-surface-500">Submitted By:</span>
                <span>{showDetailModal.creator?.name || "System"}</span>
              </div>
              {showDetailModal.approver && (
                <div className="flex justify-between py-1 border-b border-surface-100 dark:border-surface-800">
                  <span className="text-surface-500">Approved By:</span>
                  <span className="text-accent-600 font-bold">{showDetailModal.approver.name}</span>
                </div>
              )}
              {showDetailModal.isReversed && (
                <div className="p-2.5 rounded bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-xs">
                  <p className="font-bold">Reversed / Voided Voucher:</p>
                  <p className="mt-0.5 italic">&ldquo;{showDetailModal.reversalReason}&rdquo;</p>
                </div>
              )}
              <div className="pt-2">
                <span className="text-surface-500 block mb-1">Description:</span>
                <p className="p-2.5 rounded bg-surface-50 dark:bg-surface-800 text-surface-800 dark:text-surface-200">
                  {showDetailModal.description}
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-surface-100 dark:border-surface-800">
              <button onClick={() => setShowDetailModal(null)} className="btn btn-outline text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
