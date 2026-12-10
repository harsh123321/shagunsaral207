"use client";

import { useState } from "react";
import { formatCurrency } from "@/lib/utils";
import { recordDonation } from "@/actions/donations";
import {
  Heart,
  PlusCircle,
  FileText,
  Search,
  CheckCircle2,
  Printer,
  X,
  IndianRupee,
  ShieldCheck,
  Lock,
} from "lucide-react";

interface DonationsClientProps {
  donations: any[];
  flats: any[];
  userRole: string;
}

export default function DonationsClient({
  donations,
  flats,
  userRole,
}: DonationsClientProps) {
  const [showModal, setShowModal] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const isAdmin = userRole === "SUPER_ADMIN" || userRole === "COMMITTEE_MEMBER";

  const totalDonationPaise = donations.reduce((sum, d) => sum + d.amount, 0);

  const filteredDonations = donations.filter((d) => {
    const matchesSearch =
      d.receiptNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (d.donorName && d.donorName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (d.purpose && d.purpose.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (d.flat && d.flat.flatCode.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch;
  });

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormMessage(null);
    const formData = new FormData(e.currentTarget);
    const res = await recordDonation(formData);
    setIsSubmitting(false);

    if (res.error) {
      setFormMessage({ type: "error", text: res.error });
    } else {
      setFormMessage({ type: "success", text: res.message || "Donation recorded!" });
      setTimeout(() => {
        setShowModal(false);
        setFormMessage(null);
      }, 1500);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">Society Donations &amp; Benefactions</h1>
          <p className="text-sm text-surface-500 mt-1">
            Voluntary donations for society welfare, green campus, temple, and infrastructure enhancements.
          </p>
        </div>

        {isAdmin && (
          <button onClick={() => setShowModal(true)} className="btn btn-primary">
            <Heart className="w-4 h-4 mr-2" /> Record New Donation
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5 border-l-4 border-l-accent-500">
          <span className="text-xs font-semibold text-surface-500 uppercase">Total Benefactions Received</span>
          <p className="text-2xl font-extrabold text-surface-900 mt-1">{formatCurrency(totalDonationPaise)}</p>
          <p className="text-xs text-surface-400 mt-1">{donations.length} total generous contributions</p>
        </div>

        <div className="card p-5">
          <span className="text-xs font-semibold text-surface-500 uppercase">Restricted Corpus Balance</span>
          <p className="text-2xl font-bold text-primary-700 mt-1">
            {formatCurrency(donations.filter((d) => d.isRestricted).reduce((s, d) => s + d.amount, 0))}
          </p>
          <p className="text-xs text-surface-400 mt-1">Designated for dedicated development goals</p>
        </div>

        <div className="card p-5">
          <span className="text-xs font-semibold text-surface-500 uppercase">Tax Transparency</span>
          <div className="flex items-center gap-2 mt-2 text-accent-700 font-semibold text-sm">
            <ShieldCheck className="w-5 h-5 text-accent-600" />
            <span>Official Non-Profit Society Receipts</span>
          </div>
          <p className="text-xs text-surface-400 mt-1">Receipts with unique sequential numbering</p>
        </div>
      </div>

      {/* Donations Register */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-surface-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h3 className="font-semibold text-surface-900">Public Benefactor Honor Roll</h3>
          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-surface-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search donor, receipt, purpose..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input pl-9 py-1.5 text-xs w-full"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Receipt #</th>
                <th>Date</th>
                <th>Donor / Flat</th>
                <th>Purpose / Designation</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredDonations.length > 0 ? (
                filteredDonations.map((d) => (
                  <tr key={d.id}>
                    <td className="font-mono text-xs font-semibold text-primary-700">{d.receiptNumber}</td>
                    <td>{new Date(d.donationDate).toLocaleDateString("en-IN")}</td>
                    <td>
                      <span className="font-bold text-surface-900 block">
                        {d.visibility === "ANONYMOUS" ? "Anonymous Well-Wisher" : d.donorName || (d.flat ? `Flat ${d.flat.flatCode}` : "Resident")}
                      </span>
                      {d.flat && d.visibility !== "ANONYMOUS" && (
                        <span className="text-xs text-surface-400">Flat {d.flat.flatCode}</span>
                      )}
                    </td>
                    <td className="text-xs font-medium text-surface-700">{d.purpose}</td>
                    <td>
                      <span className={`badge text-[10px] ${d.isRestricted ? "badge-warning" : "badge-info"}`}>
                        {d.isRestricted ? "Restricted" : "General"}
                      </span>
                    </td>
                    <td className="font-bold text-accent-700">{formatCurrency(d.amount)}</td>
                    <td>
                      <button
                        onClick={() => setSelectedReceipt(d)}
                        className="text-xs font-medium text-primary-600 hover:text-primary-800 flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" /> Receipt
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-surface-400">
                    <Heart className="w-8 h-8 mx-auto mb-2 opacity-50 text-red-400" />
                    <p className="font-medium">No donation records found.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: RECORD DONATION */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100">
              <h3 className="font-bold text-surface-900 text-lg">Record Society Donation</h3>
              <button onClick={() => setShowModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Donor Name</label>
                <input
                  type="text"
                  name="donorName"
                  placeholder="e.g. Smt. Kantaben Parekh"
                  required
                  className="input w-full"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Associated Flat (Optional)</label>
                <select name="flatId" className="input w-full">
                  <option value="">-- External or Non-Resident --</option>
                  {flats.map((f) => (
                    <option key={f.id} value={f.id}>
                      Flat {f.flatCode} ({f.ownerName || "Resident"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Amount (₹ INR)</label>
                  <input
                    type="number"
                    name="amount"
                    placeholder="10000"
                    required
                    min="1"
                    className="input w-full"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Payment Method</label>
                  <select name="paymentMethod" required className="input w-full">
                    <option value="UPI">UPI</option>
                    <option value="NEFT_RTGS">NEFT / RTGS</option>
                    <option value="CHEQUE">Bank Cheque</option>
                    <option value="CASH">Cash</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Purpose / Designation</label>
                <input
                  type="text"
                  name="purpose"
                  defaultValue="Campus Tree Plantation &amp; Green Landscaping"
                  required
                  className="input w-full"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input type="checkbox" name="isRestricted" id="isRestricted" value="true" className="rounded" />
                <label htmlFor="isRestricted" className="text-xs text-surface-700 font-medium">
                  Restricted Purpose (Must only be spent on designated purpose)
                </label>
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
                <button type="button" onClick={() => setShowModal(false)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="btn btn-primary text-xs">
                  {isSubmitting ? "Recording..." : "Record Donation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: OFFICIAL DONATION RECEIPT */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-lg w-full p-8 animate-scaleIn bg-white dark:bg-[#1e293b] border-2 border-primary-200 dark:border-primary-900/60">
            <div className="flex justify-between items-start border-b-2 border-surface-900 pb-4">
              <div>
                <h2 className="text-xl font-bold text-surface-900 uppercase tracking-tight">Shagun Saral 207</h2>
                <p className="text-xs text-surface-600">Opp. City Centre, Gandhinagar, Gujarat 382010</p>
                <p className="text-xs font-bold text-accent-700 uppercase mt-1">Official Donation Receipt</p>
              </div>
              <div className="text-right">
                <span className="badge badge-success font-mono font-bold text-xs">{selectedReceipt.receiptNumber}</span>
                <p className="text-xs text-surface-500 mt-1">
                  Date: {new Date(selectedReceipt.donationDate).toLocaleDateString("en-IN")}
                </p>
              </div>
            </div>

            <div className="py-6 space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-surface-500">Received With Gratitude From:</span>
                <span className="font-bold text-surface-900">
                  {selectedReceipt.donorName || "Benevolent Member"} {selectedReceipt.flat && `(Flat ${selectedReceipt.flat.flatCode})`}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-surface-500">Donation Purpose:</span>
                <span className="font-semibold text-surface-800">{selectedReceipt.purpose}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-surface-500">Payment Mode:</span>
                <span className="font-semibold text-surface-800">{selectedReceipt.paymentMethod}</span>
              </div>
              <div className="p-4 bg-accent-50 rounded-lg flex justify-between items-center border border-accent-200">
                <span className="font-semibold text-accent-900">Amount Received:</span>
                <span className="text-2xl font-black text-accent-700">{formatCurrency(selectedReceipt.amount)}</span>
              </div>
            </div>

            <div className="pt-6 border-t border-dashed border-surface-300 flex justify-between items-end">
              <div className="text-xs text-surface-400">
                <p>Registered Co-operative Housing Society.</p>
                <p>We deeply appreciate your generous contribution.</p>
              </div>
              <div className="text-center">
                <div className="h-10 w-28 border-b border-surface-400 mb-1" />
                <span className="text-[11px] font-semibold text-surface-600">Hon. President / Treasurer</span>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6 print:hidden">
              <button onClick={() => window.print()} className="btn btn-outline text-xs">
                <Printer className="w-4 h-4 mr-1.5" /> Print Receipt
              </button>
              <button onClick={() => setSelectedReceipt(null)} className="btn btn-primary text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
