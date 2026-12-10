"use client";

import { useState, useTransition } from "react";
import { getAuditLogs } from "@/actions/audit";
import { formatDateTime } from "@/lib/utils";
import {
  FileText,
  Search,
  Filter,
  ShieldCheck,
  RefreshCw,
  Clock,
  User,
  ArrowRight,
  Eye,
  X,
  Database,
  History,
} from "lucide-react";

export default function AuditClient({ initialData }: { initialData: any }) {
  const [logs, setLogs] = useState<any[]>(initialData?.data || []);
  const [search, setSearch] = useState("");
  const [selectedAction, setSelectedAction] = useState("ALL");
  const [selectedEntity, setSelectedEntity] = useState("ALL");
  const [selectedLog, setSelectedLog] = useState<any | null>(null);

  const [isPending, startTransition] = useTransition();

  const handleRefresh = () => {
    startTransition(async () => {
      const res = await getAuditLogs({
        action: selectedAction,
        entityType: selectedEntity,
        search,
        limit: 100,
      });
      if (res.success && res.data) {
        setLogs(res.data);
      }
    });
  };

  const getActionColor = (action: string) => {
    switch (action) {
      case "CREATE":
        return "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800";
      case "UPDATE":
        return "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800";
      case "DELETE":
        return "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800";
      case "REVERSE":
        return "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800";
      case "APPROVE":
        return "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800";
      case "BACKUP":
      case "RESTORE":
        return "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800";
      default:
        return "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700";
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <History className="h-6 w-6 text-primary" />
            Security Audit Trail
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Immutable system activity log recording all creation, modification, payment reversals, and admin actions.
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={isPending}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-semibold rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition"
        >
          <RefreshCw className={`h-4 w-4 ${isPending ? "animate-spin" : ""}`} />
          Refresh Activity Log
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by reason, entity ID, or actor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleRefresh()}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedAction}
            onChange={(e) => setSelectedAction(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          >
            <option value="ALL">All Actions</option>
            <option value="CREATE">CREATE</option>
            <option value="UPDATE">UPDATE</option>
            <option value="DELETE">DELETE</option>
            <option value="REVERSE">REVERSE</option>
            <option value="APPROVE">APPROVE</option>
            <option value="BACKUP">BACKUP</option>
            <option value="RESTORE">RESTORE</option>
          </select>

          <button
            onClick={handleRefresh}
            className="px-4 py-2 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-primary/90 transition"
          >
            Filter
          </button>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 text-xs uppercase font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor / Admin</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity Type</th>
                <th className="px-4 py-3">Details / Mandatory Reason</th>
                <th className="px-4 py-3 text-right">Payload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No audit records match the current filter.
                  </td>
                </tr>
              ) : (
                logs.map((log: any) => (
                  <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td
                      suppressHydrationWarning
                      className="px-4 py-3 text-xs text-slate-500 font-mono whitespace-nowrap"
                    >
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-primary" />
                        <span>{log.actor?.name || log.actor?.email || "System"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 text-[11px] font-bold rounded-md border uppercase tracking-wider ${getActionColor(
                          log.action
                        )}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {log.entityType}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300 max-w-md">
                      {log.reason || "-"}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {(log.previousValue || log.newValue) && (
                        <button
                          onClick={() => setSelectedLog(log)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-100 dark:bg-slate-800 text-primary hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Diff
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payload / Diff Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto shadow-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Database className="h-5 w-5 text-primary" />
                  Audit Record Details ({selectedLog.action} {selectedLog.entityType})
                </h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  ID: {selectedLog.id} • Recorded: {formatDateTime(selectedLog.createdAt)}
                </p>
              </div>

              <button
                onClick={() => setSelectedLog(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs font-mono">
              {selectedLog.reason && (
                <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-lg font-sans">
                  <p className="text-xs font-semibold text-slate-500 uppercase">Reason / Note:</p>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-1">
                    {selectedLog.reason}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-semibold font-sans text-rose-600 dark:text-rose-400 uppercase mb-1">
                    Previous State
                  </p>
                  <div className="bg-slate-900 text-slate-100 p-3 rounded-lg overflow-x-auto max-h-60">
                    <pre>
                      {selectedLog.previousValue
                        ? JSON.stringify(JSON.parse(selectedLog.previousValue), null, 2)
                        : "(None / New Record)"}
                    </pre>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold font-sans text-emerald-600 dark:text-emerald-400 uppercase mb-1">
                    New / Current State
                  </p>
                  <div className="bg-slate-900 text-slate-100 p-3 rounded-lg overflow-x-auto max-h-60">
                    <pre>
                      {selectedLog.newValue
                        ? JSON.stringify(JSON.parse(selectedLog.newValue), null, 2)
                        : "(None / Deleted)"}
                    </pre>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 flex justify-end border-t border-slate-100 dark:border-slate-800 mt-4">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-xs rounded-lg hover:bg-slate-200"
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
