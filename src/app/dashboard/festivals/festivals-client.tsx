"use client";

import { useState } from "react";
import { formatCurrency, paiseToRupees } from "@/lib/utils";
import { createFestival, recordFestivalContribution, recordFestivalExpense } from "@/actions/festivals";
import {
  PartyPopper,
  PlusCircle,
  FileText,
  Search,
  CheckCircle2,
  Calendar,
  X,
  IndianRupee,
  TrendingUp,
  TrendingDown,
  Printer,
  Sparkles,
} from "lucide-react";

interface FestivalsClientProps {
  festivals: any[];
  flats: any[];
  userRole: string;
}

export default function FestivalsClient({
  festivals,
  flats,
  userRole,
}: FestivalsClientProps) {
  const [selectedFestivalId, setSelectedFestivalId] = useState<string>(
    festivals[0]?.id || ""
  );
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showContribModal, setShowContribModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState<any | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const isAdmin = userRole === "SUPER_ADMIN" || userRole === "COMMITTEE_MEMBER";

  const currentFestival = festivals.find((f) => f.id === selectedFestivalId) || festivals[0];

  const totalCollectedPaise =
    currentFestival?.contributions?.reduce((sum: number, c: any) => sum + c.amount, 0) || 0;
  const totalSpentPaise =
    currentFestival?.expenses?.reduce((sum: number, e: any) => sum + e.amount, 0) || 0;
  const festivalBalancePaise = totalCollectedPaise - totalSpentPaise;

  // Handle Create Festival
  async function handleCreateSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormMessage(null);
    const formData = new FormData(e.currentTarget);
    const res = await createFestival(formData);
    setIsSubmitting(false);

    if (res.error) {
      setFormMessage({ type: "error", text: res.error });
    } else {
      setFormMessage({ type: "success", text: res.message || "Festival created!" });
      setTimeout(() => {
        setShowCreateModal(false);
        setFormMessage(null);
      }, 1500);
    }
  }

  // Handle Contribution
  async function handleContribSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormMessage(null);
    const formData = new FormData(e.currentTarget);
    const res = await recordFestivalContribution(formData);
    setIsSubmitting(false);

    if (res.error) {
      setFormMessage({ type: "error", text: res.error });
    } else {
      setFormMessage({ type: "success", text: res.message || "Contribution recorded!" });
      setTimeout(() => {
        setShowContribModal(false);
        setFormMessage(null);
      }, 1500);
    }
  }

  // Handle Expense
  async function handleExpenseSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormMessage(null);
    const formData = new FormData(e.currentTarget);
    const res = await recordFestivalExpense(formData);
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">Festival Management</h1>
          <p className="text-sm text-surface-500 mt-1">
            Navratri, Diwali, Ganesh Utsav &amp; cultural celebrations: separate transparent accounting.
          </p>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-3">
            <button onClick={() => setShowContribModal(true)} className="btn btn-primary">
              <TrendingUp className="w-4 h-4 mr-2" /> Record Contribution
            </button>
            <button onClick={() => setShowCreateModal(true)} className="btn btn-outline">
              <PlusCircle className="w-4 h-4 mr-2" /> Add Festival Event
            </button>
          </div>
        )}
      </div>

      {/* Festival Selector Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {festivals.map((fest) => (
          <button
            key={fest.id}
            onClick={() => setSelectedFestivalId(fest.id)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-all ${
              selectedFestivalId === fest.id
                ? "bg-primary-600 text-white shadow-md shadow-primary-600/20"
                : "bg-white dark:bg-[#1e293b] border border-surface-200 dark:border-[#334155] text-surface-700 dark:text-slate-200 hover:border-surface-300 dark:hover:border-slate-500"
            }`}
          >
            <PartyPopper className="w-4 h-4" />
            {fest.name}
          </button>
        ))}
      </div>

      {currentFestival ? (
        <div className="space-y-6">
          {/* Key Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-5">
              <span className="text-xs font-semibold text-surface-500 uppercase">Target Collection</span>
              <p className="text-2xl font-bold text-surface-900 mt-1">
                {currentFestival.targetAmountPaise ? formatCurrency(currentFestival.targetAmountPaise) : "Open"}
              </p>
              <p className="text-xs text-surface-400 mt-1">
                Suggested: {currentFestival.suggestedAmountPaise ? formatCurrency(currentFestival.suggestedAmountPaise) : "Voluntary"}
              </p>
            </div>

            <div className="card p-5">
              <span className="text-xs font-semibold text-surface-500 uppercase">Total Collected</span>
              <p className="text-2xl font-bold text-accent-700 mt-1">{formatCurrency(totalCollectedPaise)}</p>
              <p className="text-xs text-accent-600 mt-1">
                {currentFestival.contributions?.length || 0} residents contributed
              </p>
            </div>

            <div className="card p-5">
              <span className="text-xs font-semibold text-surface-500 uppercase">Total Expended</span>
              <p className="text-2xl font-bold text-red-600 mt-1">{formatCurrency(totalSpentPaise)}</p>
              <p className="text-xs text-surface-400 mt-1">
                Budget: {currentFestival.budgetPaise ? formatCurrency(currentFestival.budgetPaise) : "Flexible"}
              </p>
            </div>

            <div className="card p-5">
              <span className="text-xs font-semibold text-surface-500 uppercase">Surplus / Deficit</span>
              <p className={`text-2xl font-bold mt-1 ${festivalBalancePaise >= 0 ? "text-primary-700" : "text-red-600"}`}>
                {formatCurrency(festivalBalancePaise)}
              </p>
              <p className="text-xs text-surface-400 mt-1">Remaining in Festival Pool</p>
            </div>
          </div>

          {/* Action Row */}
          {isAdmin && (
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowExpenseModal(true)}
                className="btn btn-outline text-xs"
              >
                <TrendingDown className="w-3.5 h-3.5 mr-1 text-red-600" /> Record Festival Expense
              </button>
            </div>
          )}

          {/* Contributions & Expenses Grids */}
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Contributions List */}
            <div className="card overflow-hidden">
              <div className="px-6 py-4 border-b border-surface-100 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-surface-900">Resident Contributions</h3>
                  <p className="text-xs text-surface-500 mt-0.5">Transparent public contributions ledger</p>
                </div>
                <span className="badge badge-success text-xs font-mono">
                  {currentFestival.contributions?.length || 0} entries
                </span>
              </div>

              <div className="overflow-x-auto max-h-96">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Receipt</th>
                      <th>Flat / Contributor</th>
                      <th>Method</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentFestival.contributions && currentFestival.contributions.length > 0 ? (
                      currentFestival.contributions.map((c: any) => (
                        <tr key={c.id}>
                          <td className="font-mono text-xs text-primary-700">{c.receiptNumber}</td>
                          <td>
                            <span className="font-semibold text-surface-900 block">
                              {c.flat ? `Flat ${c.flat.flatCode}` : c.contributorName || "Resident"}
                            </span>
                            {c.contributorName && c.flat && (
                              <span className="text-xs text-surface-400">{c.contributorName}</span>
                            )}
                          </td>
                          <td><span className="badge text-[10px]">{c.paymentMethod}</span></td>
                          <td className="font-bold text-accent-700">{formatCurrency(c.amount)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="text-center py-8 text-surface-400">
                          No contributions recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Expenses List */}
            <div className="card overflow-hidden">
              <div className="px-6 py-4 border-b border-surface-100 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-surface-900">Festival Expenditure</h3>
                  <p className="text-xs text-surface-500 mt-0.5">Itemized expenses incurred for the event</p>
                </div>
                <span className="badge badge-neutral text-xs font-mono">
                  {currentFestival.expenses?.length || 0} bills
                </span>
              </div>

              <div className="overflow-x-auto max-h-96">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Description</th>
                      <th>Vendor</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentFestival.expenses && currentFestival.expenses.length > 0 ? (
                      currentFestival.expenses.map((e: any) => (
                        <tr key={e.id}>
                          <td>
                            <span className="font-medium text-surface-900 block text-xs">{e.description}</span>
                            <span className="text-[11px] text-surface-400">
                              {new Date(e.createdAt).toLocaleDateString("en-IN")}
                            </span>
                          </td>
                          <td className="text-xs text-surface-600">{e.vendorName || "—"}</td>
                          <td className="font-bold text-red-600">{formatCurrency(e.amount)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="text-center py-8 text-surface-400">
                          No festival expenses recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="card p-12 text-center text-surface-400">
          <PartyPopper className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p className="font-semibold">No festivals scheduled currently.</p>
          {isAdmin && (
            <button onClick={() => setShowCreateModal(true)} className="btn btn-primary text-xs mt-3">
              Add First Festival Event
            </button>
          )}
        </div>
      )}

      {/* MODAL: CREATE FESTIVAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100">
              <h3 className="font-bold text-surface-900 text-lg">Create Festival Event</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 pt-4">
              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Festival Name</label>
                <input
                  type="text"
                  name="name"
                  placeholder="e.g. Navratri Mahotsav 2026"
                  required
                  className="input w-full"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Start Date</label>
                <input
                  type="date"
                  name="startDate"
                  defaultValue={new Date().toISOString().split("T")[0]}
                  required
                  className="input w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Target Amount (₹)</label>
                  <input
                    type="number"
                    name="targetAmount"
                    placeholder="150000"
                    className="input w-full"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Per-Flat Suggestion (₹)</label>
                  <input
                    type="number"
                    name="suggestedAmount"
                    placeholder="1500"
                    className="input w-full"
                  />
                </div>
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
                <button type="button" onClick={() => setShowCreateModal(false)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="btn btn-primary text-xs">
                  {isSubmitting ? "Creating..." : "Create Event"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RECORD CONTRIBUTION */}
      {showContribModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100">
              <h3 className="font-bold text-surface-900 text-lg">Record Festival Contribution</h3>
              <button onClick={() => setShowContribModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleContribSubmit} className="space-y-4 pt-4">
              <input type="hidden" name="festivalId" value={selectedFestivalId} />

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Select Flat (Optional)</label>
                <select name="flatId" className="input w-full">
                  <option value="">-- Non-flat or External Contributor --</option>
                  {flats.map((f) => (
                    <option key={f.id} value={f.id}>
                      Flat {f.flatCode} ({f.ownerName || "Resident"})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Contributor Name</label>
                <input
                  type="text"
                  name="contributorName"
                  placeholder="e.g. Mukeshbhai Patel"
                  className="input w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Amount (₹ INR)</label>
                  <input
                    type="number"
                    name="amount"
                    defaultValue={currentFestival?.suggestedAmountPaise ? paiseToRupees(currentFestival.suggestedAmountPaise) : "1500"}
                    required
                    min="1"
                    className="input w-full"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Payment Method</label>
                  <select name="paymentMethod" required className="input w-full">
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="NEFT_RTGS">NEFT</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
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
                <button type="button" onClick={() => setShowContribModal(false)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="btn btn-primary text-xs">
                  {isSubmitting ? "Recording..." : "Record & Issue Receipt"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RECORD EXPENSE */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100">
              <h3 className="font-bold text-surface-900 text-lg">Record Festival Expense</h3>
              <button onClick={() => setShowExpenseModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExpenseSubmit} className="space-y-4 pt-4">
              <input type="hidden" name="festivalId" value={selectedFestivalId} />

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Item Description</label>
                <input
                  type="text"
                  name="description"
                  placeholder="e.g. DJ Sound & Lights, Prasad, Decoration"
                  required
                  className="input w-full"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Vendor Name</label>
                <input
                  type="text"
                  name="vendorName"
                  placeholder="e.g. Swaminarayan Decorators"
                  className="input w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Amount (₹ INR)</label>
                  <input
                    type="number"
                    name="amount"
                    placeholder="12000"
                    required
                    min="1"
                    className="input w-full"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Payment Method</label>
                  <select name="paymentMethod" required className="input w-full">
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="NEFT_RTGS">NEFT</option>
                  </select>
                </div>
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
                  {isSubmitting ? "Recording..." : "Record Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
