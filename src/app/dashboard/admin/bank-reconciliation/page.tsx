"use client";

import { useEffect, useState, useTransition } from "react";
import {
  getBankAccounts,
  getBankReconciliationSummary,
  recordBankReconciliation,
  createBankAccount,
  addBankStatementTransaction,
} from "@/actions/bank";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  Landmark,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  PlusCircle,
  FileCheck2,
  RefreshCw,
  Scale,
  Wallet,
  ArrowRight,
  History,
  Coins,
  Receipt,
  FileSpreadsheet,
} from "lucide-react";

export default function BankReconciliationPage() {
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>("");
  const [summary, setSummary] = useState<any>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Modals
  const [showReconcileModal, setShowReconcileModal] = useState(false);
  const [showAddAccountModal, setShowAddAccountModal] = useState(false);
  const [showAddTxModal, setShowAddTxModal] = useState(false);

  // Transitions
  const [isPending, startTransition] = useTransition();

  const loadData = async (accountId?: string) => {
    setLoading(true);
    const accRes = await getBankAccounts();
    if (accRes.error) {
      setMessage({ type: "error", text: accRes.error });
      setLoading(false);
      return;
    }

    if (accRes.data) {
      setAccounts(accRes.data);
      const activeId = accountId || selectedAccountId || accRes.data[0]?.id;
      setSelectedAccountId(activeId);

      const sumRes = await getBankReconciliationSummary(activeId);
      if (sumRes.success) {
        setSummary(sumRes.data);
      } else if (sumRes.error) {
        setMessage({ type: "error", text: sumRes.error });
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAccountChange = (id: string) => {
    setSelectedAccountId(id);
    loadData(id);
  };

  const handleRecordSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.set("bankAccountId", selectedAccountId);

    startTransition(async () => {
      setMessage(null);
      const res = await recordBankReconciliation(formData);
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: "success", text: res.message || "Reconciliation saved successfully." });
        setShowReconcileModal(false);
        await loadData(selectedAccountId);
      }
    });
  };

  const handleAddAccountSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      setMessage(null);
      const res = await createBankAccount(formData);
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: "success", text: res.message || "Account added successfully." });
        setShowAddAccountModal(false);
        await loadData();
      }
    });
  };

  const handleAddTxSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.set("bankAccountId", selectedAccountId);

    startTransition(async () => {
      setMessage(null);
      const res = await addBankStatementTransaction(formData);
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: "success", text: res.message || "Statement entry recorded." });
        setShowAddTxModal(false);
        await loadData(selectedAccountId);
      }
    });
  };

  // Reconciled balance calculations from new repaired action
  const bookBalancePaise = summary?.ledger?.closingBookBalancePaise ?? summary?.ledgerBalancePaise ?? 0;
  const statementBalancePaise = summary?.reconciliation?.statementBalancePaise ?? summary?.statementBalancePaise ?? 0;
  const differencePaise = summary?.reconciliation?.differencePaise ?? summary?.differencePaise ?? 0;
  const isBalanced = differencePaise === 0;

  const totalBankCreditsPaise = summary?.ledger?.totalBankCreditsPaise ?? 0;
  const totalBankDebitsPaise = summary?.ledger?.totalBankDebitsPaise ?? 0;
  const cashInHandBalancePaise = summary?.cash?.cashInHandBalancePaise ?? 0;
  const pendingLiabilitiesPaise = summary?.liabilities?.pendingExpensesPaise ?? 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Banner & Security Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
              <Landmark className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Society Bank Balance & Reconciliation
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <ShieldCheck className="w-3.5 h-3.5" /> Committee Restricted
                </span>
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">
                Compare verified physical bank statements against Shagun Saral 207 General Society Ledger.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => loadData(selectedAccountId)}
            disabled={loading || isPending}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border border-border bg-card hover:bg-muted text-foreground transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            onClick={() => setShowAddAccountModal(true)}
            className="flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg border border-border bg-card hover:bg-muted text-foreground transition-colors"
          >
            <PlusCircle className="w-4 h-4 text-primary" />
            Add Account
          </button>
          <button
            onClick={() => setShowReconcileModal(true)}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm transition-colors"
          >
            <FileCheck2 className="w-4 h-4" />
            Record Statement
          </button>
        </div>
      </div>

      {/* Notifications */}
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

      {/* Account Selector Tabs */}
      {accounts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 bg-card p-2 rounded-xl border border-border">
          <span className="text-xs font-semibold uppercase text-muted-foreground px-2">Account:</span>
          {accounts.map((acc) => (
            <button
              key={acc.id}
              onClick={() => handleAccountChange(acc.id)}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                selectedAccountId === acc.id
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              <Landmark className="w-3.5 h-3.5" />
              <span>{acc.bankName}</span>
              <span className="opacity-75 font-mono">({acc.accountNumber.slice(-4)})</span>
            </button>
          ))}
        </div>
      )}

      {/* Primary KPI Reconciliation Cards (Section 8 D requirements) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Card 1: Society Bank Book Balance */}
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Bank Book Balance</span>
            <Scale className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl font-black text-foreground">
            {formatCurrency(bookBalancePaise)}
          </div>
          <div className="text-[11px] text-muted-foreground pt-1 border-t border-border/60 space-y-0.5">
            <p className="flex justify-between">
              <span>Credits (Inflow):</span>
              <strong className="text-emerald-600 dark:text-emerald-400">+{formatCurrency(totalBankCreditsPaise)}</strong>
            </p>
            <p className="flex justify-between">
              <span>Debits (Outflow):</span>
              <strong className="text-red-600 dark:text-red-400">-{formatCurrency(totalBankDebitsPaise)}</strong>
            </p>
          </div>
        </div>

        {/* Card 2: Verified Bank Statement */}
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Bank Statement Balance</span>
            <Landmark className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {formatCurrency(statementBalancePaise)}
          </div>
          <p className="text-[11px] text-muted-foreground pt-1 border-t border-border/60">
            {summary?.reconciliation?.lastReconciliationDate || summary?.lastStatementDate
              ? `Verified: ${formatDate(summary?.reconciliation?.lastReconciliationDate || summary?.lastStatementDate)}`
              : "No statement recorded yet"}
          </p>
        </div>

        {/* Card 3: Difference / Reconciliation Status */}
        <div
          className={`rounded-2xl border p-5 shadow-sm space-y-2 ${
            isBalanced
              ? "bg-emerald-500/5 border-emerald-500/20"
              : "bg-amber-500/5 border-amber-500/20"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Reconciliation Variance
            </span>
            {isBalanced ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            )}
          </div>
          <div
            className={`text-2xl font-black ${
              isBalanced
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-amber-600 dark:text-amber-400"
            }`}
          >
            {formatCurrency(Math.abs(differencePaise))}
          </div>
          <p className="text-[11px] text-muted-foreground pt-1 border-t border-border/60">
            {isBalanced
              ? "100% Reconciled (No variance)"
              : differencePaise > 0
              ? "Bank statement exceeds book balance"
              : "Book balance exceeds bank statement"}
          </p>
        </div>

        {/* Card 4: Cash in Hand (Displayed Separately - Section 8 D) */}
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Cash in Hand</span>
            <Coins className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">
            {formatCurrency(cashInHandBalancePaise)}
          </div>
          <p className="text-[11px] text-muted-foreground pt-1 border-t border-border/60">
            Physical cash balance (Strictly segregated from bank accounts)
          </p>
        </div>

        {/* Card 5: Pending Liabilities (Displayed Separately - Section 8 D) */}
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Pending Liabilities</span>
            <Receipt className="w-4 h-4 text-red-500" />
          </div>
          <div className="text-2xl font-black text-red-600 dark:text-red-400">
            {formatCurrency(pendingLiabilitiesPaise)}
          </div>
          <p className="text-[11px] text-muted-foreground pt-1 border-t border-border/60">
            {summary?.liabilities?.pendingCount ?? 0} unapproved expenses awaiting committee review
          </p>
        </div>
      </div>

      {/* Bank Statement Transactions Ledger (Section 8 B) */}
      <div className="bg-card rounded-2xl border border-border shadow-sm p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            <div>
              <h2 className="text-base font-bold text-foreground">Bank Statement Transactions Ledger</h2>
              <p className="text-xs text-muted-foreground">
                Imported and recorded statement transactions for account matching.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowAddTxModal(true)}
            className="btn btn-outline py-1.5 px-3 text-xs flex items-center gap-1.5 self-start sm:self-auto"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Add Statement Entry</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/50 border-b border-border uppercase font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Description</th>
                <th className="px-4 py-2.5">Reference #</th>
                <th className="px-4 py-2.5 text-right">Debit (Out)</th>
                <th className="px-4 py-2.5 text-right">Credit (In)</th>
                <th className="px-4 py-2.5">Match Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {summary?.statementTransactions && summary.statementTransactions.length > 0 ? (
                summary.statementTransactions.map((tx: any) => (
                  <tr key={tx.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-medium whitespace-nowrap">{formatDate(tx.transactionDate)}</td>
                    <td className="px-4 py-2.5">{tx.description}</td>
                    <td className="px-4 py-2.5 font-mono text-muted-foreground">{tx.referenceNumber || "-"}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-red-600 dark:text-red-400">
                      {tx.debitPaise > 0 ? formatCurrency(tx.debitPaise) : "-"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                      {tx.creditPaise > 0 ? formatCurrency(tx.creditPaise) : "-"}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          tx.isMatched
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {tx.isMatched ? "MATCHED" : "UNMATCHED"}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-muted-foreground italic">
                    No bank statement entries recorded yet. Use &ldquo;Add Statement Entry&rdquo; to input statement lines.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Funds Breakdown */}
      {summary?.funds && summary.funds.length > 0 && (
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-primary" />
              <h2 className="text-base font-bold text-foreground">Dedicated Reserve & Operating Funds</h2>
            </div>
            <span className="text-xs text-muted-foreground">Ring-fenced allocations</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {summary.funds.map((f: any) => (
              <div key={f.id} className="p-3.5 rounded-xl bg-muted/40 border border-border/60">
                <p className="text-xs text-muted-foreground font-medium">{f.name}</p>
                <p className="text-lg font-bold text-foreground mt-1">{formatCurrency(f.balance)}</p>
                <span className="text-[10px] font-semibold text-primary uppercase">
                  {f.isRestricted ? "Restricted Reserve" : "General Reserve"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Past Reconciliation Records */}
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden space-y-4 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-primary" />
            <h2 className="text-base font-bold text-foreground">Audit Trail & Verification Records</h2>
          </div>
          <span className="text-xs text-muted-foreground font-mono">
            {summary?.reconciliations?.length || 0} entries
          </span>
        </div>

        {summary?.reconciliations?.length === 0 ? (
          <div className="text-center py-12 text-sm text-muted-foreground">
            No bank reconciliation logs recorded yet. Use &ldquo;Record Statement&rdquo; to add one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 border-b border-border text-xs uppercase font-semibold text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Audit Date</th>
                  <th className="px-4 py-3">Statement Period End</th>
                  <th className="px-4 py-3">Statement Balance</th>
                  <th className="px-4 py-3">Ledger Balance</th>
                  <th className="px-4 py-3">Variance</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Auditor / Committee</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {summary?.reconciliations?.map((rec: any) => (
                  <tr key={rec.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(rec.createdAt)}</td>
                    <td className="px-4 py-3 font-medium text-foreground">{formatDate(rec.periodEnd)}</td>
                    <td className="px-4 py-3 font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(rec.statementBalance)}
                    </td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">
                      {formatCurrency(rec.ledgerBalance)}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold">
                      <span className={rec.difference === 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600"}>
                        {formatCurrency(Math.abs(rec.difference))}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                          rec.status === "RECONCILED"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : rec.status === "PENDING_REVIEW"
                            ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                            : "bg-destructive/10 text-destructive"
                        }`}
                      >
                        {rec.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {rec.reconciler?.name || "Committee Admin"}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-xs truncate">
                      {rec.notes || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: Record Statement */}
      {showReconcileModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border shadow-2xl max-w-lg w-full p-6 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-bold text-foreground">Record Bank Statement</h3>
              </div>
              <button
                onClick={() => setShowReconcileModal(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRecordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                  Bank Account
                </label>
                <select
                  value={selectedAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.bankName} — A/C ending in {acc.accountNumber.slice(-4)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                  Statement Closing Date
                </label>
                <input
                  type="date"
                  name="statementDate"
                  defaultValue={new Date().toISOString().split("T")[0]}
                  required
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                  Verified Statement Balance (in ₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="statementBalance"
                  placeholder="e.g. 524000.00"
                  required
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                  Audit Notes / Reason for Any Discrepancy
                </label>
                <textarea
                  name="notes"
                  rows={3}
                  placeholder="e.g. Uncredited cheque ₹10,000 cleared next month; bank interest credited."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReconcileModal(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-5 py-2 text-sm font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {isPending ? "Recording..." : "Save Verification"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add Bank Account */}
      {showAddAccountModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border shadow-2xl max-w-lg w-full p-6 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-bold text-foreground">Add Society Bank Account</h3>
              </div>
              <button
                onClick={() => setShowAddAccountModal(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddAccountSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                  Bank Name
                </label>
                <input
                  type="text"
                  name="bankName"
                  placeholder="e.g. State Bank of India, HDFC Bank"
                  required
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                    Account Number
                  </label>
                  <input
                    type="text"
                    name="accountNumber"
                    placeholder="e.g. 40928371920"
                    required
                    className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                    Account Type
                  </label>
                  <select
                    name="accountType"
                    defaultValue="CURRENT"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                  >
                    <option value="CURRENT">Current Account</option>
                    <option value="SAVINGS">Savings Account</option>
                    <option value="FIXED_DEPOSIT">Fixed Deposit (FD)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                    Branch
                  </label>
                  <input
                    type="text"
                    name="branch"
                    placeholder="e.g. Gandhinagar Sec 11"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                    IFSC Code
                  </label>
                  <input
                    type="text"
                    name="ifscCode"
                    placeholder="e.g. SBIN0001234"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                  Initial Statement Balance (in ₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="initialBalance"
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddAccountModal(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-5 py-2 text-sm font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {isPending ? "Creating..." : "Add Bank Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add Statement Entry */}
      {showAddTxModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border shadow-2xl max-w-lg w-full p-6 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-bold text-foreground">Add Bank Statement Entry</h3>
              </div>
              <button
                onClick={() => setShowAddTxModal(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddTxSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                    Transaction Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="transactionDate"
                    defaultValue={new Date().toISOString().split("T")[0]}
                    required
                    className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                    Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="type"
                    defaultValue="CREDIT"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                  >
                    <option value="CREDIT">Credit (Money In / Deposit)</option>
                    <option value="DEBIT">Debit (Money Out / Withdrawal)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                  Amount (in ₹) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  name="amountRupees"
                  placeholder="e.g. 3000.00"
                  required
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                  Description / Narration <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="description"
                  placeholder="e.g. UPI/P2A/382910/Maint Flat A-101"
                  required
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                  Reference / Cheque Number
                </label>
                <input
                  type="text"
                  name="referenceNumber"
                  placeholder="e.g. UPI39201920 / CHQ00123"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background font-mono"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddTxModal(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-5 py-2 text-sm font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {isPending ? "Recording..." : "Record Entry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
