"use client";

import { useState, useMemo } from "react";
import { formatCurrency, paiseToRupees } from "@/lib/utils";
import {
  generateMonthlyBills,
  recordMaintenancePayment,
  updateMaintenanceRate,
  getFlatPaymentPrefill,
  getFlatFinancialProfile,
} from "@/actions/maintenance";
import {
  CreditCard,
  PlusCircle,
  FileText,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Printer,
  TrendingUp,
  X,
  IndianRupee,
  Download,
  Calendar,
  Eye,
  Check,
  ChevronDown,
  Layers,
  ArrowUpDown,
  Building2,
  User,
  ShieldAlert,
} from "lucide-react";

interface MaintenanceClientProps {
  bills: any[];
  payments: any[];
  rates: any[];
  flats: any[];
  userRole: string;
  currentPeriod: string;
}

export default function MaintenanceClient({
  bills,
  payments,
  rates,
  flats,
  userRole,
  currentPeriod,
}: MaintenanceClientProps) {
  const [activeTab, setActiveTab] = useState<"grid" | "report" | "rates">("grid");

  // Filter States
  const [selectedPeriod, setSelectedPeriod] = useState<string>(currentPeriod);
  const [selectedBlock, setSelectedBlock] = useState<string>("ALL");
  const [selectedFloor, setSelectedFloor] = useState<string>("ALL");
  const [occupancyFilter, setOccupancyFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [balanceFilter, setBalanceFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<"flatCode" | "totalDue" | "totalPaid" | "closingBalance" | "paymentDate">("flatCode");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // Modals & Drawers
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showDetailDrawer, setShowDetailDrawer] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState<any | null>(null);
  const [showRateModal, setShowRateModal] = useState(false);

  // Prefilled Payment State
  const [prefillLoading, setPrefillLoading] = useState(false);
  const [prefillData, setPrefillData] = useState<any | null>(null);
  const [paymentForm, setPaymentForm] = useState({
    flatId: "",
    amount: "",
    paymentMethod: "UPI",
    transactionRef: "",
    paymentDate: new Date().toISOString().split("T")[0],
    remarks: "",
  });

  // Flat Details State
  const [flatDetailLoading, setFlatDetailLoading] = useState(false);
  const [flatDetailData, setFlatDetailData] = useState<any | null>(null);

  // Form submission feedback
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const isAdmin = userRole === "SUPER_ADMIN" || userRole === "COMMITTEE_MEMBER";
  const isSuperAdmin = userRole === "SUPER_ADMIN";

  // Rates lookup
  const ownerRatePaise = rates.find((r) => r.occupancyType === "OWNER_OCCUPIED")?.rateInPaise || 300000;
  const rentedRatePaise = rates.find((r) => r.occupancyType === "RENTED")?.rateInPaise || 330000;

  // Build the unified Flat-Wise Ledger for the selected billing period
  const flatWiseData = useMemo(() => {
    // Map of flatId -> bill for the selected period
    const billsByFlat = new Map<string, any>();
    for (const b of bills) {
      if (!selectedPeriod || b.billingPeriod === selectedPeriod) {
        billsByFlat.set(b.flatId, b);
      }
    }

    // Map of flatId -> latest payment
    const latestPaymentByFlat = new Map<string, any>();
    for (const p of payments) {
      if (!latestPaymentByFlat.has(p.flatId)) {
        latestPaymentByFlat.set(p.flatId, p);
      }
    }

    return flats.map((flat) => {
      const bill = billsByFlat.get(flat.id);
      const latestPayment = latestPaymentByFlat.get(flat.id);

      const applicableRatePaise = flat.occupancyStatus === "RENTED" ? rentedRatePaise : ownerRatePaise;
      const totalDue = bill ? bill.totalDue : applicableRatePaise;
      const totalPaid = bill ? bill.totalPaid : 0;
      const closingBalance = bill ? bill.closingBalance : applicableRatePaise;

      // Status determination: Distinguish "Unpaid" vs "Overdue"
      let status: "Paid" | "Partially Paid" | "Unpaid" | "Overdue" | "Not Generated" = "Not Generated";
      if (bill) {
        if (bill.paymentStatus === "PAID" || closingBalance === 0) {
          status = "Paid";
        } else if (bill.totalPaid > 0) {
          status = "Partially Paid";
        } else {
          const isPastDue = new Date(bill.dueDate) < new Date();
          status = isPastDue ? "Overdue" : "Unpaid";
        }
      }

      return {
        flat,
        flatId: flat.id,
        flatCode: flat.flatCode,
        blockName: flat.block.name,
        floor: flat.floor !== null ? flat.floor : 1,
        occupancyStatus: flat.occupancyStatus,
        ownerName: flat.ownerName,
        tenantName: flat.tenantName,
        applicableRatePaise,
        bill,
        totalDue,
        totalPaid,
        closingBalance,
        status,
        latestPayment,
      };
    });
  }, [flats, bills, payments, selectedPeriod, ownerRatePaise, rentedRatePaise]);

  // Filtered and Sorted Flat Entries
  const filteredFlats = useMemo(() => {
    let result = flatWiseData.filter((entry) => {
      const matchesBlock = selectedBlock === "ALL" || entry.blockName === selectedBlock;
      const matchesFloor = selectedFloor === "ALL" || entry.floor === parseInt(selectedFloor);
      const matchesOccupancy = occupancyFilter === "ALL" || entry.occupancyStatus === occupancyFilter;
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "PAID" && entry.status === "Paid") ||
        (statusFilter === "PARTIAL" && entry.status === "Partially Paid") ||
        (statusFilter === "UNPAID" && entry.status === "Unpaid") ||
        (statusFilter === "OVERDUE" && entry.status === "Overdue");
      const matchesBalance =
        balanceFilter === "ALL" ||
        (balanceFilter === "HAS_BALANCE" && entry.closingBalance > 0) ||
        (balanceFilter === "CLEARED" && entry.closingBalance === 0);
      const matchesSearch =
        entry.flatCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (entry.ownerName && entry.ownerName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (entry.tenantName && entry.tenantName.toLowerCase().includes(searchQuery.toLowerCase()));

      return matchesBlock && matchesFloor && matchesOccupancy && matchesStatus && matchesBalance && matchesSearch;
    });

    // Sorting
    result.sort((a, b) => {
      let comparison = 0;
      if (sortBy === "flatCode") {
        comparison = a.flat.flatNumber - b.flat.flatNumber;
      } else if (sortBy === "totalDue") {
        comparison = a.totalDue - b.totalDue;
      } else if (sortBy === "totalPaid") {
        comparison = a.totalPaid - b.totalPaid;
      } else if (sortBy === "closingBalance") {
        comparison = a.closingBalance - b.closingBalance;
      } else if (sortBy === "paymentDate") {
        const dateA = a.latestPayment ? new Date(a.latestPayment.paymentDate).getTime() : 0;
        const dateB = b.latestPayment ? new Date(b.latestPayment.paymentDate).getTime() : 0;
        comparison = dateA - dateB;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });

    return result;
  }, [flatWiseData, selectedBlock, selectedFloor, occupancyFilter, statusFilter, balanceFilter, searchQuery, sortBy, sortOrder]);

  // Summary Metrics based on Current Filtered View
  const summaryMetrics = useMemo(() => {
    const totalFlats = filteredFlats.length;
    const totalAssessedPaise = filteredFlats.reduce((sum, f) => sum + f.totalDue, 0);
    const totalCollectedPaise = filteredFlats.reduce((sum, f) => sum + f.totalPaid, 0);
    const totalOutstandingPaise = filteredFlats.reduce((sum, f) => sum + f.closingBalance, 0);

    const paidCount = filteredFlats.filter((f) => f.status === "Paid").length;
    const partialCount = filteredFlats.filter((f) => f.status === "Partially Paid").length;
    const unpaidCount = filteredFlats.filter((f) => f.status === "Unpaid").length;
    const overdueCount = filteredFlats.filter((f) => f.status === "Overdue").length;

    return {
      totalFlats,
      totalAssessedPaise,
      totalCollectedPaise,
      totalOutstandingPaise,
      paidCount,
      partialCount,
      unpaidCount,
      overdueCount,
    };
  }, [filteredFlats]);

  // Handle Quick Payment Initiation
  async function handleOpenPayment(flatId: string) {
    setPaymentForm((prev) => ({ ...prev, flatId }));
    setShowPaymentModal(true);
    setPrefillLoading(true);

    const data = await getFlatPaymentPrefill(flatId, selectedPeriod);
    setPrefillLoading(false);

    if (data.success && data.flat) {
      setPrefillData(data);
      // Auto-set suggested amount to either selected month remaining or total outstanding
      const suggested = data.currentMonthBill?.closingBalance || data.totalOutstandingPaise || data.monthlyRatePaise;
      setPaymentForm((prev) => ({
        ...prev,
        amount: paiseToRupees(suggested).toString(),
      }));
    }
  }

  // Handle Flat Selection in Modal dropdown
  async function handleSelectFlatInModal(flatId: string) {
    setPaymentForm((prev) => ({ ...prev, flatId }));
    if (!flatId) {
      setPrefillData(null);
      return;
    }
    setPrefillLoading(true);
    const data = await getFlatPaymentPrefill(flatId, selectedPeriod);
    setPrefillLoading(false);
    if (data.success) {
      setPrefillData(data);
      const suggested = data.currentMonthBill?.closingBalance || data.totalOutstandingPaise || data.monthlyRatePaise;
      setPaymentForm((prev) => ({
        ...prev,
        amount: paiseToRupees(suggested).toString(),
      }));
    }
  }

  // Handle View Details Click
  async function handleOpenDetails(flatId: string) {
    setShowDetailDrawer(true);
    setFlatDetailLoading(true);
    const res = await getFlatFinancialProfile(flatId);
    setFlatDetailLoading(false);
    if (res.success) {
      setFlatDetailData(res);
    }
  }

  // Submit Payment Action
  async function handleExecutePayment() {
    setIsSubmitting(true);
    const formData = new FormData();
    formData.append("flatId", paymentForm.flatId);
    formData.append("amount", paymentForm.amount);
    formData.append("paymentMethod", paymentForm.paymentMethod);
    formData.append("transactionRef", paymentForm.transactionRef);
    formData.append("paymentDate", paymentForm.paymentDate);
    formData.append("remarks", paymentForm.remarks);

    const res = await recordMaintenancePayment(formData);
    setIsSubmitting(false);

    if ("error" in res && res.error) {
      setFormMessage({ type: "error", text: res.error });
      setShowConfirmModal(false);
    } else if ("receiptNumber" in res) {
      setShowConfirmModal(false);
      setShowPaymentModal(false);
      setFormMessage(null);
      // Open receipt view
      setShowReceiptModal({
        receiptNumber: res.receiptNumber,
        amount: parseFloat(paymentForm.amount) * 100,
        paymentDate: paymentForm.paymentDate,
        paymentMethod: paymentForm.paymentMethod,
        transactionRef: paymentForm.transactionRef,
        flat: prefillData?.flat || { flatCode: "Flat", block: { name: "" } },
      });
    }
  }

  // Monthly Report Calculations
  const reportData = useMemo(() => {
    const blocksList = ["A", "B", "C", "D"];
    const blockSummaries = blocksList.map((blockName) => {
      const blockEntries = flatWiseData.filter((f) => f.blockName === blockName);
      const assessed = blockEntries.reduce((acc, f) => acc + f.totalDue, 0);
      const collected = blockEntries.reduce((acc, f) => acc + f.totalPaid, 0);
      const outstanding = blockEntries.reduce((acc, f) => acc + f.closingBalance, 0);
      const paid = blockEntries.filter((f) => f.status === "Paid").length;
      const partial = blockEntries.filter((f) => f.status === "Partially Paid").length;
      const unpaid = blockEntries.filter((f) => f.status === "Unpaid").length;
      const overdue = blockEntries.filter((f) => f.status === "Overdue").length;

      return {
        blockName,
        totalFlats: blockEntries.length,
        assessed,
        collected,
        outstanding,
        paid,
        partial,
        unpaid,
        overdue,
      };
    });

    return {
      period: selectedPeriod,
      totalAssessed: blockSummaries.reduce((acc, b) => acc + b.assessed, 0),
      totalCollected: blockSummaries.reduce((acc, b) => acc + b.collected, 0),
      totalOutstanding: blockSummaries.reduce((acc, b) => acc + b.outstanding, 0),
      blockSummaries,
    };
  }, [flatWiseData, selectedPeriod]);

  // Export to CSV Function
  function downloadCSV() {
    const headers = ["Flat Code,Block,Floor,Occupancy,Assessed Amount (INR),Paid Amount (INR),Outstanding (INR),Status,Latest Payment Date,Method"];
    const rows = filteredFlats.map((f) => [
      f.flatCode,
      f.blockName,
      f.floor,
      f.occupancyStatus,
      paiseToRupees(f.totalDue),
      paiseToRupees(f.totalPaid),
      paiseToRupees(f.closingBalance),
      f.status,
      f.latestPayment ? new Date(f.latestPayment.paymentDate).toLocaleDateString("en-IN") : "None",
      f.latestPayment ? f.latestPayment.paymentMethod : "None",
    ].join(","));

    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `SS207_Maintenance_${selectedPeriod}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900 dark:text-white">Maintenance Management</h1>
          <p className="text-sm text-surface-500 dark:text-surface-400 mt-1">
            Flat-wise billing grid, automated arrears calculation, payment collection &amp; reconciliation.
          </p>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setPaymentForm({
                  flatId: "",
                  amount: "",
                  paymentMethod: "UPI",
                  transactionRef: "",
                  paymentDate: new Date().toISOString().split("T")[0],
                  remarks: "",
                });
                setPrefillData(null);
                setShowPaymentModal(true);
              }}
              className="btn btn-primary shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4 mr-2" /> Record Maintenance Payment
            </button>
            <button
              onClick={() => setShowGenerateModal(true)}
              className="btn btn-outline"
            >
              <PlusCircle className="w-4 h-4 mr-2" /> Generate Invoices
            </button>
          </div>
        )}
      </div>

      {/* Summary KPI Cards (Reflecting Selected Period & Filters) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5 border-l-4 border-l-primary-500">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider">
              Assessed Dues ({selectedPeriod})
            </span>
            <CreditCard className="w-4 h-4 text-primary-600 dark:text-primary-400" />
          </div>
          <p className="text-2xl font-extrabold text-surface-900 dark:text-white">
            {formatCurrency(summaryMetrics.totalAssessedPaise)}
          </p>
          <p className="text-xs text-surface-400 dark:text-surface-400 mt-1">
            {summaryMetrics.totalFlats} flats matching filters
          </p>
        </div>

        <div className="card p-5 border-l-4 border-l-accent-500">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider">
              Total Realized Inflow
            </span>
            <TrendingUp className="w-4 h-4 text-accent-600 dark:text-accent-400" />
          </div>
          <p className="text-2xl font-extrabold text-accent-700 dark:text-accent-400">
            {formatCurrency(summaryMetrics.totalCollectedPaise)}
          </p>
          <div className="flex items-center gap-2 mt-1 text-xs">
            <span className="badge badge-success text-[10px]">{summaryMetrics.paidCount} Fully Paid</span>
            <span className="text-surface-400">({summaryMetrics.partialCount} partial)</span>
          </div>
        </div>

        <div className="card p-5 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider">
              Unpaid Dues (Current)
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">
            {summaryMetrics.unpaidCount} Flats
          </p>
          <p className="text-xs text-surface-400 mt-1">Within active grace period</p>
        </div>

        <div className="card p-5 border-l-4 border-l-red-500">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider">
              Overdue / Pending Arrears
            </span>
            <AlertTriangle className="w-4 h-4 text-red-500" />
          </div>
          <p className="text-2xl font-extrabold text-red-600 dark:text-red-400">
            {formatCurrency(summaryMetrics.totalOutstandingPaise)}
          </p>
          <p className="text-xs text-red-500 font-semibold mt-1">
            {summaryMetrics.overdueCount} Overdue Flats
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-surface-200 dark:border-surface-700">
        <button
          onClick={() => setActiveTab("grid")}
          className={`py-3 px-5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "grid"
              ? "border-primary-600 text-primary-700 dark:text-primary-400 font-semibold"
              : "border-transparent text-surface-500 hover:text-surface-700 dark:text-surface-400 dark:hover:text-surface-200"
          }`}
        >
          Flat-Wise Billing Grid ({filteredFlats.length} Flats)
        </button>
        <button
          onClick={() => setActiveTab("report")}
          className={`py-3 px-5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "report"
              ? "border-primary-600 text-primary-700 dark:text-primary-400 font-semibold"
              : "border-transparent text-surface-500 hover:text-surface-700 dark:text-surface-400 dark:hover:text-surface-200"
          }`}
        >
          Month-Wise Collection Report
        </button>
        <button
          onClick={() => setActiveTab("rates")}
          className={`py-3 px-5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "rates"
              ? "border-primary-600 text-primary-700 dark:text-primary-400 font-semibold"
              : "border-transparent text-surface-500 hover:text-surface-700 dark:text-surface-400 dark:hover:text-surface-200"
          }`}
        >
          Rate Configuration
        </button>
      </div>

      {/* TAB 1: FLAT-WISE GRID & OPERATIONAL TABLE */}
      {activeTab === "grid" && (
        <div className="space-y-4">
          {/* Comprehensive Filters Bar */}
          <div className="card p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <div>
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1 block">Billing Month</label>
                <input
                  type="month"
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                  className="input py-1 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1 block">Block</label>
                <select
                  value={selectedBlock}
                  onChange={(e) => setSelectedBlock(e.target.value)}
                  className="input py-1 text-xs"
                >
                  <option value="ALL">All Blocks (192)</option>
                  <option value="A">Block A (50)</option>
                  <option value="B">Block B (50)</option>
                  <option value="C">Block C (46)</option>
                  <option value="D">Block D (46)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1 block">Floor</label>
                <select
                  value={selectedFloor}
                  onChange={(e) => setSelectedFloor(e.target.value)}
                  className="input py-1 text-xs"
                >
                  <option value="ALL">All Floors</option>
                  {Array.from({ length: 13 }, (_, i) => i + 1).map((f) => (
                    <option key={f} value={f}>Floor {f}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1 block">Occupancy</label>
                <select
                  value={occupancyFilter}
                  onChange={(e) => setOccupancyFilter(e.target.value)}
                  className="input py-1 text-xs"
                >
                  <option value="ALL">All Types</option>
                  <option value="OWNER_OCCUPIED">Owner-Occupied</option>
                  <option value="RENTED">Rented</option>
                  <option value="VACANT">Vacant</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1 block">Payment Status</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="input py-1 text-xs"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PAID">Paid</option>
                  <option value="PARTIAL">Partially Paid</option>
                  <option value="UNPAID">Unpaid (Grace Period)</option>
                  <option value="OVERDUE">Overdue</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1 block">Search Flat / Name</label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-surface-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    placeholder="A-101, Ramesh..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="input pl-8 py-1 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between mt-3 pt-3 border-t border-surface-100 dark:border-surface-800 text-xs text-surface-500 dark:text-surface-400">
              <span>Showing {filteredFlats.length} of 192 registered flats</span>
              <div className="flex items-center gap-3">
                <button
                  onClick={downloadCSV}
                  className="text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1 font-medium"
                >
                  <Download className="w-3.5 h-3.5" /> Export Filtered CSV
                </button>
              </div>
            </div>
          </div>

          {/* Flat-Wise Table */}
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th onClick={() => { setSortBy("flatCode"); setSortOrder(sortOrder === "asc" ? "desc" : "asc"); }} className="cursor-pointer">
                      Flat &middot; Block
                    </th>
                    <th>Occupancy</th>
                    <th>Resident / Tenant</th>
                    <th onClick={() => { setSortBy("totalDue"); setSortOrder(sortOrder === "asc" ? "desc" : "asc"); }} className="cursor-pointer">
                      Monthly Rate
                    </th>
                    <th onClick={() => { setSortBy("totalPaid"); setSortOrder(sortOrder === "asc" ? "desc" : "asc"); }} className="cursor-pointer">
                      Paid
                    </th>
                    <th onClick={() => { setSortBy("closingBalance"); setSortOrder(sortOrder === "asc" ? "desc" : "asc"); }} className="cursor-pointer">
                      Outstanding Due
                    </th>
                    <th>Status</th>
                    <th>Latest Payment</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFlats.length > 0 ? (
                    filteredFlats.map((entry) => {
                      const hasBalance = entry.closingBalance > 0;
                      return (
                        <tr key={entry.flatId} className="hover:bg-surface-50 dark:hover:bg-surface-800/50">
                          <td>
                            <div>
                              <span className="font-bold text-surface-900 dark:text-white block text-sm">
                                {entry.flatCode}
                              </span>
                              <span className="text-[11px] text-surface-400">
                                Block {entry.blockName} &middot; Floor {entry.floor}
                              </span>
                            </div>
                          </td>
                          <td>
                            <span
                              className={`badge text-[10px] ${
                                entry.occupancyStatus === "OWNER_OCCUPIED"
                                  ? "badge-success"
                                  : entry.occupancyStatus === "RENTED"
                                  ? "badge-info"
                                  : "badge-neutral"
                              }`}
                            >
                              {entry.occupancyStatus === "OWNER_OCCUPIED" ? "Owner" : entry.occupancyStatus === "RENTED" ? "Rented" : "Vacant"}
                            </span>
                          </td>
                          <td>
                            <span className="text-xs font-medium text-surface-800 dark:text-surface-200 block truncate max-w-[140px]">
                              {entry.ownerName || entry.tenantName || "Unassigned"}
                            </span>
                          </td>
                          <td>
                            <span className="text-xs font-semibold text-surface-700 dark:text-surface-300">
                              {formatCurrency(entry.applicableRatePaise)}
                            </span>
                          </td>
                          <td>
                            <span className="text-xs font-medium text-accent-700 dark:text-accent-400">
                              {formatCurrency(entry.totalPaid)}
                            </span>
                          </td>
                          <td>
                            <span className={`text-xs font-bold ${hasBalance ? "text-red-600 dark:text-red-400" : "text-surface-400"}`}>
                              {formatCurrency(entry.closingBalance)}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`badge text-[10px] ${
                                entry.status === "Paid"
                                  ? "badge-success"
                                  : entry.status === "Partially Paid"
                                  ? "badge-warning"
                                  : entry.status === "Overdue"
                                  ? "badge-danger"
                                  : "badge-neutral"
                              }`}
                            >
                              {entry.status}
                            </span>
                          </td>
                          <td>
                            {entry.latestPayment ? (
                              <div className="text-[11px]">
                                <span className="font-medium text-surface-800 dark:text-surface-200 block">
                                  {new Date(entry.latestPayment.paymentDate).toLocaleDateString("en-IN")}
                                </span>
                                <span className="text-surface-400 font-mono">
                                  {entry.latestPayment.paymentMethod}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[11px] text-surface-400">No payment</span>
                            )}
                          </td>
                          <td>
                            <div className="flex items-center gap-1.5">
                              {isAdmin && hasBalance && (
                                <button
                                  onClick={() => handleOpenPayment(entry.flatId)}
                                  className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:text-primary-800 bg-primary-50 dark:bg-primary-950/50 px-2 py-1 rounded transition-colors"
                                  title="Record Payment"
                                >
                                  Collect
                                </button>
                              )}
                              <button
                                onClick={() => handleOpenDetails(entry.flatId)}
                                className="text-xs font-medium text-surface-600 dark:text-surface-400 hover:text-surface-900 dark:hover:text-white p-1 rounded hover:bg-surface-100 dark:hover:bg-surface-800"
                                title="View History & Bills"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={9} className="text-center py-12 text-surface-400">
                        <CreditCard className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="font-medium">No flat records matched the selected filters.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MONTH-WISE COLLECTION REPORT */}
      {activeTab === "report" && (
        <div className="space-y-6">
          <div className="card p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-surface-100 dark:border-surface-800">
              <div>
                <h3 className="font-bold text-surface-900 dark:text-white text-base">
                  Maintenance Collection Reconciliation Statement
                </h3>
                <p className="text-xs text-surface-500 dark:text-surface-400 mt-0.5">
                  Reconciles charges assessed, payments received, and block-wise collection status for {reportData.period}.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="month"
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                  className="input py-1 text-xs"
                />
                <button onClick={downloadCSV} className="btn btn-outline py-1 px-3 text-xs">
                  <Download className="w-3.5 h-3.5 mr-1" /> Export CSV
                </button>
                <button onClick={() => window.print()} className="btn btn-outline py-1 px-3 text-xs">
                  <Printer className="w-3.5 h-3.5 mr-1" /> Print Report
                </button>
              </div>
            </div>

            {/* Block Summaries Table */}
            <div className="overflow-x-auto mt-4">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Block</th>
                    <th>Flats</th>
                    <th>Assessed Dues</th>
                    <th>Realized Collection</th>
                    <th>Outstanding Dues</th>
                    <th>Fully Paid</th>
                    <th>Partial</th>
                    <th>Unpaid</th>
                    <th>Overdue</th>
                    <th>Efficiency</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.blockSummaries.map((b) => {
                    const efficiency = b.assessed > 0 ? ((b.collected / b.assessed) * 100).toFixed(1) : "0";
                    return (
                      <tr key={b.blockName}>
                        <td className="font-bold text-surface-900 dark:text-white">Block {b.blockName}</td>
                        <td className="font-semibold">{b.totalFlats}</td>
                        <td className="font-medium">{formatCurrency(b.assessed)}</td>
                        <td className="font-semibold text-accent-700 dark:text-accent-400">{formatCurrency(b.collected)}</td>
                        <td className="font-bold text-red-600 dark:text-red-400">{formatCurrency(b.outstanding)}</td>
                        <td><span className="badge badge-success text-xs">{b.paid}</span></td>
                        <td><span className="badge badge-warning text-xs">{b.partial}</span></td>
                        <td><span className="badge badge-neutral text-xs">{b.unpaid}</span></td>
                        <td><span className="badge badge-danger text-xs">{b.overdue}</span></td>
                        <td className="font-bold text-primary-700 dark:text-primary-400">{efficiency}%</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-surface-50 dark:bg-surface-800 font-bold border-t-2 border-surface-300 dark:border-surface-600">
                    <td>Society Total</td>
                    <td>192</td>
                    <td>{formatCurrency(reportData.totalAssessed)}</td>
                    <td className="text-accent-700 dark:text-accent-400">{formatCurrency(reportData.totalCollected)}</td>
                    <td className="text-red-600 dark:text-red-400">{formatCurrency(reportData.totalOutstanding)}</td>
                    <td>{reportData.blockSummaries.reduce((s, b) => s + b.paid, 0)}</td>
                    <td>{reportData.blockSummaries.reduce((s, b) => s + b.partial, 0)}</td>
                    <td>{reportData.blockSummaries.reduce((s, b) => s + b.unpaid, 0)}</td>
                    <td>{reportData.blockSummaries.reduce((s, b) => s + b.overdue, 0)}</td>
                    <td>
                      {reportData.totalAssessed > 0
                        ? ((reportData.totalCollected / reportData.totalAssessed) * 100).toFixed(1)
                        : "0"}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RATE CONFIGURATION */}
      {activeTab === "rates" && (
        <div className="card p-6 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-surface-100 dark:border-surface-800">
            <div>
              <h3 className="font-bold text-surface-900 dark:text-white text-lg">Active Maintenance Tariff Policy</h3>
              <p className="text-xs text-surface-500 dark:text-surface-400 mt-0.5">Approved maintenance rates applicable across all 192 flats</p>
            </div>
            {isSuperAdmin && (
              <button onClick={() => setShowRateModal(true)} className="btn btn-primary text-xs">
                <PlusCircle className="w-3.5 h-3.5 mr-1" /> Update Rates
              </button>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {rates.map((rate) => (
              <div key={rate.id} className="p-5 border border-surface-200 dark:border-surface-700 rounded-xl bg-surface-50 dark:bg-surface-800/40">
                <span className="badge text-xs mb-2">
                  {rate.occupancyType === "OWNER_OCCUPIED" ? "Owner-Occupied Flats" : "Rented / Tenanted Flats"}
                </span>
                <p className="text-3xl font-extrabold text-surface-900 dark:text-white mt-1">
                  {formatCurrency(rate.rateInPaise)}
                  <span className="text-sm font-normal text-surface-500"> / month</span>
                </p>
                <p className="text-xs text-surface-400 mt-2">
                  Effective since: {new Date(rate.effectiveFrom).toLocaleDateString("en-IN")}
                </p>
              </div>
            ))}
          </div>

          <div className="p-4 bg-primary-50 dark:bg-primary-950/40 border border-primary-100 dark:border-primary-900/50 rounded-lg text-xs text-primary-900 dark:text-primary-300 space-y-1">
            <p><strong>Vacant Flat Policy:</strong> Vacant flats are billed at the Owner-Occupied rate of ₹3,000/month per general body resolution.</p>
            <p><strong>Overpayment Policy:</strong> Any surplus amount paid beyond outstanding dues is held as an advance credit towards the subsequent billing period.</p>
          </div>
        </div>
      )}

      {/* MODAL 1: RECORD MAINTENANCE PAYMENT (PREFILLED & MULTI-MONTH) */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="card max-w-lg w-full p-6 animate-scaleIn bg-white dark:bg-[#111827] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100 dark:border-surface-800">
              <h3 className="font-bold text-surface-900 dark:text-white text-lg">Record Maintenance Payment</h3>
              <button onClick={() => setShowPaymentModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 pt-4">
              {/* Select Flat */}
              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">Select Flat</label>
                <select
                  value={paymentForm.flatId}
                  onChange={(e) => handleSelectFlatInModal(e.target.value)}
                  className="input w-full"
                >
                  <option value="">-- Choose Flat --</option>
                  {flats.map((f) => (
                    <option key={f.id} value={f.id}>
                      Flat {f.flatCode} (Block {f.block.name} - Floor {f.floor !== null ? f.floor : "1"}) &middot; {f.ownerName || "Resident"}
                    </option>
                  ))}
                </select>
              </div>

              {/* Prefill Preview Card */}
              {prefillLoading ? (
                <div className="p-4 rounded-lg bg-surface-50 dark:bg-surface-800 text-center text-xs text-surface-400">
                  Loading flat information &amp; outstanding bills...
                </div>
              ) : prefillData && prefillData.flat ? (
                <div className="p-4 rounded-xl border border-primary-200 dark:border-primary-900 bg-primary-50/50 dark:bg-primary-950/30 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-surface-600 dark:text-surface-400">Flat &middot; Block:</span>
                    <span className="font-bold text-surface-900 dark:text-white">
                      Flat {prefillData.flat.flatCode} (Block {prefillData.flat.blockName}, Floor {prefillData.flat.floor})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-surface-600 dark:text-surface-400">Registered Occupancy:</span>
                    <span className="font-semibold text-surface-900 dark:text-white">
                      {prefillData.flat.occupancyStatus === "OWNER_OCCUPIED" ? "Owner-Occupied" : "Rented"} ({prefillData.flat.ownerName || "Resident"})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-surface-600 dark:text-surface-400">Applicable Monthly Rate:</span>
                    <span className="font-bold text-primary-700 dark:text-primary-300">
                      {formatCurrency(prefillData.monthlyRatePaise)}/mo
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-primary-200/50 dark:border-primary-900/50 pt-2">
                    <span className="font-semibold text-surface-700 dark:text-surface-300">Total Outstanding Arrears:</span>
                    <span className="font-extrabold text-red-600 dark:text-red-400">
                      {formatCurrency(prefillData.totalOutstandingPaise)}
                    </span>
                  </div>
                </div>
              ) : null}

              {/* Payment Details */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">Amount (₹ INR)</label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 text-surface-400 absolute left-3 top-2.5" />
                    <input
                      type="number"
                      placeholder="3000"
                      value={paymentForm.amount}
                      onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                      required
                      min="1"
                      className="input pl-9 w-full"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">Payment Method</label>
                  <select
                    value={paymentForm.paymentMethod}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
                    className="input w-full"
                  >
                    <option value="UPI">UPI / QR Code</option>
                    <option value="NEFT_RTGS">Bank Transfer (NEFT/RTGS)</option>
                    <option value="CHEQUE">Bank Cheque</option>
                    <option value="CASH">Cash in Hand</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">Transaction Ref / Cheque #</label>
                  <input
                    type="text"
                    placeholder="e.g. UPI Ref / Cheque No"
                    value={paymentForm.transactionRef}
                    onChange={(e) => setPaymentForm({ ...paymentForm, transactionRef: e.target.value })}
                    className="input w-full"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">Payment Date</label>
                  <input
                    type="date"
                    value={paymentForm.paymentDate}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paymentDate: e.target.value })}
                    className="input w-full"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">Remarks (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. October 2026 maintenance cleared"
                  value={paymentForm.remarks}
                  onChange={(e) => setPaymentForm({ ...paymentForm, remarks: e.target.value })}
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

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100 dark:border-surface-800">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="btn btn-ghost text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!paymentForm.flatId || !paymentForm.amount || parseFloat(paymentForm.amount) <= 0) {
                      alert("Please select a flat and valid positive amount.");
                      return;
                    }
                    setShowConfirmModal(true);
                  }}
                  className="btn btn-primary text-xs"
                >
                  Review Confirmation &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION SUMMARY MODAL BEFORE SAVING */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn bg-white dark:bg-[#111827]">
            <h3 className="font-bold text-surface-900 dark:text-white text-lg pb-3 border-b border-surface-100 dark:border-surface-800">
              Confirm Maintenance Payment
            </h3>

            <div className="py-4 space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-surface-500">Target Flat:</span>
                <span className="font-bold text-surface-900 dark:text-white">{prefillData?.flat?.flatCode || paymentForm.flatId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-surface-500">Resident / Payee:</span>
                <span className="font-semibold text-surface-800 dark:text-surface-200">{prefillData?.flat?.ownerName || "Resident"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-surface-500">Payment Amount:</span>
                <span className="text-base font-extrabold text-accent-700 dark:text-accent-400">
                  ₹{parseFloat(paymentForm.amount || "0").toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-surface-500">Payment Mode:</span>
                <span className="font-semibold">{paymentForm.paymentMethod}</span>
              </div>
              {paymentForm.transactionRef && (
                <div className="flex justify-between">
                  <span className="text-surface-500">Reference:</span>
                  <span className="font-mono">{paymentForm.transactionRef}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-surface-500">Effective Date:</span>
                <span>{paymentForm.paymentDate}</span>
              </div>
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-lg text-amber-800 dark:text-amber-300 font-medium text-[11px]">
                Upon confirmation, this transaction will atomically update the flat&apos;s ledger balance, allocate funds to pending bills, credit the General Operating Fund, and issue an official receipt.
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-surface-100 dark:border-surface-800">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="btn btn-ghost text-xs"
                disabled={isSubmitting}
              >
                Go Back &amp; Edit
              </button>
              <button
                onClick={handleExecutePayment}
                disabled={isSubmitting}
                className="btn btn-primary text-xs"
              >
                {isSubmitting ? "Persisting to Database..." : "Confirm & Save Payment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER / MODAL: VIEW FLAT DETAILS & COMPLETE PAYMENT HISTORY */}
      {showDetailDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#111827] w-full max-w-xl h-full shadow-2xl p-6 overflow-y-auto animate-slideInRight">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100 dark:border-surface-800">
              <div>
                <h3 className="font-bold text-surface-900 dark:text-white text-lg">
                  Flat {flatDetailData?.flat?.flatCode} Financial Profile
                </h3>
                <p className="text-xs text-surface-500 dark:text-surface-400">
                  Block {flatDetailData?.flat?.blockName} &middot; Floor {flatDetailData?.flat?.floor}
                </p>
              </div>
              <button onClick={() => setShowDetailDrawer(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {flatDetailLoading ? (
              <div className="py-24 text-center text-surface-400 text-sm">
                Loading complete flat financial profile...
              </div>
            ) : flatDetailData ? (
              <div className="py-4 space-y-6">
                {/* Outstanding Card */}
                <div className="p-4 rounded-xl bg-surface-50 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 flex justify-between items-center">
                  <div>
                    <span className="text-xs text-surface-500 uppercase font-semibold">Current Balance Due</span>
                    <p className="text-2xl font-black text-red-600 dark:text-red-400">
                      {formatCurrency(flatDetailData.summary?.closingOutstandingPaise || 0)}
                    </p>
                  </div>
                  <div className="text-right text-xs text-surface-500">
                    <p>Total Assessed: {formatCurrency(flatDetailData.summary?.totalDuePaise || 0)}</p>
                    <p className="text-accent-600">Total Paid: {formatCurrency(flatDetailData.summary?.totalPaidPaise || 0)}</p>
                  </div>
                </div>

                {/* Resident Details */}
                <div className="p-4 border border-surface-200 dark:border-surface-700 rounded-lg space-y-2 text-xs">
                  <span className="font-bold text-surface-800 dark:text-surface-200 uppercase tracking-wider block">Resident Info</span>
                  <div className="flex justify-between">
                    <span className="text-surface-500">Owner Name:</span>
                    <span className="font-medium text-surface-900 dark:text-white">{flatDetailData.flat.ownerName || "Not registered"}</span>
                  </div>
                  {flatDetailData.flat.ownerPhone && (
                    <div className="flex justify-between">
                      <span className="text-surface-500">Contact:</span>
                      <span>{flatDetailData.flat.ownerPhone}</span>
                    </div>
                  )}
                  {flatDetailData.flat.tenantName && (
                    <div className="flex justify-between border-t border-surface-100 dark:border-surface-700 pt-1">
                      <span className="text-surface-500">Tenant:</span>
                      <span className="font-medium text-surface-900 dark:text-white">{flatDetailData.flat.tenantName} ({flatDetailData.flat.tenantPhone})</span>
                    </div>
                  )}
                </div>

                {/* Monthly Bills Ledger */}
                <div>
                  <h4 className="font-bold text-surface-900 dark:text-white text-sm mb-2">Generated Monthly Bills</h4>
                  <div className="overflow-x-auto border border-surface-200 dark:border-surface-700 rounded-lg">
                    <table className="data-table text-xs">
                      <thead>
                        <tr>
                          <th>Period</th>
                          <th>Current Charge</th>
                          <th>Arrears</th>
                          <th>Total Due</th>
                          <th>Paid</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {flatDetailData.bills?.map((b: any) => (
                          <tr key={b.id}>
                            <td className="font-semibold">{b.billingPeriod}</td>
                            <td>{formatCurrency(b.currentCharge)}</td>
                            <td>{formatCurrency(b.openingBalance)}</td>
                            <td className="font-bold text-surface-900 dark:text-white">{formatCurrency(b.totalDue)}</td>
                            <td className="text-accent-600">{formatCurrency(b.totalPaid)}</td>
                            <td>
                              <span className={`badge text-[10px] ${b.paymentStatus === "PAID" ? "badge-success" : b.isOverdue ? "badge-danger" : "badge-neutral"}`}>
                                {b.paymentStatus}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Direct Payment Receipts History */}
                <div>
                  <h4 className="font-bold text-surface-900 dark:text-white text-sm mb-2">Payment Receipts Issued</h4>
                  <div className="space-y-2">
                    {flatDetailData.payments && flatDetailData.payments.length > 0 ? (
                      flatDetailData.payments.map((p: any) => (
                        <div key={p.id} className="p-3 border border-surface-200 dark:border-surface-700 rounded-lg flex items-center justify-between text-xs">
                          <div>
                            <span className="font-mono font-bold text-primary-700 dark:text-primary-400 block">{p.receiptNumber}</span>
                            <span className="text-surface-400">
                              {new Date(p.paymentDate).toLocaleDateString("en-IN")} &middot; {p.paymentMethod} {p.transactionRef && `(${p.transactionRef})`}
                            </span>
                          </div>
                          <span className="font-bold text-accent-700 dark:text-accent-400 text-sm">{formatCurrency(p.amount)}</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-surface-400 italic">No payments recorded for this flat yet.</p>
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* MODAL: OFFICIAL PRINTABLE RECEIPT */}
      {showReceiptModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="card max-w-lg w-full p-8 animate-scaleIn bg-white dark:bg-white text-surface-900 border-2 border-primary-300">
            <div className="flex justify-between items-start border-b-2 border-surface-900 pb-4">
              <div>
                <h2 className="text-xl font-bold text-surface-900 uppercase tracking-tight">Shagun Saral 207</h2>
                <p className="text-xs text-surface-600">Opp. City Centre, Gandhinagar, Gujarat 382010</p>
                <p className="text-[11px] text-surface-500 font-mono">Reg. No: GUJ/GNR/SOC/2021/207</p>
              </div>
              <div className="text-right">
                <span className="badge badge-success font-mono font-bold text-xs">{showReceiptModal.receiptNumber}</span>
                <p className="text-xs text-surface-500 mt-1">
                  Date: {new Date(showReceiptModal.paymentDate).toLocaleDateString("en-IN")}
                </p>
              </div>
            </div>

            <div className="py-6 space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-surface-500">Received With Thanks From:</span>
                <span className="font-bold text-surface-900">
                  Flat {showReceiptModal.flat.flatCode} (Block {showReceiptModal.flat.block?.name || ""})
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-surface-500">Payment Mode:</span>
                <span className="font-semibold text-surface-800">{showReceiptModal.paymentMethod}</span>
              </div>
              {showReceiptModal.transactionRef && (
                <div className="flex justify-between text-sm">
                  <span className="text-surface-500">Transaction Reference:</span>
                  <span className="font-mono text-xs text-surface-800">{showReceiptModal.transactionRef}</span>
                </div>
              )}
              <div className="p-4 bg-surface-50 rounded-lg flex justify-between items-center border border-surface-200">
                <span className="font-semibold text-surface-700">Amount Received:</span>
                <span className="text-2xl font-black text-primary-700">{formatCurrency(showReceiptModal.amount)}</span>
              </div>
            </div>

            <div className="pt-6 border-t border-dashed border-surface-300 flex justify-between items-end">
              <div className="text-xs text-surface-400">
                <p>Official Society Maintenance Receipt.</p>
                <p>Computer-generated receipt &middot; No physical signature required.</p>
              </div>
              <div className="text-center">
                <div className="h-10 w-28 border-b border-surface-400 mb-1" />
                <span className="text-[11px] font-semibold text-surface-600">Hon. Treasurer</span>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6 print:hidden">
              <button onClick={() => window.print()} className="btn btn-outline text-xs">
                <Printer className="w-4 h-4 mr-1.5" /> Print Receipt
              </button>
              <button onClick={() => setShowReceiptModal(null)} className="btn btn-primary text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: GENERATE INVOICES */}
      {showGenerateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100 dark:border-surface-800">
              <h3 className="font-bold text-surface-900 dark:text-white text-lg">Generate Monthly Bills</h3>
              <button onClick={() => setShowGenerateModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSubmitting(true);
                const formData = new FormData(e.currentTarget);
                const res = await generateMonthlyBills(formData);
                setIsSubmitting(false);
                if (res.error) {
                  alert(res.error);
                } else {
                  alert(res.message);
                  setShowGenerateModal(false);
                }
              }}
              className="space-y-4 pt-4"
            >
              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">Billing Month</label>
                <input type="month" name="billingPeriod" defaultValue={selectedPeriod} required className="input w-full" />
                <p className="text-[11px] text-surface-400 mt-1">Invoices will be calculated for all 192 flats factoring in arrears.</p>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">Payment Due Date</label>
                <input
                  type="date"
                  name="dueDate"
                  defaultValue={new Date(new Date().getFullYear(), new Date().getMonth() + 1, 15).toISOString().split("T")[0]}
                  required
                  className="input w-full"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100 dark:border-surface-800">
                <button type="button" onClick={() => setShowGenerateModal(false)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="btn btn-primary text-xs">
                  {isSubmitting ? "Generating..." : "Generate 192 Bills"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: UPDATE RATES */}
      {showRateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100 dark:border-surface-800">
              <h3 className="font-bold text-surface-900 dark:text-white text-lg">Update Maintenance Tariff</h3>
              <button onClick={() => setShowRateModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSubmitting(true);
                const formData = new FormData(e.currentTarget);
                const res = await updateMaintenanceRate(formData);
                setIsSubmitting(false);
                if (res.error) alert(res.error);
                else {
                  alert(res.message);
                  setShowRateModal(false);
                }
              }}
              className="space-y-4 pt-4"
            >
              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">Occupancy Classification</label>
                <select name="occupancyType" required className="input w-full">
                  <option value="OWNER_OCCUPIED">Owner-Occupied Flat</option>
                  <option value="RENTED">Rented Flat</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">Monthly Rate (₹ INR)</label>
                <input type="number" name="rate" placeholder="3000" required min="1" className="input w-full" />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">Effective Date</label>
                <input type="date" name="effectiveFrom" defaultValue={new Date().toISOString().split("T")[0]} required className="input w-full" />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100 dark:border-surface-800">
                <button type="button" onClick={() => setShowRateModal(false)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="btn btn-primary text-xs">
                  {isSubmitting ? "Updating..." : "Save Rate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
