"use client";

import { useState, useMemo } from "react";
import { formatCurrency, paiseToRupees } from "@/lib/utils";
import {
  generateMonthlyBills,
  recordMaintenancePayment,
  updateMaintenanceRate,
  getFlatPaymentPrefill,
  getFlatFinancialProfile,
  getDetailedFinancialStatement,
  waivePenalty,
  reversePayment,
  recordBillAdjustment,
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
  ShieldCheck,
  Settings,
  Percent,
} from "lucide-react";

interface MaintenanceClientProps {
  bills: any[];
  payments: any[];
  rates: any[];
  flats: any[];
  userRole: string;
  currentPeriod: string;
  settings?: Record<string, string>;
}

export default function MaintenanceClient({
  bills,
  payments,
  rates,
  flats,
  userRole,
  currentPeriod,
  settings = {},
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

  // Penalty Waiver State
  const [showWaiveModal, setShowWaiveModal] = useState(false);
  const [selectedPenaltyForWaiver, setSelectedPenaltyForWaiver] = useState<any | null>(null);
  const [waiveReason, setWaiveReason] = useState("");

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

  // Section 6: Comprehensive Financial Statement State
  const [showStatementModal, setShowStatementModal] = useState(false);
  const [statementLoading, setStatementLoading] = useState(false);
  const [statementData, setStatementData] = useState<any | null>(null);
  const [statementFY, setStatementFY] = useState<string>("ALL");
  const [statementFlatId, setStatementFlatId] = useState<string>("");

  // Section 2: Payment Reversal State
  const [showReversePaymentModal, setShowReversePaymentModal] = useState(false);
  const [paymentToReverse, setPaymentToReverse] = useState<any | null>(null);
  const [reversalReason, setReversalReason] = useState("");
  const [isReversing, setIsReversing] = useState(false);

  // Section 2 & 6: Bill Adjustment State
  const [showAdjustmentModal, setShowAdjustmentModal] = useState(false);
  const [billToAdjust, setBillToAdjust] = useState<any | null>(null);
  const [adjustmentType, setAdjustmentType] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [adjustmentAmount, setAdjustmentAmount] = useState<string>("");
  const [adjustmentReason, setAdjustmentReason] = useState<string>("");
  const [isAdjusting, setIsAdjusting] = useState(false);

  const isAdmin = userRole === "SUPER_ADMIN" || userRole === "COMMITTEE_MEMBER";
  const isSuperAdmin = userRole === "SUPER_ADMIN";

  // Society Confirmed Settings
  const dueDay = parseInt(settings.billing_due_day || "10", 10);
  const graceDays = parseInt(settings.billing_grace_period_days || "0", 10);
  const penaltyEnabled = settings.late_penalty_enabled === "true";
  const penaltyAmountPaise = parseInt(settings.late_penalty_amount_paise || "10000", 10);
  const penaltyFrequency = settings.late_penalty_frequency || "ONCE_PER_BILL";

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

      // Penalties segregation
      const penalties = bill?.penalties || [];
      const activePenalties = penalties.filter((p: any) => p.status === "OUTSTANDING");
      const penaltyDue = activePenalties.reduce((sum: number, p: any) => sum + p.amountPaise, 0);
      const principalDue = Math.max(0, closingBalance - penaltyDue);

      // Status determination: Distinguish "Unpaid" vs "Overdue" factoring in configured grace period
      let status: "Paid" | "Partially Paid" | "Unpaid" | "Overdue" | "Not Generated" = "Not Generated";
      if (bill) {
        if (bill.paymentStatus === "PAID" || closingBalance === 0) {
          status = "Paid";
        } else if (bill.totalPaid > 0) {
          status = "Partially Paid";
        } else {
          const dueDate = new Date(bill.dueDate);
          const graceThreshold = new Date(dueDate.getTime() + graceDays * 86400000);
          const isPastDue = new Date() > graceThreshold;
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
        principalDue,
        penaltyDue,
        penalties,
        dueDate: bill ? bill.dueDate : null,
        status,
        latestPayment,
      };
    });
  }, [flats, bills, payments, selectedPeriod, ownerRatePaise, rentedRatePaise, graceDays]);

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
    const totalPrincipalOutstandingPaise = filteredFlats.reduce((sum, f) => sum + (f.principalDue || 0), 0);
    const totalPenaltiesOutstandingPaise = filteredFlats.reduce((sum, f) => sum + (f.penaltyDue || 0), 0);

    const paidCount = filteredFlats.filter((f) => f.status === "Paid").length;
    const partialCount = filteredFlats.filter((f) => f.status === "Partially Paid").length;
    const unpaidCount = filteredFlats.filter((f) => f.status === "Unpaid").length;
    const overdueCount = filteredFlats.filter((f) => f.status === "Overdue").length;

    return {
      totalFlats,
      totalAssessedPaise,
      totalCollectedPaise,
      totalOutstandingPaise,
      totalPrincipalOutstandingPaise,
      totalPenaltiesOutstandingPaise,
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

  // Handle Penalty Waiver Submit
  async function handleWaivePenalty(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPenaltyForWaiver || !waiveReason.trim()) {
      alert("A written justification reason is mandatory to waive a penalty.");
      return;
    }
    setIsSubmitting(true);
    const formData = new FormData();
    formData.append("penaltyId", selectedPenaltyForWaiver.id);
    formData.append("waivedReason", waiveReason.trim());

    const res = await waivePenalty(formData);
    setIsSubmitting(false);

    if (res.error) {
      alert(res.error);
    } else {
      alert(res.message);
      setShowWaiveModal(false);
      setSelectedPenaltyForWaiver(null);
      setWaiveReason("");
      if (flatDetailData?.flat?.id) {
        handleOpenDetails(flatDetailData.flat.id);
      }
    }
  }

  // Section 6: Open Detailed Financial Profile & Statement
  async function handleOpenStatement(flatId: string, fy: string = "ALL") {
    setStatementFlatId(flatId);
    setStatementFY(fy);
    setStatementLoading(true);
    setShowStatementModal(true);
    const res = await getDetailedFinancialStatement(flatId, fy);
    setStatementLoading(false);
    if (res.error) {
      alert(res.error);
    } else {
      setStatementData(res);
    }
  }

  async function handleStatementFYChange(newFY: string) {
    if (!statementFlatId) return;
    setStatementFY(newFY);
    setStatementLoading(true);
    const res = await getDetailedFinancialStatement(statementFlatId, newFY);
    setStatementLoading(false);
    if (res.error) {
      alert(res.error);
    } else {
      setStatementData(res);
    }
  }

  // Section 2: Reversing a Mistaken Payment
  async function handleExecutePaymentReversal(e: React.FormEvent) {
    e.preventDefault();
    if (!paymentToReverse || !reversalReason.trim() || reversalReason.trim().length < 5) {
      alert("A mandatory written justification (minimum 5 characters) is required to reverse a payment.");
      return;
    }
    setIsReversing(true);
    const formData = new FormData();
    formData.append("paymentId", paymentToReverse.id);
    formData.append("reversalReason", reversalReason.trim());

    const res = await reversePayment(formData);
    setIsReversing(false);
    if (res.error) {
      alert(res.error);
    } else {
      alert(res.message);
      setShowReversePaymentModal(false);
      setPaymentToReverse(null);
      setReversalReason("");
      if (statementFlatId) {
        handleOpenStatement(statementFlatId, statementFY);
      }
    }
  }

  // Section 2 & 6: Authorized Adjustment
  async function handleExecuteAdjustment(e: React.FormEvent) {
    e.preventDefault();
    if (
      !billToAdjust ||
      !adjustmentAmount ||
      parseFloat(adjustmentAmount) <= 0 ||
      !adjustmentReason.trim() ||
      adjustmentReason.trim().length < 5
    ) {
      alert("Valid amount and mandatory written justification (min 5 chars) required.");
      return;
    }
    setIsAdjusting(true);
    const formData = new FormData();
    formData.append("billId", billToAdjust.id);
    formData.append("adjustmentRupees", adjustmentAmount);
    formData.append("adjustmentType", adjustmentType);
    formData.append("reason", adjustmentReason.trim());

    const res = await recordBillAdjustment(formData);
    setIsAdjusting(false);
    if (res.error) {
      alert(res.error);
    } else {
      alert(res.message);
      setShowAdjustmentModal(false);
      setBillToAdjust(null);
      setAdjustmentAmount("");
      setAdjustmentReason("");
      if (statementFlatId) {
        handleOpenStatement(statementFlatId, statementFY);
      }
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

      {/* Society Policy Notice & Due Date Status */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-gradient-to-r from-primary-50 via-surface-50 to-amber-50 dark:from-primary-950/40 dark:via-surface-900/60 dark:to-amber-950/30 border border-primary-200/80 dark:border-primary-800/50 rounded-xl text-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-600 text-white flex flex-col items-center justify-center font-bold shadow-xs">
            <span className="text-[10px] uppercase tracking-wider leading-none">Due</span>
            <span className="text-sm leading-none mt-0.5">{dueDay}th</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-surface-900 dark:text-white text-sm">
                Maintenance Due Date: {dueDay}th of Each Month
              </span>
              <span className="badge badge-primary text-[10px]">Society Policy</span>
            </div>
            <p className="text-surface-600 dark:text-surface-400 mt-0.5">
              Grace Period: <span className="font-semibold text-surface-800 dark:text-surface-200">{graceDays > 0 ? `${graceDays} calendar days` : "0 days (Strict due date)"}</span> &middot;
              Late Penalty: <span className="font-semibold text-surface-800 dark:text-surface-200">{penaltyEnabled ? `₹${penaltyAmountPaise / 100} (${penaltyFrequency === "ONCE_PER_BILL" ? "Once per overdue bill" : "Recurring monthly"})` : "Disabled (Pending formal committee confirmation)"}</span>
            </p>
          </div>
        </div>
        {isAdmin && (
          <a
            href="/dashboard/admin/settings"
            className="btn btn-outline py-1.5 px-3 text-xs flex items-center gap-1.5"
          >
            <Settings className="w-3.5 h-3.5" /> Modify Billing Policies &rarr;
          </a>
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
          <p className="text-xs text-surface-400 mt-1">Within {graceDays > 0 ? `${graceDays}-day grace period` : "due period"}</p>
        </div>

        <div className="card p-5 border-l-4 border-l-indigo-600 bg-white dark:bg-[#111827]">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider">
              Financial Profile &amp; Arrears
            </span>
            <AlertTriangle className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="text-2xl font-extrabold text-red-600 dark:text-red-400">
            {formatCurrency(summaryMetrics.totalOutstandingPaise)}
          </p>
          <div className="mt-1 text-[11px] space-y-0.5">
            <p className="text-surface-500 dark:text-surface-400">
              Principal: <span className="font-semibold text-surface-700 dark:text-surface-300">{formatCurrency(summaryMetrics.totalPrincipalOutstandingPaise)}</span>
              {summaryMetrics.totalPenaltiesOutstandingPaise > 0 && (
                <span className="ml-2 text-amber-600 dark:text-amber-400">
                  Penalty: <span className="font-bold">{formatCurrency(summaryMetrics.totalPenaltiesOutstandingPaise)}</span>
                </span>
              )}
            </p>
            <p className="text-red-500 font-medium">
              {summaryMetrics.overdueCount} Overdue Flats &middot; {summaryMetrics.unpaidCount} Unpaid
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-surface-100 dark:border-surface-800 flex items-center justify-between">
            <span className="text-[11px] text-surface-400">Comprehensive Statement</span>
            <button
              type="button"
              onClick={() => handleOpenStatement(flats[0]?.id || "")}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              View Financial Details &rarr;
            </button>
          </div>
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
                            <div>
                              <span className={`text-xs font-bold ${hasBalance ? "text-red-600 dark:text-red-400" : "text-surface-400"}`}>
                                {formatCurrency(entry.closingBalance)}
                              </span>
                              {entry.penaltyDue > 0 && (
                                <span className="block text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                                  +{formatCurrency(entry.penaltyDue)} penalty
                                </span>
                              )}
                            </div>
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
                              <button
                                onClick={() => handleOpenStatement(entry.flatId)}
                                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-900 dark:hover:text-white p-1 rounded hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                                title="View Comprehensive Financial Profile & Statement"
                              >
                                <FileText className="w-4 h-4" />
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
                  <div className="flex justify-between">
                    <span className="text-surface-600 dark:text-surface-400">Maintenance Due Date:</span>
                    <span className="font-semibold text-primary-700 dark:text-primary-300">
                      {dueDay}th of each month
                    </span>
                  </div>
                  {prefillData.penaltyDuePaise > 0 && (
                    <div className="flex justify-between text-amber-700 dark:text-amber-400">
                      <span>Overdue Late Penalty Due:</span>
                      <span className="font-bold">{formatCurrency(prefillData.penaltyDuePaise)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-primary-200/50 dark:border-primary-900/50 pt-2">
                    <span className="font-semibold text-surface-700 dark:text-surface-300">Total Outstanding Balance:</span>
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
                {/* Outstanding Card with Principal & Penalty Segregation */}
                <div className="p-4 rounded-xl bg-surface-50 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 space-y-2">
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-xs text-surface-500 uppercase font-semibold">Total Closing Balance</span>
                      <p className="text-2xl font-black text-red-600 dark:text-red-400">
                        {formatCurrency(flatDetailData.summary?.closingOutstandingPaise || 0)}
                      </p>
                    </div>
                    <div className="text-right text-xs space-y-1">
                      <p className="text-surface-700 dark:text-surface-200">
                        Principal Due: <span className="font-bold">{formatCurrency(flatDetailData.summary?.principalDuePaise || 0)}</span>
                      </p>
                      <p className="text-amber-600 dark:text-amber-400">
                        Late Penalty: <span className="font-bold">{formatCurrency(flatDetailData.summary?.totalPenaltiesPaise || 0)}</span>
                      </p>
                      {(flatDetailData.summary?.totalPenaltiesWaivedPaise || 0) > 0 && (
                        <p className="text-accent-600 dark:text-accent-400 text-[11px]">
                          Waived: {formatCurrency(flatDetailData.summary?.totalPenaltiesWaivedPaise || 0)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-[11px] text-surface-400 border-t border-surface-200 dark:border-surface-700 pt-2 flex justify-between">
                    <span>Total Assessed: {formatCurrency(flatDetailData.summary?.totalDuePaise || 0)}</span>
                    <span className="text-accent-600 font-semibold">Total Paid: {formatCurrency(flatDetailData.summary?.totalPaidPaise || 0)}</span>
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
                          <th>Due Date</th>
                          <th>Charge</th>
                          <th>Total Due</th>
                          <th>Paid</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {flatDetailData.bills?.map((b: any) => (
                          <tr key={b.id}>
                            <td className="font-semibold">{b.billingPeriod}</td>
                            <td className="text-surface-500">{new Date(b.dueDate).toLocaleDateString("en-IN")}</td>
                            <td>{formatCurrency(b.currentCharge)}</td>
                            <td className="font-bold text-surface-900 dark:text-white">
                              {formatCurrency(b.totalDue)}
                              {b.penaltyDue > 0 && (
                                <span className="block text-[10px] text-amber-600 font-normal">
                                  (+{formatCurrency(b.penaltyDue)} penalty)
                                </span>
                              )}
                            </td>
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

                {/* Late-Payment Penalties & Waivers Ledger */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-bold text-surface-900 dark:text-white text-sm">Late-Payment Penalties &amp; Adjustments</h4>
                    <span className="text-[11px] text-surface-500">Policy: ₹{penaltyAmountPaise / 100} / charge</span>
                  </div>
                  {flatDetailData.bills?.some((b: any) => b.penalties && b.penalties.length > 0) ? (
                    <div className="space-y-2">
                      {flatDetailData.bills.flatMap((b: any) =>
                        (b.penalties || []).map((p: any) => (
                          <div key={p.id} className="p-3 border border-surface-200 dark:border-surface-700 rounded-lg flex items-center justify-between text-xs bg-surface-50/50 dark:bg-surface-800/40">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-surface-900 dark:text-white">Bill {b.billingPeriod}</span>
                                <span className={`badge text-[10px] ${p.status === "OUTSTANDING" ? "badge-danger" : p.status === "WAIVED" ? "badge-neutral" : "badge-success"}`}>
                                  {p.status}
                                </span>
                              </div>
                              <p className="text-[11px] text-surface-500 mt-0.5">
                                Applied: {new Date(p.appliedDate).toLocaleDateString("en-IN")} &middot; {p.policyVersion}
                              </p>
                              {p.status === "WAIVED" && (
                                <p className="text-[11px] text-accent-700 dark:text-accent-400 mt-1 italic">
                                  Waived: &ldquo;{p.waivedReason}&rdquo; (Recorded in audit trail)
                                </p>
                              )}
                            </div>
                            <div className="text-right">
                              <span className="font-bold text-red-600 dark:text-red-400 block">{formatCurrency(p.amountPaise)}</span>
                              {isAdmin && p.status === "OUTSTANDING" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedPenaltyForWaiver(p);
                                    setWaiveReason("");
                                    setShowWaiveModal(true);
                                  }}
                                  className="mt-1 text-[11px] text-primary-600 dark:text-primary-400 hover:underline font-semibold"
                                >
                                  Waive Penalty &rarr;
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-surface-400 italic">No late penalties applied to this flat.</p>
                  )}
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
                  defaultValue={`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(dueDay).padStart(2, "0")}`}
                  required
                  className="input w-full"
                />
                <p className="text-[11px] text-primary-600 dark:text-primary-400 mt-1 font-medium">
                  Maintenance is due on the {dueDay}th of each month per confirmed society policy.
                </p>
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

      {/* MODAL: WAIVE LATE PENALTY (MANDATORY WRITTEN JUSTIFICATION) */}
      {showWaiveModal && selectedPenaltyForWaiver && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100 dark:border-surface-800">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary-600" />
                <h3 className="font-bold text-surface-900 dark:text-white text-base">Waive Late-Payment Penalty</h3>
              </div>
              <button onClick={() => setShowWaiveModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleWaivePenalty} className="space-y-4 pt-4">
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-lg text-xs text-amber-800 dark:text-amber-300 space-y-1">
                <p><strong>Penalty Amount:</strong> {formatCurrency(selectedPenaltyForWaiver.amountPaise)}</p>
                <p><strong>Policy Applied:</strong> {selectedPenaltyForWaiver.policyVersion}</p>
                <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80">
                  Society financial rules require a documented written justification for all fee waivers. This action will be permanently recorded in the society audit trail.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                  Mandatory Written Justification / Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={waiveReason}
                  onChange={(e) => setWaiveReason(e.target.value)}
                  placeholder="e.g. Bank technical outage documented with resident; verified by Hon. Treasurer."
                  required
                  rows={3}
                  className="input w-full text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100 dark:border-surface-800">
                <button
                  type="button"
                  onClick={() => setShowWaiveModal(false)}
                  className="btn btn-ghost text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !waiveReason.trim()}
                  className="btn btn-primary text-xs"
                >
                  {isSubmitting ? "Recording Waiver..." : "Confirm Penalty Waiver"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SECTION 6: COMPREHENSIVE FINANCIAL PROFILE & MONTH-WISE STATEMENT DIALOG */}
      {showStatementModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto">
          <div className="card max-w-6xl w-full max-h-[92vh] overflow-y-auto p-6 sm:p-8 animate-scaleIn bg-white dark:bg-[#111827] border border-surface-200 dark:border-surface-700 shadow-2xl">
            {/* Modal Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-surface-200 dark:border-surface-700">
              <div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-surface-900 dark:text-white">
                      Flat Financial Profile &amp; Monthly Statement
                    </h3>
                    <p className="text-xs text-surface-500 dark:text-surface-400">
                      Reconciled month-by-month accounting ledger, payment history, and overdue status.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {/* Flat Switcher Dropdown (for Committee) */}
                {isAdmin && (
                  <select
                    value={statementFlatId}
                    onChange={(e) => handleOpenStatement(e.target.value, statementFY)}
                    className="input py-1.5 px-3 text-xs font-semibold"
                  >
                    {flats.map((f) => (
                      <option key={f.id} value={f.id}>
                        Flat {f.flatCode} ({f.block?.name || ""})
                      </option>
                    ))}
                  </select>
                )}

                {/* Financial Year Filter */}
                <select
                  value={statementFY}
                  onChange={(e) => handleStatementFYChange(e.target.value)}
                  className="input py-1.5 px-3 text-xs font-semibold bg-surface-50 dark:bg-surface-800"
                >
                  <option value="ALL">All Periods (Complete History)</option>
                  <option value="2026-27">FY 2026-27</option>
                  <option value="2025-26">FY 2025-26</option>
                </select>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn btn-outline py-1.5 px-3 text-xs flex items-center gap-1.5"
                  title="Print official statement"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowStatementModal(false)}
                  className="p-1.5 rounded-lg text-surface-400 hover:text-surface-700 dark:hover:text-surface-200 hover:bg-surface-100 dark:hover:bg-surface-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {statementLoading ? (
              <div className="py-32 text-center text-surface-400">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-indigo-500 border-t-transparent mb-3" />
                <p className="text-sm font-medium">Loading reconciled statement &amp; financial ledger...</p>
              </div>
            ) : statementData?.profile ? (
              <div className="space-y-6 pt-5">
                {/* 1. Flat Header Profile Banner */}
                <div className="p-4 rounded-xl bg-surface-50 dark:bg-surface-800/60 border border-surface-200 dark:border-surface-700 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-primary-600 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-sm">
                      {statementData.profile.flatCode}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-base text-surface-900 dark:text-white">
                          Block {statementData.profile.blockName} &middot; Flat {statementData.profile.flatNumber}
                        </span>
                        <span className="badge badge-neutral text-xs">
                          {statementData.profile.occupancyStatus.replace("_", " ")}
                        </span>
                      </div>
                      <p className="text-xs text-surface-500 dark:text-surface-400 mt-0.5">
                        Owner: <strong className="text-surface-800 dark:text-surface-200">{statementData.profile.ownerName}</strong> &middot; Phone: {statementData.profile.ownerPhone}
                        {statementData.profile.tenantName && (
                          <span className="ml-2">
                            | Tenant: <strong>{statementData.profile.tenantName}</strong> ({statementData.profile.tenantPhone})
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-xs text-surface-500 block">Applicable Maintenance Rate</span>
                    <span className="text-base font-extrabold text-surface-900 dark:text-white">
                      {formatCurrency(statementData.profile.monthlyRatePaise)} / month
                    </span>
                  </div>
                </div>

                {/* 2. Key KPI Badges Grid (Section 6 specifications) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50">
                    <span className="text-[10px] uppercase font-bold text-red-600 dark:text-red-400 block">Total Outstanding</span>
                    <p className="text-lg font-black text-red-700 dark:text-red-300">
                      {formatCurrency(statementData.profile.totalOutstandingPaise)}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-surface-50 dark:bg-surface-800 border border-surface-200 dark:border-surface-700">
                    <span className="text-[10px] uppercase font-bold text-surface-500 block">Principal Due</span>
                    <p className="text-lg font-bold text-surface-800 dark:text-surface-200">
                      {formatCurrency(statementData.profile.outstandingPrincipalPaise)}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
                    <span className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400 block">Unpaid Penalties</span>
                    <p className="text-lg font-bold text-amber-700 dark:text-amber-300">
                      {formatCurrency(statementData.profile.unpaidPenaltiesPaise)}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-surface-50 dark:bg-surface-800 border border-surface-200 dark:border-surface-700">
                    <span className="text-[10px] uppercase font-bold text-surface-500 block">Bill Status Breakdown</span>
                    <p className="text-xs font-semibold text-surface-700 dark:text-surface-300 mt-1">
                      <span className="text-red-600 font-bold">{statementData.profile.unpaidMonthsCount} Unpaid</span> &middot;{" "}
                      <span className="text-amber-600 font-bold">{statementData.profile.partiallyPaidMonthsCount} Part</span> &middot;{" "}
                      <span className="text-accent-600 font-bold">{statementData.profile.fullyPaidMonthsCount} Paid</span>
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-surface-50 dark:bg-surface-800 border border-surface-200 dark:border-surface-700">
                    <span className="text-[10px] uppercase font-bold text-surface-500 block">Last Payment</span>
                    <p className="text-xs font-semibold text-surface-800 dark:text-surface-200 mt-1">
                      {statementData.profile.lastPaymentDate
                        ? `${new Date(statementData.profile.lastPaymentDate).toLocaleDateString("en-IN")} (${formatCurrency(statementData.profile.lastPaymentAmount)})`
                        : "No record"}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-accent-50 dark:bg-accent-950/30 border border-accent-200 dark:border-accent-900/50">
                    <span className="text-[10px] uppercase font-bold text-accent-700 dark:text-accent-400 block">Total Received (FY)</span>
                    <p className="text-lg font-black text-accent-700 dark:text-accent-400">
                      {formatCurrency(statementData.profile.totalReceivedInFYPaise)}
                    </p>
                  </div>
                </div>

                {/* 3. Detailed Month-Wise Accounting Statement Table (12 Columns) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-bold text-surface-900 dark:text-white text-sm">
                      Month-Wise Billing &amp; Payment Statement ({statementData.monthlyStatements.length} Months)
                    </h4>
                    <span className="text-xs text-surface-500">
                      Oldest outstanding: <strong>{statementData.profile.oldestOutstandingBill}</strong>
                    </span>
                  </div>

                  <div className="overflow-x-auto border border-surface-200 dark:border-surface-700 rounded-xl">
                    <table className="data-table text-xs">
                      <thead>
                        <tr>
                          <th>Month</th>
                          <th>Opening Due</th>
                          <th>Maintenance</th>
                          <th>Other Charges</th>
                          <th>Late Penalty</th>
                          <th>Total Amount Due</th>
                          <th>Amount Paid</th>
                          <th>Payment Date</th>
                          <th>Method</th>
                          <th>Reference</th>
                          <th>Outstanding</th>
                          <th>Status</th>
                          {isAdmin && <th>Actions</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {statementData.monthlyStatements.length > 0 ? (
                          statementData.monthlyStatements.map((row: any) => (
                            <tr key={row.id}>
                              <td className="font-bold text-surface-900 dark:text-white whitespace-nowrap">
                                {row.month}
                              </td>
                              <td className="text-surface-600 dark:text-surface-400">
                                {formatCurrency(row.openingDue)}
                              </td>
                              <td>{formatCurrency(row.maintenanceCharge)}</td>
                              <td>{row.otherCharges > 0 ? formatCurrency(row.otherCharges) : "-"}</td>
                              <td>
                                {row.latePenalty > 0 ? (
                                  <span className="font-bold text-amber-600 dark:text-amber-400">
                                    {formatCurrency(row.latePenalty)}
                                  </span>
                                ) : (
                                  "-"
                                )}
                              </td>
                              <td className="font-extrabold text-surface-900 dark:text-white">
                                {formatCurrency(row.totalAmountDue)}
                              </td>
                              <td className="text-accent-600 font-semibold">
                                {formatCurrency(row.amountPaid)}
                              </td>
                              <td className="text-surface-500 whitespace-nowrap">{row.paymentDates}</td>
                              <td className="text-surface-500 whitespace-nowrap">{row.paymentMethods}</td>
                              <td className="font-mono text-[11px] text-surface-600 dark:text-surface-400">
                                {row.paymentReferences}
                              </td>
                              <td className="font-bold text-red-600 dark:text-red-400">
                                {formatCurrency(row.outstanding)}
                              </td>
                              <td>
                                <span
                                  className={`badge text-[10px] ${
                                    row.status === "PAID"
                                      ? "badge-success"
                                      : row.status === "PARTIALLY_PAID"
                                      ? "badge-warning"
                                      : "badge-danger"
                                  }`}
                                >
                                  {row.status}
                                </span>
                              </td>
                              {isAdmin && (
                                <td className="whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBillToAdjust(row);
                                      setAdjustmentAmount("");
                                      setAdjustmentReason("");
                                      setShowAdjustmentModal(true);
                                    }}
                                    className="text-[11px] font-semibold text-primary-600 dark:text-primary-400 hover:underline"
                                    title="Record Adjustment with reason"
                                  >
                                    Adjust
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={isAdmin ? 13 : 12} className="text-center py-8 text-surface-400 italic">
                              No billing records found for the selected period.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 4. Bottom Reconciliation Summary (Section 6 Requirements) */}
                <div className="p-5 rounded-xl bg-surface-50 dark:bg-surface-800/80 border border-surface-200 dark:border-surface-700">
                  <h4 className="font-bold text-surface-900 dark:text-white text-xs uppercase tracking-wider mb-3">
                    Reconciliation Ledger Summary
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 text-xs">
                    <div>
                      <span className="text-surface-500 block">Total Opening Arrears:</span>
                      <span className="font-semibold">{formatCurrency(statementData.summary.totalOpeningArrearsPaise)}</span>
                    </div>
                    <div>
                      <span className="text-surface-500 block">Total Maintenance Charges:</span>
                      <span className="font-semibold">{formatCurrency(statementData.summary.totalMaintenanceChargesPaise)}</span>
                    </div>
                    <div>
                      <span className="text-surface-500 block">Total Other Approved Charges:</span>
                      <span className="font-semibold">{formatCurrency(statementData.summary.totalOtherChargesPaise)}</span>
                    </div>
                    <div>
                      <span className="text-surface-500 block">Total Penalties Assessed:</span>
                      <span className="font-semibold text-amber-600">{formatCurrency(statementData.summary.totalPenaltiesPaise)}</span>
                    </div>
                    <div>
                      <span className="text-surface-500 block">Total Payments Received:</span>
                      <span className="font-semibold text-accent-600">{formatCurrency(statementData.summary.totalPaymentsReceivedPaise)}</span>
                    </div>
                    <div>
                      <span className="text-surface-500 block">Total Adjustments &amp; Waivers:</span>
                      <span className="font-semibold">{formatCurrency(statementData.summary.totalAdjustmentsAndWaiversPaise)}</span>
                    </div>
                    <div>
                      <span className="text-surface-500 block">Total Principal Outstanding:</span>
                      <span className="font-semibold">{formatCurrency(statementData.summary.totalPrincipalOutstandingPaise)}</span>
                    </div>
                    <div>
                      <span className="text-surface-500 block">Total Penalties Outstanding:</span>
                      <span className="font-semibold text-amber-600">{formatCurrency(statementData.summary.totalPenaltiesOutstandingPaise)}</span>
                    </div>
                    <div className="col-span-2 p-3 bg-red-50 dark:bg-red-950/40 rounded-lg border border-red-200 dark:border-red-900/50">
                      <span className="text-red-700 dark:text-red-300 font-bold block uppercase text-[10px]">
                        Grand Total Due (Reconciled):
                      </span>
                      <span className="text-xl font-black text-red-600 dark:text-red-400">
                        {formatCurrency(statementData.summary.grandTotalDuePaise)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 5. Complete Transaction History & Reversals */}
                <div>
                  <h4 className="font-bold text-surface-900 dark:text-white text-sm mb-2">
                    Payment Receipts &amp; Ledger Transactions
                  </h4>
                  {statementData.paymentHistory.length > 0 ? (
                    <div className="space-y-2">
                      {statementData.paymentHistory.map((p: any) => (
                        <div
                          key={p.id}
                          className="p-3 border border-surface-200 dark:border-surface-700 rounded-lg flex items-center justify-between text-xs bg-white dark:bg-[#111827]"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-primary-700 dark:text-primary-400">
                                {p.receiptNumber}
                              </span>
                              <span className="badge badge-success text-[10px]">VERIFIED</span>
                            </div>
                            <p className="text-surface-500 text-[11px] mt-0.5">
                              {new Date(p.paymentDate).toLocaleDateString("en-IN")} &middot; Mode: {p.paymentMethod}
                              {p.transactionRef && ` (Ref: ${p.transactionRef})`}
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="font-bold text-accent-700 dark:text-accent-400 text-sm">
                              {formatCurrency(p.amount)}
                            </span>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPaymentToReverse(p);
                                  setReversalReason("");
                                  setShowReversePaymentModal(true);
                                }}
                                className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline px-2 py-1 rounded bg-red-50 dark:bg-red-950/40"
                                title="Reverse / Void Mistaken Transaction"
                              >
                                Void / Reverse
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-surface-400 italic">No payments recorded for this flat.</p>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* SECTION 2: PAYMENT REVERSAL MODAL */}
      {showReversePaymentModal && paymentToReverse && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn bg-white dark:bg-[#111827] border border-red-200 dark:border-red-900/60 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-surface-100 dark:border-surface-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                <h3 className="font-bold text-surface-900 dark:text-white text-base">
                  Reverse / Void Payment
                </h3>
              </div>
              <button onClick={() => setShowReversePaymentModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecutePaymentReversal} className="space-y-4 pt-4">
              <div className="p-3 bg-red-50 dark:bg-red-950/40 rounded-lg text-xs text-red-800 dark:text-red-300 space-y-1">
                <p><strong>Receipt Number:</strong> {paymentToReverse.receiptNumber}</p>
                <p><strong>Amount:</strong> {formatCurrency(paymentToReverse.amount)}</p>
                <p><strong>Payment Date:</strong> {new Date(paymentToReverse.paymentDate).toLocaleDateString("en-IN")}</p>
                <p className="text-[11px] text-red-700/80 dark:text-red-400/80 mt-1">
                  Reversing this payment will deduct allocated amounts from linked bills, restore outstanding dues, and log an immutable reversal record in the society audit trail.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                  Mandatory Written Reversal Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  placeholder="e.g. Duplicate entry made in error; cheque dishonored by bank; corrected in manual cash book."
                  required
                  rows={3}
                  className="input w-full text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100 dark:border-surface-800">
                <button
                  type="button"
                  onClick={() => setShowReversePaymentModal(false)}
                  className="btn btn-ghost text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isReversing || !reversalReason.trim()}
                  className="btn btn-primary text-xs bg-red-600 hover:bg-red-700 text-white"
                >
                  {isReversing ? "Voiding Transaction..." : "Confirm & Void Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SECTION 2 & 6: BILL ADJUSTMENT MODAL */}
      {showAdjustmentModal && billToAdjust && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn bg-white dark:bg-[#111827] border border-surface-200 dark:border-surface-700 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-surface-100 dark:border-surface-800">
              <h3 className="font-bold text-surface-900 dark:text-white text-base">
                Record Authorized Bill Adjustment
              </h3>
              <button onClick={() => setShowAdjustmentModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteAdjustment} className="space-y-4 pt-4">
              <div className="p-3 bg-surface-50 dark:bg-surface-800 rounded-lg text-xs space-y-1">
                <p><strong>Bill:</strong> {billToAdjust.billNumber} (Period: {billToAdjust.month})</p>
                <p><strong>Current Due:</strong> {formatCurrency(billToAdjust.totalAmountDue)}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Adjustment Type
                  </label>
                  <select
                    value={adjustmentType}
                    onChange={(e: any) => setAdjustmentType(e.target.value)}
                    className="input w-full text-xs"
                  >
                    <option value="CREDIT">Credit (Reduces Due)</option>
                    <option value="DEBIT">Debit (Increases Due)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Amount (₹ INR) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 500"
                    value={adjustmentAmount}
                    onChange={(e) => setAdjustmentAmount(e.target.value)}
                    required
                    className="input w-full text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                  Mandatory Written Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={adjustmentReason}
                  onChange={(e) => setAdjustmentReason(e.target.value)}
                  placeholder="e.g. Committee resolution AGM-2026/04 approved concession for leak repair."
                  required
                  rows={3}
                  className="input w-full text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100 dark:border-surface-800">
                <button
                  type="button"
                  onClick={() => setShowAdjustmentModal(false)}
                  className="btn btn-ghost text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAdjusting || !adjustmentAmount || !adjustmentReason.trim()}
                  className="btn btn-primary text-xs"
                >
                  {isAdjusting ? "Applying..." : "Save Adjustment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
