"use client";

import { useState } from "react";
import { formatCurrency, paiseToRupees } from "@/lib/utils";
import { recordExpense, approveExpense, recordOtherIncome } from "@/actions/finance";
import {
  TrendingUp,
  TrendingDown,
  CreditCard,
  PlusCircle,
  FileText,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Printer,
  X,
  IndianRupee,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Check,
} from "lucide-react";

interface FinanceClientProps {
  funds: any[];
  expenses: any[];
  incomes: any[];
  expenseCategories: any[];
  incomeCategories: any[];
  userRole: string;
}

export default function FinanceClient({
  funds,
  expenses,
  incomes,
  expenseCategories,
  incomeCategories,
  userRole,
}: FinanceClientProps) {
  const [activeTab, setActiveTab] = useState<"overview" | "expenses" | "incomes" | "funds">("overview");
  const [selectedFund, setSelectedFund] = useState<string>("ALL");
  const [selectedExpenseCategory, setSelectedExpenseCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Modals
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [showVoucherModal, setShowVoucherModal] = useState<any | null>(null);

  // Form states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const isAdmin = userRole === "SUPER_ADMIN" || userRole === "COMMITTEE_MEMBER";
  const isSuperAdmin = userRole === "SUPER_ADMIN";

  // Calculations
  const totalIncomePaise = incomes.reduce((acc, i) => acc + i.amount, 0);
  const totalExpensePaise = expenses
    .filter((e) => e.status === "APPROVED" || e.status === "PAID")
    .reduce((acc, e) => acc + e.amount, 0);
  const netSurplusPaise = totalIncomePaise - totalExpensePaise;

  const totalFundBalancePaise = funds.reduce((acc, f) => acc + f.balance, 0);

  // Pending approval expenses
  const pendingExpenses = expenses.filter((e) => e.status === "PENDING_APPROVAL");

  // Filtered expenses
  const filteredExpenses = expenses.filter((e) => {
    const matchesFund = selectedFund === "ALL" || e.fundId === selectedFund;
    const matchesCategory = selectedExpenseCategory === "ALL" || e.categoryId === selectedExpenseCategory;
    const matchesSearch =
      e.transactionId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (e.vendorName && e.vendorName.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesFund && matchesCategory && matchesSearch;
  });

  // Filtered income
  const filteredIncomes = incomes.filter((i) => {
    const matchesFund = selectedFund === "ALL" || i.fundId === selectedFund;
    const matchesSearch =
      i.transactionId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      i.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFund && matchesSearch;
  });

  // Handle Record Expense
  async function handleExpenseSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormMessage(null);
    const formData = new FormData(e.currentTarget);
    const res = await recordExpense(formData);
    setIsSubmitting(false);

    if (res.error) {
      setFormMessage({ type: "error", text: res.error });
    } else {
      setFormMessage({ type: "success", text: res.message || "Expense recorded!" });
      setTimeout(() => {
        setShowExpenseModal(false);
        setFormMessage(null);
      }, 1500);
    }
  }

  // Handle Record Income
  async function handleIncomeSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormMessage(null);
    const formData = new FormData(e.currentTarget);
    const res = await recordOtherIncome(formData);
    setIsSubmitting(false);

    if (res.error) {
      setFormMessage({ type: "error", text: res.error });
    } else {
      setFormMessage({ type: "success", text: res.message || "Income recorded!" });
      setTimeout(() => {
        setShowIncomeModal(false);
        setFormMessage(null);
      }, 1500);
    }
  }

  // Handle Approve
  async function handleApprove(expenseId: string) {
    const res = await approveExpense(expenseId);
    if (res.error) {
      alert(res.error);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">Income &amp; Expenditure</h1>
          <p className="text-sm text-surface-500 mt-1">
            Fund-based financial accounting, dual-approval expense vouchers, and complete audit trail.
          </p>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowExpenseModal(true)}
              className="btn btn-primary"
            >
              <TrendingDown className="w-4 h-4 mr-2" /> Record Expense
            </button>
            <button
              onClick={() => setShowIncomeModal(true)}
              className="btn btn-outline"
            >
              <TrendingUp className="w-4 h-4 mr-2" /> Record Other Income
            </button>
          </div>
        )}
      </div>

      {/* Funds Balances Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5 border-l-4 border-l-primary-500">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-surface-500 uppercase tracking-wider">Total Reserves</span>
            <Layers className="w-4 h-4 text-primary-600" />
          </div>
          <p className="text-2xl font-extrabold text-surface-900">{formatCurrency(totalFundBalancePaise)}</p>
          <p className="text-xs text-surface-400 mt-1">Across all society bank accounts</p>
        </div>

        {funds.map((f) => (
          <div key={f.id} className="card p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-surface-500 uppercase tracking-wider truncate">{f.name}</span>
              <IndianRupee className="w-3.5 h-3.5 text-surface-400" />
            </div>
            <p className="text-2xl font-bold text-surface-900">{formatCurrency(f.balance)}</p>
            <span className="text-xs text-surface-400 mt-1 block">
              {f.isRestricted ? "Restricted Fund" : "Operating Fund"}
            </span>
          </div>
        ))}
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-accent-50 flex items-center justify-center text-accent-600">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-medium text-surface-500 uppercase">Total Realized Inflow</span>
            <p className="text-2xl font-bold text-accent-700">{formatCurrency(totalIncomePaise)}</p>
          </div>
        </div>

        <div className="card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-red-50 flex items-center justify-center text-red-600">
            <TrendingDown className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-medium text-surface-500 uppercase">Approved Outflow</span>
            <p className="text-2xl font-bold text-red-600">{formatCurrency(totalExpensePaise)}</p>
          </div>
        </div>

        <div className="card p-5 flex items-center gap-4">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center ${
              netSurplusPaise >= 0 ? "bg-primary-50 text-primary-600" : "bg-red-50 text-red-600"
            }`}
          >
            <ArrowUpRight className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-medium text-surface-500 uppercase">Net Society Surplus</span>
            <p className={`text-2xl font-bold ${netSurplusPaise >= 0 ? "text-primary-700" : "text-red-600"}`}>
              {formatCurrency(netSurplusPaise)}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-surface-200">
        <button
          onClick={() => setActiveTab("overview")}
          className={`py-3 px-5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "overview"
              ? "border-primary-600 text-primary-700 font-semibold"
              : "border-transparent text-surface-500 hover:text-surface-700"
          }`}
        >
          Overview &amp; Cash Flow
        </button>
        <button
          onClick={() => setActiveTab("expenses")}
          className={`py-3 px-5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "expenses"
              ? "border-primary-600 text-primary-700 font-semibold"
              : "border-transparent text-surface-500 hover:text-surface-700"
          }`}
        >
          Expense Vouchers ({filteredExpenses.length})
          {pendingExpenses.length > 0 && (
            <span className="ml-2 badge badge-warning text-[10px]">{pendingExpenses.length} pending</span>
          )}
        </button>
        <button
          onClick={() => setActiveTab("incomes")}
          className={`py-3 px-5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "incomes"
              ? "border-primary-600 text-primary-700 font-semibold"
              : "border-transparent text-surface-500 hover:text-surface-700"
          }`}
        >
          Income Register ({filteredIncomes.length})
        </button>
        <button
          onClick={() => setActiveTab("funds")}
          className={`py-3 px-5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "funds"
              ? "border-primary-600 text-primary-700 font-semibold"
              : "border-transparent text-surface-500 hover:text-surface-700"
          }`}
        >
          Funds Ledger ({funds.length})
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Top Expense Categories */}
          <div className="card p-6">
            <h3 className="font-semibold text-surface-900 mb-4">Expenditure by Category</h3>
            <div className="space-y-4">
              {expenseCategories.map((cat) => {
                const catExpenses = expenses.filter((e) => e.categoryId === cat.id && e.status === "APPROVED");
                const catTotalPaise = catExpenses.reduce((sum, e) => sum + e.amount, 0);
                const percent = totalExpensePaise > 0 ? ((catTotalPaise / totalExpensePaise) * 100).toFixed(0) : "0";

                return (
                  <div key={cat.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-surface-700">{cat.name}</span>
                      <span className="font-bold text-surface-900">{formatCurrency(catTotalPaise)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-surface-100 overflow-hidden">
                      <div className="h-full bg-primary-500 rounded-full" style={{ width: `${percent}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pending Approvals */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-surface-900">Vouchers Awaiting Dual Approval</h3>
              <span className="badge badge-warning text-xs">{pendingExpenses.length} items</span>
            </div>

            <div className="space-y-3">
              {pendingExpenses.length > 0 ? (
                pendingExpenses.map((exp) => (
                  <div key={exp.id} className="p-4 border border-amber-200 bg-amber-50/50 rounded-xl space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-mono text-xs font-semibold text-surface-600">{exp.transactionId}</span>
                        <p className="font-bold text-surface-900 text-sm mt-0.5">{exp.description}</p>
                        <p className="text-xs text-surface-500">Vendor: {exp.vendorName || "Not specified"}</p>
                      </div>
                      <span className="text-base font-extrabold text-red-600">{formatCurrency(exp.amount)}</span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-amber-200/60">
                      <span className="text-[11px] text-amber-800 font-medium">Exceeds ₹5,000 threshold &middot; Sign-off required</span>
                      {isAdmin && (
                        <button
                          onClick={() => handleApprove(exp.id)}
                          className="btn btn-primary py-1 px-3 text-xs"
                        >
                          <Check className="w-3.5 h-3.5 mr-1" /> Approve Voucher
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 text-surface-400">
                  <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-accent-500 opacity-60" />
                  <p className="text-sm font-medium">All vouchers are fully authorized!</p>
                  <p className="text-xs mt-1">No pending dual-approval requests.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EXPENSES TABLE */}
      {activeTab === "expenses" && (
        <div className="space-y-4">
          <div className="card p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium text-surface-600 mb-1 block">Filter by Fund</label>
                <select
                  value={selectedFund}
                  onChange={(e) => setSelectedFund(e.target.value)}
                  className="input py-1.5 text-sm"
                >
                  <option value="ALL">All Funds</option>
                  {funds.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-surface-600 mb-1 block">Expense Category</label>
                <select
                  value={selectedExpenseCategory}
                  onChange={(e) => setSelectedExpenseCategory(e.target.value)}
                  className="input py-1.5 text-sm"
                >
                  <option value="ALL">All Categories</option>
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-surface-600 mb-1 block">Search Voucher / Vendor</label>
                <div className="relative">
                  <Search className="w-4 h-4 text-surface-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search VOU, vendor, description..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="input pl-9 py-1.5 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Voucher #</th>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Description &amp; Vendor</th>
                    <th>Fund Source</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExpenses.length > 0 ? (
                    filteredExpenses.map((exp) => (
                      <tr key={exp.id}>
                        <td className="font-mono font-bold text-primary-700 text-xs">{exp.transactionId}</td>
                        <td>{new Date(exp.transactionDate).toLocaleDateString("en-IN")}</td>
                        <td>
                          <span className="badge text-xs">{exp.category?.name}</span>
                        </td>
                        <td>
                          <div>
                            <span className="font-semibold text-surface-900 block text-sm">{exp.description}</span>
                            {exp.vendorName && (
                              <span className="text-xs text-surface-400">Vendor: {exp.vendorName}</span>
                            )}
                          </div>
                        </td>
                        <td className="text-xs font-medium">{exp.fund?.name}</td>
                        <td className="font-bold text-red-600">{formatCurrency(exp.amount)}</td>
                        <td>
                          <span
                            className={`badge ${
                              exp.status === "APPROVED"
                                ? "badge-success"
                                : exp.status === "PENDING_APPROVAL"
                                ? "badge-warning"
                                : "badge-neutral"
                            }`}
                          >
                            {exp.status}
                          </span>
                        </td>
                        <td>
                          <button
                            onClick={() => setShowVoucherModal(exp)}
                            className="text-xs font-medium text-primary-600 hover:text-primary-800 flex items-center gap-1"
                          >
                            <Printer className="w-3.5 h-3.5" /> View Voucher
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="text-center py-12 text-surface-400">
                        <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="font-medium">No expense records found.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INCOMES TABLE */}
      {activeTab === "incomes" && (
        <div className="card overflow-hidden">
          <div className="px-6 py-4 border-b border-surface-100 flex items-center justify-between">
            <h3 className="font-semibold text-surface-900">Society Income Register</h3>
            <span className="text-xs text-surface-400">{filteredIncomes.length} records</span>
          </div>

          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Transaction #</th>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Description / Received From</th>
                  <th>Fund Credited</th>
                  <th>Method</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {filteredIncomes.length > 0 ? (
                  filteredIncomes.map((inc) => (
                    <tr key={inc.id}>
                      <td className="font-mono font-semibold text-primary-700 text-xs">{inc.transactionId}</td>
                      <td>{new Date(inc.transactionDate).toLocaleDateString("en-IN")}</td>
                      <td>
                        <span className="badge text-xs">{inc.category?.name}</span>
                      </td>
                      <td>
                        <div>
                          <span className="font-medium text-surface-900 block">{inc.description}</span>
                          {inc.receivedFrom && (
                            <span className="text-xs text-surface-400">From: {inc.receivedFrom}</span>
                          )}
                        </div>
                      </td>
                      <td className="text-xs font-medium">{inc.fund?.name}</td>
                      <td>
                        <span className="badge text-xs">{inc.paymentMethod}</span>
                      </td>
                      <td className="font-bold text-accent-700">{formatCurrency(inc.amount)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-surface-400">
                      <TrendingUp className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="font-medium">No income records found.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: FUNDS LEDGER */}
      {activeTab === "funds" && (
        <div className="grid md:grid-cols-2 gap-6">
          {funds.map((f) => (
            <div key={f.id} className="card p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-surface-900 text-lg">{f.name}</h3>
                  <p className="text-xs text-surface-500 mt-1">{f.description || "General Society Reserve"}</p>
                </div>
                <span className={`badge ${f.isRestricted ? "badge-warning" : "badge-success"}`}>
                  {f.isRestricted ? "Restricted" : "General"}
                </span>
              </div>

              <div className="p-4 bg-surface-50 rounded-xl border border-surface-200">
                <span className="text-xs font-medium text-surface-500">Current Persisted Balance</span>
                <p className="text-3xl font-extrabold text-primary-700 mt-1">{formatCurrency(f.balance)}</p>
              </div>

              <div className="text-xs text-surface-500 space-y-1">
                <p>&bull; Managed under Gujarat Co-operative Societies Act guidelines.</p>
                <p>&bull; Transactions are auditable and reconciled monthly.</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL 1: RECORD EXPENSE */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-lg w-full p-6 animate-scaleIn">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100">
              <h3 className="font-bold text-surface-900 text-lg">Record Society Expense Voucher</h3>
              <button onClick={() => setShowExpenseModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExpenseSubmit} className="space-y-4 pt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Expense Category</label>
                  <select name="categoryId" required className="input w-full">
                    {expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Fund Source</label>
                  <select name="fundId" required className="input w-full">
                    {funds.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Amount (₹ INR)</label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 text-surface-400 absolute left-3 top-2.5" />
                    <input
                      type="number"
                      name="amount"
                      placeholder="4500"
                      required
                      min="1"
                      step="any"
                      className="input pl-9 w-full"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Payment Method</label>
                  <select name="paymentMethod" required className="input w-full">
                    <option value="UPI">UPI / QR Code</option>
                    <option value="NEFT_RTGS">NEFT / RTGS</option>
                    <option value="CHEQUE">Bank Cheque</option>
                    <option value="CASH">Cash</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Vendor / Payee Name</label>
                  <input
                    type="text"
                    name="vendorName"
                    placeholder="e.g. Otis Elevator AMC"
                    required
                    className="input w-full"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Date</label>
                  <input
                    type="date"
                    name="transactionDate"
                    defaultValue={new Date().toISOString().split("T")[0]}
                    required
                    className="input w-full"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Description / Bill Purpose</label>
                <input
                  type="text"
                  name="description"
                  placeholder="e.g. Lift maintenance servicing quarterly invoice #4829"
                  required
                  className="input w-full"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Transaction Ref / Cheque #</label>
                <input
                  type="text"
                  name="paymentRef"
                  placeholder="e.g. CHQ-928101 or UPI Ref"
                  className="input w-full"
                />
              </div>

              {formMessage && (
                <div
                  className={`p-3 rounded-lg text-xs font-medium ${
                    formMessage.type === "success" ? "bg-accent-50 text-accent-700" : "bg-red-50 text-red-700"
                  }`}
                >
                  {formMessage.text}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100">
                <button type="button" onClick={() => setShowExpenseModal(false)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="btn btn-primary text-xs">
                  {isSubmitting ? "Submitting..." : "Generate Payment Voucher"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: RECORD OTHER INCOME */}
      {showIncomeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-lg w-full p-6 animate-scaleIn">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100">
              <h3 className="font-bold text-surface-900 text-lg">Record Other Society Income</h3>
              <button onClick={() => setShowIncomeModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleIncomeSubmit} className="space-y-4 pt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Income Category</label>
                  <select name="categoryId" required className="input w-full">
                    {incomeCategories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Fund Destination</label>
                  <select name="fundId" required className="input w-full">
                    {funds.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Amount (₹ INR)</label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 text-surface-400 absolute left-3 top-2.5" />
                    <input
                      type="number"
                      name="amount"
                      placeholder="5000"
                      required
                      min="1"
                      step="any"
                      className="input pl-9 w-full"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Payment Method</label>
                  <select name="paymentMethod" required className="input w-full">
                    <option value="UPI">UPI / QR Code</option>
                    <option value="NEFT_RTGS">NEFT / RTGS</option>
                    <option value="CHEQUE">Bank Cheque</option>
                    <option value="CASH">Cash</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Received From (Resident / Entity)</label>
                <input
                  type="text"
                  name="receivedFrom"
                  placeholder="e.g. Flat C-302 (Clubhouse booking)"
                  required
                  className="input w-full"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Description / Purpose</label>
                <input
                  type="text"
                  name="description"
                  placeholder="e.g. Clubhouse hall booking for family function on 12 Nov"
                  required
                  className="input w-full"
                />
              </div>

              {formMessage && (
                <div
                  className={`p-3 rounded-lg text-xs font-medium ${
                    formMessage.type === "success" ? "bg-accent-50 text-accent-700" : "bg-red-50 text-red-700"
                  }`}
                >
                  {formMessage.text}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100">
                <button type="button" onClick={() => setShowIncomeModal(false)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="btn btn-primary text-xs">
                  {isSubmitting ? "Submitting..." : "Credit Fund & Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: PRINTABLE PAYMENT VOUCHER */}
      {showVoucherModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-lg w-full p-8 animate-scaleIn bg-white border-2 border-primary-200">
            <div className="flex justify-between items-start border-b-2 border-surface-900 pb-4">
              <div>
                <h2 className="text-xl font-bold text-surface-900 uppercase tracking-tight">Shagun Saral 207</h2>
                <p className="text-xs text-surface-600">Opp. City Centre, Gandhinagar, Gujarat 382010</p>
                <p className="text-xs font-bold text-red-700 uppercase mt-1">Payment Debit Voucher</p>
              </div>
              <div className="text-right">
                <span className="badge badge-neutral font-mono font-bold text-xs">{showVoucherModal.transactionId}</span>
                <p className="text-xs text-surface-500 mt-1">
                  Date: {new Date(showVoucherModal.transactionDate).toLocaleDateString("en-IN")}
                </p>
              </div>
            </div>

            <div className="py-6 space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-surface-500">Paid To (Vendor):</span>
                <span className="font-bold text-surface-900">{showVoucherModal.vendorName || "Self / Society Work"}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-surface-500">Expense Head:</span>
                <span className="font-semibold text-surface-800">{showVoucherModal.category?.name}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-surface-500">Fund Debited:</span>
                <span className="font-semibold text-surface-800">{showVoucherModal.fund?.name}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-surface-500">Payment Mode:</span>
                <span className="font-semibold text-surface-800">{showVoucherModal.paymentMethod}</span>
              </div>
              {showVoucherModal.paymentRef && (
                <div className="flex justify-between text-sm">
                  <span className="text-surface-500">Ref / Cheque #:</span>
                  <span className="font-mono text-xs text-surface-800">{showVoucherModal.paymentRef}</span>
                </div>
              )}
              <div className="p-3 bg-surface-50 rounded-lg text-xs text-surface-700">
                <strong>Description:</strong> {showVoucherModal.description}
              </div>
              <div className="p-4 bg-red-50 rounded-lg flex justify-between items-center border border-red-200">
                <span className="font-semibold text-red-900">Amount Paid:</span>
                <span className="text-2xl font-black text-red-600">{formatCurrency(showVoucherModal.amount)}</span>
              </div>
            </div>

            <div className="pt-6 border-t border-dashed border-surface-300 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="h-10 border-b border-surface-400 mb-1" />
                <span className="text-[10px] font-semibold text-surface-600">Prepared By</span>
              </div>
              <div>
                <div className="h-10 border-b border-surface-400 mb-1" />
                <span className="text-[10px] font-semibold text-surface-600">Hon. Secretary</span>
              </div>
              <div>
                <div className="h-10 border-b border-surface-400 mb-1" />
                <span className="text-[10px] font-semibold text-surface-600">Hon. Treasurer</span>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6 print:hidden">
              <button
                onClick={() => window.print()}
                className="btn btn-outline text-xs"
              >
                <Printer className="w-4 h-4 mr-1.5" /> Print Voucher
              </button>
              <button
                onClick={() => setShowVoucherModal(null)}
                className="btn btn-primary text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
