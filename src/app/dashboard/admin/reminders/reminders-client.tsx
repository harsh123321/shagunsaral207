"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  sendBulkMaintenanceReminders,
  sendSingleMaintenanceReminder,
  retryFailedReminder,
  toggleAutomatedReminders,
  previewReminderMessage,
} from "@/actions/reminders";
import { updateFlatContactInfo } from "@/actions/flats";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import {
  Bell,
  Mail,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  Clock,
  RotateCcw,
  Send,
  Eye,
  Settings,
  Download,
  Filter,
  Users,
  Search,
  Calendar,
  X,
  ShieldCheck,
  Check,
  AlertTriangle,
  RefreshCw,
  Pencil,
  Plus,
  Phone,
  User,
} from "lucide-react";

export default function RemindersClient({ initialData }: { initialData: any }) {
  const router = useRouter();
  const [data, setData] = useState<any>(initialData);
  const [selectedMonth, setSelectedMonth] = useState<string>(
    initialData?.targetMonth || new Date().toISOString().substring(0, 7)
  );

  const [activeTab, setActiveTab] = useState<"send" | "history" | "settings">("send");
  const [channel, setChannel] = useState<"BOTH" | "EMAIL" | "WHATSAPP">("BOTH");
  const [reminderType, setReminderType] = useState<"DUE_DATE" | "OVERDUE">("DUE_DATE");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFlatIds, setSelectedFlatIds] = useState<string[]>([]);
  const [forceResend, setForceResend] = useState(false);
  const [contactFilter, setContactFilter] = useState<"ALL" | "WITH_EMAIL" | "NO_EMAIL">("ALL");

  // Modals
  const [contactModal, setContactModal] = useState<{
    open: boolean;
    flatId: string;
    flatCode: string;
    name: string;
    email: string;
    phone: string;
    saving: boolean;
  }>({
    open: false,
    flatId: "",
    flatCode: "",
    name: "",
    email: "",
    phone: "",
    saving: false,
  });

  const [previewModal, setPreviewModal] = useState<{
    open: boolean;
    flatCode: string;
    loading: boolean;
    preview: any;
  }>({
    open: false,
    flatCode: "",
    loading: false,
    preview: null,
  });

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleMonthChange = (newMonth: string) => {
    setSelectedMonth(newMonth);
    router.push(`/dashboard/admin/reminders?month=${newMonth}`);
  };

  const allOutstanding = data?.outstandingEntries || [];
  const countWithEmail = allOutstanding.filter((e: any) => Boolean(e.recipientEmail)).length;
  const countNoEmail = allOutstanding.filter((e: any) => !e.recipientEmail).length;

  const outstandingEntries = allOutstanding.filter((entry: any) => {
    if (contactFilter === "WITH_EMAIL" && !entry.recipientEmail) return false;
    if (contactFilter === "NO_EMAIL" && entry.recipientEmail) return false;

    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      entry.flatCode.toLowerCase().includes(term) ||
      (entry.recipientName && entry.recipientName.toLowerCase().includes(term)) ||
      (entry.recipientEmail && entry.recipientEmail.toLowerCase().includes(term)) ||
      (entry.recipientPhone && entry.recipientPhone.includes(term))
    );
  });

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedFlatIds(outstandingEntries.map((e: any) => e.flatId));
    } else {
      setSelectedFlatIds([]);
    }
  };

  const handleSelectFlatsWithEmail = () => {
    const idsWithEmail = outstandingEntries
      .filter((e: any) => Boolean(e.recipientEmail))
      .map((e: any) => e.flatId);

    if (idsWithEmail.length === 0) {
      setMessage({
        type: "error",
        text: "No flats in the current view have an email address configured. Click '+ Add Email' on any flat to configure their email.",
      });
      return;
    }

    setSelectedFlatIds(idsWithEmail);
    setMessage({
      type: "success",
      text: `Selected ${idsWithEmail.length} flat(s) with registered email addresses. Click 'Send to Selected' to dispatch!`,
    });
  };

  const handleToggleFlat = (flatId: string) => {
    if (selectedFlatIds.includes(flatId)) {
      setSelectedFlatIds(selectedFlatIds.filter((id) => id !== flatId));
    } else {
      setSelectedFlatIds([...selectedFlatIds, flatId]);
    }
  };

  const handleOpenContactModal = (row: any) => {
    setContactModal({
      open: true,
      flatId: row.flatId,
      flatCode: row.flatCode,
      name: row.recipientName || "",
      email: row.recipientEmail || "",
      phone: row.recipientPhone || "",
      saving: false,
    });
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactModal((prev) => ({ ...prev, saving: true }));
    try {
      const res = await updateFlatContactInfo({
        flatId: contactModal.flatId,
        ownerName: contactModal.name,
        ownerEmail: contactModal.email,
        ownerPhone: contactModal.phone,
      });

      if (res.error) {
        setMessage({ type: "error", text: res.error });
        setContactModal((prev) => ({ ...prev, saving: false }));
      } else {
        const savedEmail = contactModal.email.trim().toLowerCase() || null;
        const savedPhone = contactModal.phone.trim() || null;
        const savedName = contactModal.name.trim() || undefined;

        // Instantly update client state so the table reflects the new email immediately
        setData((prev: any) => {
          if (!prev) return prev;
          const updated = (prev.outstandingEntries || []).map((entry: any) => {
            if (entry.flatId === contactModal.flatId) {
              return {
                ...entry,
                recipientName: savedName || entry.recipientName,
                recipientEmail: savedEmail,
                recipientPhone: savedPhone,
              };
            }
            return entry;
          });
          return { ...prev, outstandingEntries: updated };
        });

        // Automatically select this flat so the admin can send to it right away
        if (savedEmail && !selectedFlatIds.includes(contactModal.flatId)) {
          setSelectedFlatIds((prev) => [...prev, contactModal.flatId]);
        }

        setMessage({
          type: "success",
          text: `Contact updated for Flat ${contactModal.flatCode} (${savedEmail || "No email"}). You can now send reminders to this flat!`,
        });

        setContactModal({
          open: false,
          flatId: "",
          flatCode: "",
          name: "",
          email: "",
          phone: "",
          saving: false,
        });

        router.refresh();
      }
    } catch {
      setMessage({ type: "error", text: "Failed to update contact info." });
      setContactModal((prev) => ({ ...prev, saving: false }));
    }
  };

  const handlePreview = async (flatId: string, flatCode: string) => {
    setPreviewModal({
      open: true,
      flatCode,
      loading: true,
      preview: null,
    });

    const res = await previewReminderMessage({
      billingPeriod: selectedMonth,
      reminderType,
      flatId,
    });

    if (res.success && res.preview) {
      setPreviewModal({
        open: true,
        flatCode,
        loading: false,
        preview: res.preview,
      });
    } else {
      setPreviewModal({
        open: true,
        flatCode,
        loading: false,
        preview: { subject: "Error", emailText: res.error || "Failed to load preview." },
      });
    }
  };

  const handleConfirmBulkSend = () => {
    setShowConfirmModal(false);
    startTransition(async () => {
      setMessage(null);
      const formData = new FormData();
      formData.append("billingPeriod", selectedMonth);
      formData.append("reminderType", reminderType);
      formData.append("channel", channel);
      formData.append("forceResend", forceResend ? "true" : "false");
      if (selectedFlatIds.length > 0) {
        formData.append("selectedFlatIds", JSON.stringify(selectedFlatIds));
      }

      const res = await sendBulkMaintenanceReminders(formData);
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: "success", text: res.message || "Reminders dispatched successfully." });
        router.refresh();
      }
    });
  };

  const handleSendSingle = async (flatId: string, channelToUse: "EMAIL" | "WHATSAPP") => {
    startTransition(async () => {
      setMessage(null);
      const res = await sendSingleMaintenanceReminder({
        flatId,
        billingPeriod: selectedMonth,
        reminderType,
        channel: channelToUse,
      });
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: res.success ? "success" : "error", text: res.message || "Operation completed." });
        router.refresh();
      }
    });
  };

  const handleRetry = async (reminderId: string) => {
    startTransition(async () => {
      setMessage(null);
      const res = await retryFailedReminder(reminderId);
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: res.success ? "success" : "error", text: res.message || "Retry processed." });
        router.refresh();
      }
    });
  };

  const handleToggleAutomation = async (enabled: boolean) => {
    startTransition(async () => {
      setMessage(null);
      const res = await toggleAutomatedReminders(enabled);
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: "success", text: res.message || "Setting updated." });
        setData({ ...data, automatedEnabled: enabled });
      }
    });
  };

  const handleExportCSV = () => {
    const headers = [
      "Flat Code",
      "Billing Month",
      "Resident Name",
      "Email",
      "Phone",
      "Total Due (INR)",
      "Principal (INR)",
      "Penalty (INR)",
      "Status",
    ];
    const rows = outstandingEntries.map((e: any) => [
      e.flatCode,
      selectedMonth,
      `"${e.recipientName || ""}"`,
      e.recipientEmail || "",
      e.recipientPhone || "",
      (e.totalDuePaise / 100).toFixed(2),
      (e.remainingPrincipalPaise / 100).toFixed(2),
      (e.penaltyPaise / 100).toFixed(2),
      e.isOverdue ? "OVERDUE" : "DUE",
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r: any[]) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `maintenance_reminders_${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const metrics = data?.metrics || {};

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-surface-900 dark:text-white">
              Maintenance Reminders &amp; Dispatch
            </h1>
            <span className="badge badge-primary text-xs">Committee Only</span>
          </div>
          <p className="text-xs sm:text-sm text-surface-500 dark:text-slate-400 mt-1">
            Personalized maintenance due notifications and overdue collection tracking via Email &amp; WhatsApp.
          </p>
        </div>

        {/* Month Selector */}
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold text-surface-600 dark:text-slate-300">
            Billing Month:
          </label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => handleMonthChange(e.target.value)}
            className="input py-1.5 px-3 text-xs w-44 rounded-lg"
          />
        </div>
      </div>

      {/* Global Status Banner / Message */}
      {message && (
        <div
          className={`flex items-start gap-3 p-4 rounded-xl border animate-fadeIn ${
            message.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300"
              : "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-800 dark:text-red-300"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
          )}
          <div className="flex-1 text-xs sm:text-sm font-medium">{message.text}</div>
          <button
            onClick={() => setMessage(null)}
            className="text-surface-400 hover:text-surface-600 dark:hover:text-surface-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Metric Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="card p-4">
          <p className="text-xs font-medium text-surface-500 dark:text-slate-400">Total Outstanding</p>
          <p className="text-2xl font-bold text-surface-900 dark:text-white mt-1">
            {metrics.outstandingCount || 0}
          </p>
          <p className="text-[11px] text-surface-400 dark:text-slate-500 mt-1">Requires reminder</p>
        </div>

        <div className="card p-4 border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20">
          <p className="text-xs font-medium text-amber-800 dark:text-amber-400">Due (On 10th)</p>
          <p className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1">
            {metrics.dueCount || 0}
          </p>
          <p className="text-[11px] text-amber-600 dark:text-amber-500 mt-1">Pending payment</p>
        </div>

        <div className="card p-4 border-red-200 dark:border-red-900/50 bg-red-50/40 dark:bg-red-950/20">
          <p className="text-xs font-medium text-red-800 dark:text-red-400">Overdue Accounts</p>
          <p className="text-2xl font-bold text-red-700 dark:text-red-300 mt-1">
            {metrics.overdueCount || 0}
          </p>
          <p className="text-[11px] text-red-600 dark:text-red-500 mt-1">Past due date + grace</p>
        </div>

        <div className="card p-4">
          <p className="text-xs font-medium text-surface-500 dark:text-slate-400">Sent / Delivered</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {(metrics.sent || 0) + (metrics.delivered || 0)}
          </p>
          <p className="text-[11px] text-surface-400 dark:text-slate-500 mt-1">Dispatched this month</p>
        </div>

        <div className="card p-4">
          <p className="text-xs font-medium text-surface-500 dark:text-slate-400">Provider Errors</p>
          <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">
            {metrics.failed || 0}
          </p>
          <p className="text-[11px] text-surface-400 dark:text-slate-500 mt-1">Logged for retry</p>
        </div>

        <div className="card p-4 border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20">
          <p className="text-xs font-medium text-emerald-800 dark:text-emerald-400">Settled (Excluded)</p>
          <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
            {metrics.fullyPaidCount || 0}
          </p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-500 mt-1">Zero balance</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-surface-200 dark:border-[#2c3a50]">
        <button
          onClick={() => setActiveTab("send")}
          className={`py-3 px-5 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === "send"
              ? "border-primary-600 text-primary-600 dark:text-blue-400"
              : "border-transparent text-surface-500 dark:text-slate-400 hover:text-surface-900 dark:hover:text-white"
          }`}
        >
          <Send className="w-4 h-4" />
          Outstanding Bills &amp; Dispatch ({outstandingEntries.length})
        </button>
        <button
          onClick={() => setActiveTab("history")}
          className={`py-3 px-5 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === "history"
              ? "border-primary-600 text-primary-600 dark:text-blue-400"
              : "border-transparent text-surface-500 dark:text-slate-400 hover:text-surface-900 dark:hover:text-white"
          }`}
        >
          <Clock className="w-4 h-4" />
          Dispatch History &amp; Logs ({data?.reminders?.length || 0})
        </button>
        <button
          onClick={() => setActiveTab("settings")}
          className={`py-3 px-5 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === "settings"
              ? "border-primary-600 text-primary-600 dark:text-blue-400"
              : "border-transparent text-surface-500 dark:text-slate-400 hover:text-surface-900 dark:hover:text-white"
          }`}
        >
          <Settings className="w-4 h-4" />
          Automated Scheduler &amp; Channels
        </button>
      </div>

      {/* TAB 1: OUTSTANDING BILLS & SEND */}
      {activeTab === "send" && (
        <div className="space-y-4">
          {/* Dispatch Control Bar */}
          <div className="card p-5 bg-surface-50/70 dark:bg-[#162032] border border-surface-200 dark:border-[#2c3a50]">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-surface-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Notification Template:
                  </label>
                  <select
                    value={reminderType}
                    onChange={(e: any) => setReminderType(e.target.value)}
                    className="input text-xs py-1.5 px-3 rounded-lg"
                  >
                    <option value="DUE_DATE">10th Due-Date Reminder</option>
                    <option value="OVERDUE">Overdue Maintenance Notice</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-surface-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Delivery Channel:
                  </label>
                  <div className="flex items-center gap-1 bg-surface-100 dark:bg-[#1e293b] p-1 rounded-lg border border-surface-200 dark:border-[#334155]">
                    <button
                      type="button"
                      onClick={() => setChannel("BOTH")}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                        channel === "BOTH" ? "bg-white dark:bg-[#253347] text-surface-900 dark:text-white shadow-xs font-semibold" : "text-surface-600 dark:text-slate-400"
                      }`}
                    >
                      Email &amp; WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannel("EMAIL")}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                        channel === "EMAIL" ? "bg-white dark:bg-[#253347] text-surface-900 dark:text-white shadow-xs font-semibold" : "text-surface-600 dark:text-slate-400"
                      }`}
                    >
                      Email Only
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannel("WHATSAPP")}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                        channel === "WHATSAPP" ? "bg-white dark:bg-[#253347] text-surface-900 dark:text-white shadow-xs font-semibold" : "text-surface-600 dark:text-slate-400"
                      }`}
                    >
                      WhatsApp Only
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-5">
                  <input
                    type="checkbox"
                    id="forceResend"
                    checked={forceResend}
                    onChange={(e) => setForceResend(e.target.checked)}
                    className="rounded text-primary-600"
                  />
                  <label htmlFor="forceResend" className="text-xs text-surface-600 dark:text-slate-300">
                    Resend to already notified flats
                  </label>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="btn btn-outline text-xs flex items-center gap-1.5"
                  title="Export list of due accounts as CSV"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export List
                </button>

                <button
                  type="button"
                  disabled={isPending || outstandingEntries.length === 0}
                  onClick={() => setShowConfirmModal(true)}
                  className="btn btn-primary text-xs flex items-center gap-2 py-2 px-4 shadow-sm"
                >
                  <Send className="w-3.5 h-3.5" />
                  {selectedFlatIds.length > 0
                    ? `Send to Selected (${selectedFlatIds.length} Flats)`
                    : `Send to All (${outstandingEntries.length} Flats)`}
                </button>
              </div>
            </div>
          </div>

          {/* Quick Selection & Contact Filter Bar */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 p-3.5 bg-surface-50 dark:bg-[#162032] border border-surface-200 dark:border-[#2c3a50] rounded-xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-surface-600 dark:text-slate-300 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-primary-500" />
                Filter:
              </span>
              <div className="inline-flex rounded-lg border border-surface-200 dark:border-[#334155] p-0.5 bg-white dark:bg-[#1e293b]">
                <button
                  type="button"
                  onClick={() => setContactFilter("ALL")}
                  className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${
                    contactFilter === "ALL"
                      ? "bg-primary-600 text-white shadow-xs"
                      : "text-surface-600 dark:text-slate-400 hover:text-surface-900 dark:hover:text-white"
                  }`}
                >
                  All ({allOutstanding.length})
                </button>
                <button
                  type="button"
                  onClick={() => setContactFilter("WITH_EMAIL")}
                  className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${
                    contactFilter === "WITH_EMAIL"
                      ? "bg-primary-600 text-white shadow-xs"
                      : "text-surface-600 dark:text-slate-400 hover:text-surface-900 dark:hover:text-white"
                  }`}
                >
                  Has Email ({countWithEmail})
                </button>
                <button
                  type="button"
                  onClick={() => setContactFilter("NO_EMAIL")}
                  className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${
                    contactFilter === "NO_EMAIL"
                      ? "bg-primary-600 text-white shadow-xs"
                      : "text-surface-600 dark:text-slate-400 hover:text-surface-900 dark:hover:text-white"
                  }`}
                >
                  Missing Email ({countNoEmail})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSelectFlatsWithEmail}
                className="btn btn-outline py-1.5 px-3 text-xs flex items-center gap-1.5 text-blue-600 dark:text-blue-400 border-blue-300 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 font-semibold"
                title="Select all flats that already have an email address filled"
              >
                <Mail className="w-3.5 h-3.5 text-blue-500" />
                Select Flats with Email ({countWithEmail})
              </button>

              {selectedFlatIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedFlatIds([])}
                  className="btn btn-outline py-1.5 px-3 text-xs flex items-center gap-1 text-surface-600 dark:text-slate-400"
                >
                  <X className="w-3 h-3" />
                  Clear Selection ({selectedFlatIds.length})
                </button>
              )}

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
                <input
                  type="text"
                  placeholder="Search flat, name, email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="input pl-8 pr-3 text-xs py-1.5 rounded-lg w-full"
                />
              </div>
            </div>
          </div>

          {/* Outstanding Bills Table */}
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="w-10">
                      <input
                        type="checkbox"
                        checked={
                          outstandingEntries.length > 0 &&
                          selectedFlatIds.length === outstandingEntries.length
                        }
                        onChange={(e) => handleSelectAll(e.target.checked)}
                      />
                    </th>
                    <th>Flat Code</th>
                    <th>Resident / Contact</th>
                    <th>Charge</th>
                    <th>Amount Paid</th>
                    <th>Outstanding Principal</th>
                    <th>Penalty</th>
                    <th>Total Due</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {outstandingEntries.length > 0 ? (
                    outstandingEntries.map((row: any) => {
                      const isSelected = selectedFlatIds.includes(row.flatId);
                      return (
                        <tr
                          key={row.flatId}
                          className={isSelected ? "bg-primary-50/50 dark:bg-primary-950/20" : ""}
                        >
                          <td>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleFlat(row.flatId)}
                            />
                          </td>
                          <td className="font-bold text-surface-900 dark:text-white">
                            {row.flatCode}
                            <span className="block text-[11px] font-normal text-surface-400 dark:text-slate-500">
                              Block {row.blockName} &middot; Fl {row.floor || "-"}
                            </span>
                          </td>
                          <td>
                            <p className="text-xs font-semibold text-surface-800 dark:text-slate-200">
                              {row.recipientName}
                            </p>
                            <div className="flex flex-col gap-1 mt-1 text-[11px]">
                              {row.recipientEmail ? (
                                <div className="flex items-center gap-1.5">
                                  <span className="flex items-center gap-1 font-medium text-surface-700 dark:text-slate-300">
                                    <Mail className="w-3 h-3 text-blue-500 flex-shrink-0" />
                                    <span className="truncate max-w-[150px]">{row.recipientEmail}</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenContactModal(row)}
                                    className="p-0.5 rounded text-surface-400 hover:text-blue-600 dark:hover:text-blue-400"
                                    title="Edit email"
                                  >
                                    <Pencil className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleOpenContactModal(row)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-900/60 transition-colors w-fit"
                                  title="Add email address for this flat"
                                >
                                  <Plus className="w-2.5 h-2.5" />
                                  Add Email
                                </button>
                              )}

                              {row.recipientPhone ? (
                                <div className="flex items-center gap-1.5 text-surface-500 dark:text-slate-400">
                                  <span className="flex items-center gap-1">
                                    <MessageSquare className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                                    {row.recipientPhone}
                                  </span>
                                </div>
                              ) : null}
                            </div>
                          </td>
                          <td className="font-medium text-surface-800 dark:text-slate-200">
                            {formatCurrency(row.maintenanceChargePaise)}
                          </td>
                          <td className="text-emerald-600 dark:text-emerald-400 font-medium">
                            {formatCurrency(row.paidAmountPaise)}
                          </td>
                          <td className="font-bold text-surface-900 dark:text-white">
                            {formatCurrency(row.remainingPrincipalPaise)}
                          </td>
                          <td className="text-red-600 dark:text-red-400 font-medium">
                            {row.penaltyPaise > 0 ? formatCurrency(row.penaltyPaise) : "₹0"}
                          </td>
                          <td className="font-extrabold text-primary-700 dark:text-blue-400">
                            {formatCurrency(row.totalDuePaise)}
                          </td>
                          <td>
                            <span
                              className={`badge text-[10px] ${
                                row.isOverdue
                                  ? "badge-danger"
                                  : row.isDueToday
                                  ? "badge-warning"
                                  : "badge-info"
                              }`}
                            >
                              {row.isOverdue ? "OVERDUE" : row.isDueToday ? "DUE TODAY" : "DUE"}
                            </span>
                          </td>
                          <td className="text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenContactModal(row)}
                                className="p-1.5 text-surface-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 rounded hover:bg-surface-100 dark:hover:bg-[#253347]"
                                title="Edit flat contact, email & phone"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handlePreview(row.flatId, row.flatCode)}
                                className="p-1.5 text-surface-500 hover:text-surface-800 dark:text-slate-400 dark:hover:text-white rounded hover:bg-surface-100 dark:hover:bg-[#253347]"
                                title="Preview personalized message"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {row.recipientEmail && (
                                <button
                                  type="button"
                                  onClick={() => handleSendSingle(row.flatId, "EMAIL")}
                                  className="btn btn-outline py-1 px-2 text-[11px] flex items-center gap-1"
                                  title="Send individual email"
                                >
                                  <Mail className="w-3 h-3 text-blue-500" />
                                  Email
                                </button>
                              )}

                              {row.recipientPhone && (
                                <button
                                  type="button"
                                  onClick={() => handleSendSingle(row.flatId, "WHATSAPP")}
                                  className="btn btn-outline py-1 px-2 text-[11px] flex items-center gap-1"
                                  title="Send individual WhatsApp"
                                >
                                  <MessageSquare className="w-3 h-3 text-emerald-500" />
                                  WhatsApp
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={10} className="text-center py-12 text-surface-400">
                        <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-500 opacity-80" />
                        <p className="font-semibold text-surface-800 dark:text-slate-200">
                          No outstanding accounts for {selectedMonth}
                        </p>
                        <p className="text-xs text-surface-500 dark:text-slate-400 mt-1">
                          All accounts are settled, or search filter returned zero matches.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DISPATCH HISTORY & LOGS */}
      {activeTab === "history" && (
        <div className="space-y-4">
          <div className="card overflow-hidden">
            <div className="px-6 py-4 border-b border-surface-100 dark:border-[#273549] flex items-center justify-between">
              <div>
                <h3 className="font-bold text-surface-900 dark:text-white text-sm">
                  Notification Audit History &middot; {selectedMonth}
                </h3>
                <p className="text-xs text-surface-500 dark:text-slate-400">
                  Detailed delivery logs, status responses, and error traces.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Flat</th>
                    <th>Recipient</th>
                    <th>Channel</th>
                    <th>Type</th>
                    <th>Total Due</th>
                    <th>Status</th>
                    <th>Error / Response Log</th>
                    <th>Timestamp</th>
                    <th>Sent By</th>
                    <th className="text-right">Retry</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.reminders && data.reminders.length > 0 ? (
                    data.reminders.map((log: any) => (
                      <tr key={log.id}>
                        <td className="font-bold text-surface-900 dark:text-white">
                          {log.flatCode}
                        </td>
                        <td>
                          <p className="text-xs font-semibold text-surface-800 dark:text-slate-200">
                            {log.recipientName || "Resident"}
                          </p>
                          <span className="text-[11px] text-surface-500 dark:text-slate-400">
                            {log.recipientEmail || log.recipientPhone || "-"}
                          </span>
                        </td>
                        <td>
                          <span className="badge badge-neutral text-[10px]">
                            {log.channel}
                          </span>
                        </td>
                        <td className="text-xs text-surface-700 dark:text-slate-300">
                          {log.reminderType === "DUE_DATE" ? "10th Due Date" : "Overdue Notice"}
                        </td>
                        <td className="font-semibold text-surface-900 dark:text-white">
                          {formatCurrency(log.totalDuePaise)}
                        </td>
                        <td>
                          <span
                            className={`badge text-[10px] ${
                              log.status === "DELIVERED" || log.status === "SENT"
                                ? "badge-success"
                                : log.status === "FAILED"
                                ? "badge-danger"
                                : "badge-warning"
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="max-w-xs text-xs truncate text-surface-600 dark:text-slate-300" title={log.errorMessage || ""}>
                          {log.errorMessage ? (
                            <span className="text-red-600 dark:text-red-400">{log.errorMessage}</span>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400">Dispatched without provider error</span>
                          )}
                        </td>
                        <td
                          suppressHydrationWarning
                          className="text-xs text-surface-500 dark:text-slate-400 whitespace-nowrap"
                        >
                          {formatDateTime(log.createdAt)}
                        </td>
                        <td className="text-xs text-surface-600 dark:text-slate-400">
                          {log.sentByName}
                        </td>
                        <td className="text-right">
                          {log.status === "FAILED" && (
                            <button
                              type="button"
                              onClick={() => handleRetry(log.id)}
                              className="btn btn-outline py-1 px-2 text-[11px] flex items-center gap-1 ml-auto"
                              title="Retry failed message"
                            >
                              <RotateCcw className="w-3 h-3 text-amber-500" />
                              Retry
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={10} className="text-center py-12 text-surface-400">
                        <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="font-medium text-surface-800 dark:text-slate-200">
                          No reminders dispatched yet for {selectedMonth}
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AUTOMATED SCHEDULER & CHANNELS */}
      {activeTab === "settings" && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Automated Scheduler Card */}
          <div className="card p-6">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100 dark:border-[#273549] mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/60 flex items-center justify-center text-primary-600 dark:text-primary-400">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-surface-900 dark:text-white text-base">
                    Automated Background Scheduler
                  </h3>
                  <p className="text-xs text-surface-500 dark:text-slate-400">
                    Runs on Asia/Kolkata timezone &middot; Daily cron
                  </p>
                </div>
              </div>

              {/* Toggle Switch */}
              <button
                type="button"
                onClick={() => handleToggleAutomation(!data?.automatedEnabled)}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                  data?.automatedEnabled
                    ? "bg-emerald-600 text-white"
                    : "bg-surface-200 dark:bg-slate-700 text-surface-700 dark:text-slate-300"
                }`}
              >
                {data?.automatedEnabled ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Active
                  </>
                ) : (
                  "Paused"
                )}
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3.5 rounded-xl bg-surface-50 dark:bg-[#162032] border border-surface-200 dark:border-[#2c3a50]">
                <p className="font-bold text-surface-900 dark:text-white">Schedule 1: Monthly Due Date Reminder</p>
                <p className="text-surface-600 dark:text-slate-400 mt-1">
                  Triggers automatically on the <strong className="text-primary-600 dark:text-blue-400">10th of every month</strong>. Identifies all bills with an outstanding balance, excludes paid bills, and sends personalized reminder breakdown with society payment instructions.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-50 dark:bg-[#162032] border border-surface-200 dark:border-[#2c3a50]">
                <p className="font-bold text-surface-900 dark:text-white">Schedule 2: Overdue Notices &amp; Late Charges</p>
                <p className="text-surface-600 dark:text-slate-400 mt-1">
                  Triggers after the 10th plus grace period ({data?.graceDays || 0} days). Applies the configured ₹{(data?.penaltyAmountPaise || 10000) / 100} late charge (idempotent, once per bill) and dispatches respectful overdue notices.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 text-[11px] text-blue-800 dark:text-blue-300">
                <span className="font-bold">Cron Endpoint:</span> <code>/api/cron/reminders</code> &middot; Supported by local cron or scheduled webhook runner.
              </div>
            </div>
          </div>

          {/* Integration Provider Status */}
          <div className="card p-6">
            <h3 className="font-bold text-surface-900 dark:text-white text-base mb-4 pb-4 border-b border-surface-100 dark:border-[#273549]">
              Live Channel Integrations
            </h3>

            <div className="space-y-4">
              {/* Email Provider */}
              <div className="p-4 rounded-xl border border-surface-200 dark:border-[#2c3a50] bg-surface-50 dark:bg-[#162032]">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-blue-500" />
                    <span className="font-bold text-sm text-surface-900 dark:text-white">
                      Email Service (SMTP)
                    </span>
                  </div>
                  <span
                    className={`badge text-[10px] ${
                      data?.providers?.email?.isConfigured ? "badge-success" : "badge-neutral"
                    }`}
                  >
                    {data?.providers?.email?.isConfigured ? "Configured" : "Setup Required"}
                  </span>
                </div>
                <p className="text-xs text-surface-600 dark:text-slate-400 leading-relaxed">
                  {data?.providers?.email?.isConfigured
                    ? "Live SMTP credentials detected. Outgoing email reminders will be sent directly through your verified mail server."
                    : "To enable live email delivery, set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in your environment configuration. Until configured, simulated delivery logs will be recorded."}
                </p>
              </div>

              {/* WhatsApp Provider */}
              <div className="p-4 rounded-xl border border-surface-200 dark:border-[#2c3a50] bg-surface-50 dark:bg-[#162032]">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-emerald-500" />
                    <span className="font-bold text-sm text-surface-900 dark:text-white">
                      Official WhatsApp Business Cloud API
                    </span>
                  </div>
                  <span
                    className={`badge text-[10px] ${
                      data?.providers?.whatsapp?.isConfigured ? "badge-success" : "badge-neutral"
                    }`}
                  >
                    {data?.providers?.whatsapp?.isConfigured ? "Configured" : "Setup Required"}
                  </span>
                </div>
                <p className="text-xs text-surface-600 dark:text-slate-400 leading-relaxed">
                  {data?.providers?.whatsapp?.isConfigured
                    ? "Meta WhatsApp Business API credentials active. Messages will dispatch directly to residents' WhatsApp numbers."
                    : "To enable live WhatsApp messages via the official Business Platform, configure WHATSAPP_API_TOKEN and WHATSAPP_PHONE_NUMBER_ID. Unofficial web scripts and browser hacks are strictly prohibited."}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODAL BEFORE BULK SEND */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#1e293b] border border-surface-200 dark:border-[#334155] rounded-2xl max-w-md w-full p-6 shadow-2xl animate-scaleIn">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-bold text-surface-900 dark:text-white">
              Confirm Maintenance Reminder Dispatch
            </h3>
            <p className="text-xs text-surface-600 dark:text-slate-300 mt-2 leading-relaxed">
              You are about to dispatch official maintenance reminders for billing period{" "}
              <strong>{selectedMonth}</strong> using the <strong>{reminderType === "DUE_DATE" ? "10th Due-Date" : "Overdue"}</strong> template via <strong>{channel}</strong>.
            </p>

            <div className="mt-4 p-3.5 bg-surface-50 dark:bg-[#162032] border border-surface-200 dark:border-[#2c3a50] rounded-xl text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-surface-500 dark:text-slate-400">Recipients count:</span>
                <span className="font-bold text-surface-900 dark:text-white">
                  {selectedFlatIds.length > 0 ? selectedFlatIds.length : outstandingEntries.length} flats
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-surface-500 dark:text-slate-400">Paid accounts:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">Automatically excluded</span>
              </div>
              <div className="flex justify-between">
                <span className="text-surface-500 dark:text-slate-400">Duplicate prevention:</span>
                <span className="font-bold text-surface-900 dark:text-white">
                  {forceResend ? "Disabled (Force Resend)" : "Active (Skipping already sent)"}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 mt-6">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="btn btn-outline text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmBulkSend}
                className="btn btn-primary text-xs flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                Yes, Authorize Dispatch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW MODAL */}
      {previewModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#1e293b] border border-surface-200 dark:border-[#334155] rounded-2xl max-w-xl w-full p-6 shadow-2xl animate-scaleIn max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100 dark:border-[#273549]">
              <div>
                <h3 className="font-bold text-surface-900 dark:text-white text-base">
                  Message Preview &middot; Flat {previewModal.flatCode}
                </h3>
                <p className="text-xs text-surface-500 dark:text-slate-400">
                  Exact formatted message per Society Template
                </p>
              </div>
              <button
                onClick={() => setPreviewModal({ ...previewModal, open: false })}
                className="text-surface-400 hover:text-surface-600 dark:hover:text-surface-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4">
              {previewModal.loading ? (
                <div className="py-12 text-center text-xs text-surface-400">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-primary-500" />
                  Generating personalized preview...
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <span className="text-[11px] font-semibold text-surface-400 dark:text-slate-500 uppercase tracking-wider block mb-1">
                      Subject Line:
                    </span>
                    <p className="text-xs font-bold text-surface-900 dark:text-white p-2.5 bg-surface-50 dark:bg-[#162032] border border-surface-200 dark:border-[#2c3a50] rounded-lg">
                      {previewModal.preview?.subject}
                    </p>
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold text-surface-400 dark:text-slate-500 uppercase tracking-wider block mb-1">
                      Personalized Message Content:
                    </span>
                    <pre className="text-xs p-4 bg-surface-50 dark:bg-[#162032] border border-surface-200 dark:border-[#2c3a50] rounded-xl whitespace-pre-wrap font-sans text-surface-800 dark:text-slate-200 leading-relaxed">
                      {previewModal.preview?.emailText}
                    </pre>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-surface-100 dark:border-[#273549] flex justify-end">
              <button
                onClick={() => setPreviewModal({ ...previewModal, open: false })}
                className="btn btn-outline text-xs"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
      {/* EDIT / ADD CONTACT MODAL */}
      {contactModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#1e293b] border border-surface-200 dark:border-[#334155] rounded-2xl max-w-md w-full p-6 shadow-2xl animate-scaleIn">
            <div className="flex items-center justify-between pb-3 border-b border-surface-100 dark:border-[#273549]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-surface-900 dark:text-white text-base">
                    Contact Details &middot; Flat {contactModal.flatCode}
                  </h3>
                  <p className="text-xs text-surface-500 dark:text-slate-400">
                    Add or update resident email for reminders
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setContactModal({ ...contactModal, open: false })}
                className="text-surface-400 hover:text-surface-600 dark:hover:text-surface-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveContact} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-surface-700 dark:text-slate-300 mb-1">
                  Resident / Member Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-surface-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={contactModal.name}
                    onChange={(e) => setContactModal({ ...contactModal, name: e.target.value })}
                    className="input pl-9 text-xs py-2 rounded-lg w-full"
                    placeholder="e.g. Raval Dipakkumar"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-surface-700 dark:text-slate-300 mb-1">
                  Email Address <span className="text-primary-600 font-bold">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-surface-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={contactModal.email}
                    onChange={(e) => setContactModal({ ...contactModal, email: e.target.value })}
                    className="input pl-9 text-xs py-2 rounded-lg w-full"
                    placeholder="resident@example.com"
                  />
                </div>
                <p className="text-[11px] text-surface-500 dark:text-slate-400 mt-1">
                  Official maintenance bills and reminder notices will dispatch to this email.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-surface-700 dark:text-slate-300 mb-1">
                  WhatsApp / Phone Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-surface-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={contactModal.phone}
                    onChange={(e) => setContactModal({ ...contactModal, phone: e.target.value })}
                    className="input pl-9 text-xs py-2 rounded-lg w-full"
                    placeholder="9876543210"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-surface-100 dark:border-[#273549] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setContactModal({ ...contactModal, open: false })}
                  className="btn btn-outline text-xs"
                  disabled={contactModal.saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={contactModal.saving}
                  className="btn btn-primary text-xs flex items-center gap-1.5"
                >
                  {contactModal.saving ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Save &amp; Enable Reminders</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
