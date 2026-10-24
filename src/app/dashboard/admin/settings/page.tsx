"use client";

import { useEffect, useState, useTransition } from "react";
import { getSocietySettings, updateSocietySettings, SocietySettingsMap } from "@/actions/settings";
import { getBackupRecords, createBackup, verifyBackupIntegrity, restoreFromBackup } from "@/actions/backups";
import { applyOverduePenalties } from "@/actions/maintenance";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import {
  Settings,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Database,
  FileCheck2,
  RefreshCw,
  Save,
  Lock,
  Download,
  RotateCcw,
  Clock,
  Sparkles,
  Zap,
} from "lucide-react";

export default function SocietySettingsPage() {
  const [activeTab, setActiveTab] = useState<"billing" | "penalty" | "approval" | "backups">("billing");
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<SocietySettingsMap | null>(null);
  const [backups, setBackups] = useState<any[]>([]);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Restore Modal State
  const [showRestoreModal, setShowRestoreModal] = useState<any | null>(null);
  const [restoreConfirmText, setRestoreConfirmText] = useState("");

  const loadData = async () => {
    setLoading(true);
    const [settingsRes, backupsRes] = await Promise.all([
      getSocietySettings(),
      getBackupRecords(),
    ]);

    if (settingsRes.success && settingsRes.data) {
      setSettings(settingsRes.data);
    } else if (settingsRes.error) {
      setMessage({ type: "error", text: settingsRes.error });
    }

    if (backupsRes.success && backupsRes.data) {
      setBackups(backupsRes.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSettingsSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      setMessage(null);
      const res = await updateSocietySettings(formData);
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: "success", text: res.message || "Settings updated successfully." });
        await loadData();
      }
    });
  };

  const handleRunBackup = () => {
    startTransition(async () => {
      setMessage(null);
      const res = await createBackup("MANUAL");
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: "success", text: res.message || "Backup created and cryptographically verified!" });
        await loadData();
      }
    });
  };

  const handleVerifyBackup = (backupId: string) => {
    startTransition(async () => {
      setMessage(null);
      const res = await verifyBackupIntegrity(backupId);
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: "success", text: res.message || "Backup verified." });
        await loadData();
      }
    });
  };

  const handleApplyPenalties = () => {
    startTransition(async () => {
      setMessage(null);
      const res = await applyOverduePenalties();
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({
          type: res.appliedCount && res.appliedCount > 0 ? "success" : "error",
          text: res.message || "Penalty evaluation complete.",
        });
      }
    });
  };

  const handleRestoreSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!showRestoreModal) return;

    const formData = new FormData();
    formData.set("backupId", showRestoreModal.id);
    formData.set("confirmation", restoreConfirmText);

    startTransition(async () => {
      setMessage(null);
      const res = await restoreFromBackup(formData);
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: "success", text: res.message || "Database restored successfully." });
        setShowRestoreModal(null);
        setRestoreConfirmText("");
        await loadData();
      }
    });
  };

  if (loading || !settings) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 text-muted-foreground">
        <RefreshCw className="w-7 h-7 animate-spin text-primary" />
        <p className="text-sm font-medium">Loading society policies & configuration...</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
              <Settings className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Society Governance & Policies
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <ShieldCheck className="w-3.5 h-3.5" /> Committee Authorized
                </span>
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">
                Configure due dates, late fees, two-person expense approvals, and daily automated backups.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadData}
            disabled={loading || isPending}
            className="flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg border border-border bg-card hover:bg-muted text-foreground transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            onClick={handleRunBackup}
            disabled={isPending}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm transition-colors disabled:opacity-50"
          >
            <Database className="w-4 h-4" />
            {isPending ? "Backing Up..." : "Run Backup Now"}
          </button>
        </div>
      </div>

      {/* Alert Notifications */}
      {message && (
        <div
          className={`flex items-center gap-3 p-4 rounded-xl text-sm font-medium transition-all ${
            message.type === "success"
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
              : "bg-destructive/10 text-destructive border border-destructive/20"
          }`}
        >
          {message.type === "success" ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertTriangle className="w-5 h-5 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-2">
        <button
          onClick={() => setActiveTab("billing")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${
            activeTab === "billing"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Calendar className="w-4 h-4" />
          1. Due Date & Grace Period
        </button>
        <button
          onClick={() => setActiveTab("penalty")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${
            activeTab === "penalty"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          2. ₹100 Late-Payment Penalty
        </button>
        <button
          onClick={() => setActiveTab("approval")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${
            activeTab === "approval"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Lock className="w-4 h-4" />
          3. Two-Person Expense Approval
        </button>
        <button
          onClick={() => setActiveTab("backups")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${
            activeTab === "backups"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Database className="w-4 h-4" />
          4. Daily Automated Backups
        </button>
      </div>

      {/* TAB 1: MAINTENANCE DUE DATE & BILLING POLICY */}
      {activeTab === "billing" && (
        <form onSubmit={handleSettingsSubmit} className="space-y-6">
          <div className="bg-card rounded-2xl border border-border p-6 shadow-sm space-y-6">
            <div className="border-b border-border pb-4">
              <h2 className="text-lg font-bold text-foreground">Maintenance Due Date & Grace-Period Policy</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Configure the mandatory society maintenance collection schedule. Due on the <strong>10th of every month</strong>.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Due Day */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-foreground">
                  Monthly Due Day (Day of Month)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    name="billing_due_day"
                    min="1"
                    max="28"
                    defaultValue={settings.billing_due_day || "10"}
                    required
                    className="w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary/20"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                    th of Month
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Maintenance is officially due on the <strong>10th</strong> of each month for all 192 units.
                </p>
              </div>

              {/* Grace Period */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-foreground">
                  Approved Grace Period (Days)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    name="billing_grace_period_days"
                    min="0"
                    max="30"
                    defaultValue={settings.billing_grace_period_days || "0"}
                    required
                    className="w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary/20"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                    Days
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  No grace period is assumed unless the committee explicitly confirms one (default: 0 days).
                </p>
              </div>
            </div>

            {/* Prospective Policy Notice */}
            <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs text-blue-700 dark:text-blue-300 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <Clock className="w-4 h-4" /> Prospective Policy Notice
              </p>
              <p>
                All due date and grace period adjustments apply prospectively to new bill generation cycles.
                Past finalized billing periods remain unchanged to preserve audit trails.
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isPending}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow transition-colors disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {isPending ? "Saving Policy..." : "Save Due Date Policy"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: ₹100 LATE-PAYMENT PENALTY */}
      {activeTab === "penalty" && (
        <form onSubmit={handleSettingsSubmit} className="space-y-6">
          <div className="bg-card rounded-2xl border border-border p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="text-lg font-bold text-foreground">Configurable ₹100 Late-Payment Penalty</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Proposed overdue penalty is ₹100. Kept disabled until explicitly approved by committee resolution.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleApplyPenalties}
                  disabled={isPending || settings.late_penalty_enabled !== "true"}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-colors disabled:opacity-40"
                >
                  <Zap className="w-3.5 h-3.5" />
                  Evaluate Overdue Bills Now
                </button>
              </div>
            </div>

            {/* Enable/Disable Toggle Card */}
            <div className="p-4 rounded-xl border border-border bg-muted/30 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-sm font-bold text-foreground">Penalty Activation Status</span>
                <p className="text-xs text-muted-foreground">
                  Until the committee confirms the penalty frequency and required details, penalties remain inactive.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  name="late_penalty_enabled"
                  value="true"
                  defaultChecked={settings.late_penalty_enabled === "true"}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Penalty Amount */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-foreground">
                  Penalty Amount (in ₹)
                </label>
                <input
                  type="number"
                  name="late_penalty_amount_paise"
                  min="0"
                  step="1"
                  defaultValue={parseInt(settings.late_penalty_amount_paise || "10000", 10) / 100}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary/20"
                  onChange={(e) => {
                    const hidden = document.getElementById("hidden_penalty_amount") as HTMLInputElement;
                    if (hidden) hidden.value = String(Math.round(parseFloat(e.target.value || "0") * 100));
                  }}
                />
                <input
                  type="hidden"
                  id="hidden_penalty_amount"
                  name="late_penalty_amount_paise"
                  defaultValue={settings.late_penalty_amount_paise || "10000"}
                />
                <p className="text-xs text-muted-foreground">Default: ₹100 per overdue monthly bill.</p>
              </div>

              {/* Frequency */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-foreground">
                  Penalty Frequency
                </label>
                <select
                  name="late_penalty_frequency"
                  defaultValue={settings.late_penalty_frequency || "ONCE_PER_BILL"}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-background"
                >
                  <option value="ONCE_PER_BILL">Once per overdue monthly bill</option>
                  <option value="RECURRING_MONTHLY">Recurring monthly while unpaid</option>
                </select>
                <p className="text-xs text-muted-foreground">Select frequency approved by committee.</p>
              </div>

              {/* Penalty Grace Days */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-foreground">
                  Penalty Grace Period (Days)
                </label>
                <input
                  type="number"
                  name="late_penalty_grace_days"
                  min="0"
                  max="30"
                  defaultValue={settings.late_penalty_grace_days || "0"}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-background"
                />
                <p className="text-xs text-muted-foreground">Days past the 10th before penalty is applied.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Effective Date */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-foreground">
                  Prospective Effective Date
                </label>
                <input
                  type="date"
                  name="late_penalty_effective_date"
                  defaultValue={settings.late_penalty_effective_date || ""}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-background"
                />
                <p className="text-xs text-muted-foreground">
                  <strong>Non-retroactive rule:</strong> Only bills due on or after this date will incur penalties.
                </p>
              </div>

              {/* Partial Payment Treatment */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-foreground">
                  Partial-Payment Treatment
                </label>
                <select
                  name="late_penalty_partial_payment"
                  defaultValue={settings.late_penalty_partial_payment || "APPLY_ON_REMAINING"}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-background"
                >
                  <option value="APPLY_ON_REMAINING">Apply full ₹100 if any balance remains overdue</option>
                  <option value="NO_PENALTY_IF_PARTIAL">Waive penalty if at least 50% paid</option>
                </select>
                <p className="text-xs text-muted-foreground">Handling rule for partially paid bills.</p>
              </div>
            </div>

            {/* Policy Notes */}
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-foreground">
                Committee Resolution Notes
              </label>
              <textarea
                name="late_penalty_policy_notes"
                rows={2}
                defaultValue={settings.late_penalty_policy_notes || ""}
                placeholder="e.g. Approved in AGM meeting dated Oct 2026. Non-retroactive application."
                className="w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-background"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isPending}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow transition-colors disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {isPending ? "Saving Penalty Settings..." : "Save Penalty Settings"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: TWO-PERSON EXPENSE APPROVAL */}
      {activeTab === "approval" && (
        <form onSubmit={handleSettingsSubmit} className="space-y-6">
          <div className="bg-card rounded-2xl border border-border p-6 shadow-sm space-y-6">
            <div className="border-b border-border pb-4">
              <h2 className="text-lg font-bold text-foreground">Two-Person Expense Approval Governance</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Enforces strict segregation of duties for all society expenditures.
              </p>
            </div>

            {/* Two-Person Approval Policy Banner */}
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300 space-y-2">
              <p className="font-bold text-sm flex items-center gap-1.5">
                <Lock className="w-4 h-4" /> Active Two-Person Approval Rule
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>One authorized committee member records and submits an expense voucher.</li>
                <li>A second authorized committee member must review and approve or reject it.</li>
                <li><strong>Strict Constraint:</strong> The creator cannot approve their own expense voucher under any circumstance.</li>
                <li>Only approved expenses are deducted from fund balances and reported in official accounts.</li>
              </ul>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Emergency Workflow Allowed */}
              <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-bold text-foreground">Emergency Workflow</span>
                    <p className="text-xs text-muted-foreground">
                      Allows immediate recording for critical urgent repairs (e.g. lift stoppage, water pump failure).
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    name="expense_emergency_allowed"
                    value="true"
                    defaultChecked={settings.expense_emergency_allowed !== "false"}
                    className="w-5 h-5 rounded text-primary"
                  />
                </div>
              </div>

              {/* Emergency Max Ceiling */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-foreground">
                  Emergency Expense Ceiling (in ₹)
                </label>
                <input
                  type="number"
                  name="expense_emergency_max_paise"
                  min="1000"
                  step="500"
                  defaultValue={parseInt(settings.expense_emergency_max_paise || "2500000", 10) / 100}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-background"
                  onChange={(e) => {
                    const hidden = document.getElementById("hidden_emergency_max") as HTMLInputElement;
                    if (hidden) hidden.value = String(Math.round(parseFloat(e.target.value || "0") * 100));
                  }}
                />
                <input
                  type="hidden"
                  id="hidden_emergency_max"
                  name="expense_emergency_max_paise"
                  defaultValue={settings.expense_emergency_max_paise || "2500000"}
                />
                <p className="text-xs text-muted-foreground">Maximum allowable expenditure without prior dual approval (default: ₹25,000).</p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isPending}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow transition-colors disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {isPending ? "Saving Approval Policy..." : "Save Approval Policy"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 4: DAILY AUTOMATED BACKUPS */}
      {activeTab === "backups" && (
        <div className="space-y-6">
          <form onSubmit={handleSettingsSubmit} className="bg-card rounded-2xl border border-border p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="text-lg font-bold text-foreground">Automated Daily Backups & Disaster Recovery</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Cryptographically verified database snapshots with automated SHA-256 checksums and restore safety barriers.
                </p>
              </div>

              <button
                type="button"
                onClick={handleRunBackup}
                disabled={isPending}
                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow transition-colors"
              >
                <Database className="w-4 h-4" />
                {isPending ? "Backing Up..." : "Take Verified Backup Now"}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Daily Schedule Toggle */}
              <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-foreground">Daily Automated Schedule</span>
                  <input
                    type="checkbox"
                    name="backup_automated_daily_enabled"
                    value="true"
                    defaultChecked={settings.backup_automated_daily_enabled !== "false"}
                    className="w-5 h-5 rounded text-primary"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Executes every midnight/02:00 AM covering flats, bills, payments, ledgers, and audit logs.
                </p>
              </div>

              {/* Schedule Time */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-foreground">
                  Scheduled Daily Time
                </label>
                <input
                  type="time"
                  name="backup_daily_schedule_time"
                  defaultValue={settings.backup_daily_schedule_time || "02:00"}
                  className="w-full px-4 py-2 text-sm rounded-xl border border-border bg-background"
                />
                <p className="text-xs text-muted-foreground">Indian Standard Time (IST).</p>
              </div>

              {/* Retention Days */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-foreground">
                  Retention Period (Days)
                </label>
                <input
                  type="number"
                  name="backup_retention_days"
                  min="7"
                  max="365"
                  defaultValue={settings.backup_retention_days || "30"}
                  className="w-full px-4 py-2 text-sm rounded-xl border border-border bg-background"
                />
                <p className="text-xs text-muted-foreground">Historical snapshots retention window.</p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isPending}
                className="flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow transition-colors disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {isPending ? "Saving Backup Schedule..." : "Save Backup Schedule"}
              </button>
            </div>
          </form>

          {/* Backup History Table */}
          <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-foreground">Historical Backup Snapshots & Verification Log</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Every snapshot is verified via SHA-256 cryptographic hash immediately upon disk write.
                </p>
              </div>
              <span className="text-xs font-mono text-muted-foreground">{backups.length} archived files</span>
            </div>

            {backups.length === 0 ? (
              <div className="text-center py-12 text-sm text-muted-foreground">
                No backup records in database yet. Click &ldquo;Take Verified Backup Now&rdquo; to create your first snapshot.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/50 border-b border-border text-xs uppercase font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">File Name</th>
                      <th className="px-4 py-3">Trigger Type</th>
                      <th className="px-4 py-3">Size</th>
                      <th className="px-4 py-3">Records</th>
                      <th className="px-4 py-3">SHA-256 Checksum</th>
                      <th className="px-4 py-3">Verification</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {backups.map((b) => (
                      <tr key={b.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                          {formatDateTime(b.createdAt)}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-medium text-foreground max-w-[200px] truncate">
                          {b.fileName}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              b.triggerType === "AUTOMATED_DAILY"
                                ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                                : b.triggerType === "PRE_RESTORE"
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                : "bg-purple-500/10 text-purple-600 dark:text-purple-400"
                            }`}
                          >
                            {b.triggerType}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {(b.fileSizeBytes / 1024).toFixed(1)} KB
                        </td>
                        <td className="px-4 py-3 font-medium text-foreground text-xs">
                          {b.recordCount} entities
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground max-w-[140px] truncate" title={b.checksumSha256}>
                          {b.checksumSha256.slice(0, 12)}...
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                              b.status === "VERIFIED"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                : "bg-destructive/10 text-destructive"
                            }`}
                          >
                            {b.status === "VERIFIED" ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                            {b.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleVerifyBackup(b.id)}
                              disabled={isPending}
                              className="px-2.5 py-1 text-xs font-medium rounded-md border border-border hover:bg-muted text-foreground transition-colors"
                              title="Re-verify physical file hash"
                            >
                              Verify
                            </button>
                            <button
                              onClick={() => setShowRestoreModal(b)}
                              className="px-2.5 py-1 text-xs font-semibold rounded-md bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors"
                              title="Restore database to this snapshot"
                            >
                              Restore
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* RESTORE SAFETY CONFIRMATION MODAL */}
      {showRestoreModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-destructive/30 shadow-2xl max-w-lg w-full p-6 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 text-destructive border-b border-border pb-3">
              <AlertTriangle className="w-6 h-6" />
              <div>
                <h3 className="text-lg font-bold">Database Restoration Safeguard</h3>
                <p className="text-xs text-muted-foreground">Shagun Saral 207 Disaster Recovery</p>
              </div>
            </div>

            <div className="space-y-3 text-sm text-foreground">
              <p>
                You are about to restore the society database from snapshot:
              </p>
              <div className="p-3 rounded-xl bg-muted/40 font-mono text-xs space-y-1">
                <p><strong>File:</strong> {showRestoreModal.fileName}</p>
                <p><strong>Created:</strong> {formatDateTime(showRestoreModal.createdAt)}</p>
                <p><strong>Checksum:</strong> {showRestoreModal.checksumSha256}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300">
                <strong>Safety Precaution:</strong> A fresh safety backup snapshot will automatically be taken immediately before restoration begins.
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1.5">
                  Type <strong>CONFIRM_RESTORE</strong> to authorize:
                </label>
                <input
                  type="text"
                  value={restoreConfirmText}
                  onChange={(e) => setRestoreConfirmText(e.target.value)}
                  placeholder="CONFIRM_RESTORE"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-border bg-background font-mono"
                />
              </div>
            </div>

            <form onSubmit={handleRestoreSubmit} className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowRestoreModal(null);
                  setRestoreConfirmText("");
                }}
                className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={restoreConfirmText !== "CONFIRM_RESTORE" || isPending}
                className="px-5 py-2 text-sm font-semibold rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-40 shadow-sm"
              >
                {isPending ? "Restoring..." : "Authorize Restore"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
