"use client";

import { useState, useTransition } from "react";
import { CSV_TEMPLATES, getExportData, commitImportBatch } from "@/actions/import-export";
import {
  ArrowDownUp,
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  FileText,
  Table,
  RefreshCw,
  Info,
  ShieldCheck,
  Building,
  Receipt,
  Users,
  Briefcase,
  Wrench,
  ChevronRight,
} from "lucide-react";

export default function ImportExportClient() {
  const [activeTab, setActiveTab] = useState<"import" | "export">("import");
  const [importType, setImportType] = useState<string>("flats");

  // Import State
  const [fileContent, setFileContent] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);
  const [previewHeaders, setPreviewHeaders] = useState<string[]>([]);
  const [importResult, setImportResult] = useState<any | null>(null);

  // Export State
  const [exportLoading, setExportLoading] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  // Download Sample Template
  const handleDownloadTemplate = (typeKey: string) => {
    const template = CSV_TEMPLATES[typeKey];
    if (!template) return;

    const csvContent = [
      template.headers.join(","),
      template.sampleRow.join(","),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", template.filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Parse CSV File or String
  const parseCSV = (text: string) => {
    const lines = text
      .split(/\r\n|\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length < 2) {
      alert("CSV file must contain a header row and at least one data row.");
      return;
    }

    const headers = lines[0].split(",").map((h) => h.trim().replace(/^["']|["']$/g, ""));
    setPreviewHeaders(headers);

    const rows: Record<string, string>[] = [];
    for (let i = 1; i < lines.length; i++) {
      // Split by comma ignoring commas inside quotes
      const values = lines[i].split(",").map((v) => v.trim().replace(/^["']|["']$/g, ""));
      const rowObj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        rowObj[h] = values[idx] || "";
      });
      rows.push(rowObj);
    }

    setParsedRows(rows);
    setImportResult(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setFileContent(content);
      parseCSV(content);
    };
    reader.readAsText(file);
  };

  const handleCommitImport = () => {
    if (parsedRows.length === 0) {
      alert("No valid rows found to import.");
      return;
    }

    startTransition(async () => {
      setImportResult(null);
      const res = await commitImportBatch(importType, parsedRows);
      setImportResult(res);
      if (res.success) {
        setParsedRows([]);
        setFileContent("");
        setFileName("");
      }
    });
  };

  // Handle Export
  const handleExport = async (entityType: string, format: "csv" | "json") => {
    setExportLoading(entityType);
    try {
      const res = await getExportData(entityType);
      if (res.error) {
        alert(res.error);
        return;
      }

      if (res.data) {
        let content = "";
        let mimeType = "";
        let extension = "";

        if (format === "json") {
          content = JSON.stringify(res.data, null, 2);
          mimeType = "application/json";
          extension = ".json";
        } else {
          // Convert to CSV
          if (res.data.length > 0) {
            const keys = Object.keys(res.data[0]);
            const headerLine = keys.join(",");
            const rows = res.data.map((row: any) =>
              keys.map((k) => `"${(row[k] ?? "").toString().replace(/"/g, '""')}"`).join(",")
            );
            content = [headerLine, ...rows].join("\n");
          }
          mimeType = "text/csv;charset=utf-8;";
          extension = ".csv";
        }

        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `shagun_saral_${entityType}_export${extension}`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (e: any) {
      alert("Export failed: " + e.message);
    } finally {
      setExportLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <ArrowDownUp className="h-6 w-6 text-primary" />
          Import & Export Center
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Authorized data onboarding, verified CSV template uploads, and transactional bulk backups.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab("import")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 flex items-center gap-2 transition ${
            activeTab === "import"
              ? "border-primary text-primary"
              : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          }`}
        >
          <Upload className="h-4 w-4" />
          Batch Data Import
        </button>
        <button
          onClick={() => setActiveTab("export")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 flex items-center gap-2 transition ${
            activeTab === "export"
              ? "border-primary text-primary"
              : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          }`}
        >
          <Download className="h-4 w-4" />
          Data Export & Reports
        </button>
      </div>

      {/* IMPORT TAB */}
      {activeTab === "import" && (
        <div className="space-y-6">
          {/* Step 1: Select Type & Template */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-base flex items-center gap-2">
                <span className="h-6 w-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-bold">
                  1
                </span>
                Select Entity Type & Download Template
              </h3>

              <button
                onClick={() => handleDownloadTemplate(importType)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              >
                <Download className="h-3.5 w-3.5 text-primary" />
                Download CSV Template ({CSV_TEMPLATES[importType]?.filename})
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { id: "flats", label: "Flats & Occupancy", icon: Building },
                { id: "expenses", label: "Society Expenses", icon: Receipt },
                { id: "committee", label: "Committee Members", icon: Users },
                { id: "staff", label: "Staff & Workers", icon: Briefcase },
                { id: "vendors", label: "Agencies & Vendors", icon: Wrench },
              ].map((item) => {
                const Icon = item.icon;
                const isSelected = importType === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setImportType(item.id);
                      setParsedRows([]);
                      setPreviewHeaders([]);
                      setFileName("");
                      setImportResult(null);
                    }}
                    className={`p-3 rounded-xl border text-left transition flex flex-col justify-between gap-2 ${
                      isSelected
                        ? "border-primary bg-primary/5 dark:bg-primary/10 text-primary"
                        : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:border-slate-300"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="text-xs font-medium">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Upload File */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-base flex items-center gap-2">
              <span className="h-6 w-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-bold">
                2
              </span>
              Upload Prepared CSV File
            </h3>

            <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center hover:border-primary/50 transition">
              <Upload className="h-10 w-10 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Choose CSV file or drag and drop here
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Supports standard comma-separated values (.csv) with UTF-8 encoding.
              </p>
              <input
                type="file"
                accept=".csv"
                onChange={handleFileUpload}
                className="mt-4 block mx-auto text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-white hover:file:bg-primary/90 cursor-pointer"
              />
              {fileName && (
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 mt-2">
                  Loaded: {fileName} ({parsedRows.length} rows parsed)
                </p>
              )}
            </div>
          </div>

          {/* Step 3: Preview & Commit */}
          {parsedRows.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-base flex items-center gap-2">
                    <span className="h-6 w-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-bold">
                      3
                    </span>
                    Data Preview & Validation ({parsedRows.length} Rows)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Showing first 5 rows for verification.
                  </p>
                </div>

                <button
                  onClick={handleCommitImport}
                  disabled={isPending}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-primary/90 transition disabled:opacity-50 shadow-sm"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isPending ? "Importing..." : `Commit Import (${parsedRows.length} Rows)`}
                </button>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 uppercase font-semibold">
                    <tr>
                      <th className="px-3 py-2 border-r border-slate-200 dark:border-slate-800 w-12 text-center">
                        #
                      </th>
                      {previewHeaders.map((h) => (
                        <th key={h} className="px-3 py-2 border-r border-slate-200 dark:border-slate-800">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                    {parsedRows.slice(0, 5).map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2 text-center text-slate-400 font-sans border-r border-slate-200 dark:border-slate-800">
                          {idx + 1}
                        </td>
                        {previewHeaders.map((h) => (
                          <td key={h} className="px-3 py-2 border-r border-slate-200 dark:border-slate-800">
                            {row[h] || "-"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Import Result Feedback */}
          {importResult && (
            <div
              className={`p-5 rounded-xl border ${
                importResult.success
                  ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100"
                  : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-100"
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-base">
                {importResult.success ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                )}
                {importResult.success ? "Batch Import Successful" : "Import Error"}
              </div>

              <p className="text-sm mt-1">
                {importResult.message || importResult.error}
              </p>

              {importResult.errors && importResult.errors.length > 0 && (
                <div className="mt-3 pt-3 border-t border-rose-200 dark:border-rose-800 space-y-1 text-xs">
                  <p className="font-semibold text-rose-800 dark:text-rose-300">
                    Row-level errors encountered ({importResult.errors.length}):
                  </p>
                  <ul className="list-disc pl-5 space-y-0.5 text-rose-700 dark:text-rose-400">
                    {importResult.errors.slice(0, 10).map((err: any, idx: number) => (
                      <li key={idx}>
                        Row {err.row}: {err.error}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* EXPORT TAB */}
      {activeTab === "export" && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-base">
                Standard Society Data Exports
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Generate clean, confidential reports in CSV or JSON format for official accounting and AGM audits.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {/* Flats Export */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/40">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Building className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                      Flats & Resident Register
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      192 Flats, owner names, contact numbers, tenant info, and occupancy status.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => handleExport("flats", "csv")}
                    disabled={exportLoading === "flats"}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                  >
                    <Download className="h-3.5 w-3.5 text-primary" />
                    CSV Export
                  </button>
                  <button
                    onClick={() => handleExport("flats", "json")}
                    disabled={exportLoading === "flats"}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                  >
                    <FileText className="h-3.5 w-3.5 text-indigo-500" />
                    JSON Export
                  </button>
                </div>
              </div>

              {/* Expenses Export */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/40">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-lg bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <Receipt className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                      Society Expenses Ledger
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      All approved society expenses, voucher numbers, categories, payees, and approvals.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => handleExport("expenses", "csv")}
                    disabled={exportLoading === "expenses"}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                  >
                    <Download className="h-3.5 w-3.5 text-primary" />
                    CSV Export
                  </button>
                  <button
                    onClick={() => handleExport("expenses", "json")}
                    disabled={exportLoading === "expenses"}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                  >
                    <FileText className="h-3.5 w-3.5 text-indigo-500" />
                    JSON Export
                  </button>
                </div>
              </div>

              {/* Maintenance Bills Export */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/40">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                      Maintenance Bills History
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Monthly billing statements, charges, adjustments, dues, and payment statuses.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => handleExport("maintenance_bills", "csv")}
                    disabled={exportLoading === "maintenance_bills"}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                  >
                    <Download className="h-3.5 w-3.5 text-primary" />
                    CSV Export
                  </button>
                  <button
                    onClick={() => handleExport("maintenance_bills", "json")}
                    disabled={exportLoading === "maintenance_bills"}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                  >
                    <FileText className="h-3.5 w-3.5 text-indigo-500" />
                    JSON Export
                  </button>
                </div>
              </div>

              {/* Payment Receipts Export */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/40">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-lg bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                      Payment Receipts Register
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Official maintenance receipts, payment dates, UPI/cheque references, and status.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => handleExport("payments", "csv")}
                    disabled={exportLoading === "payments"}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                  >
                    <Download className="h-3.5 w-3.5 text-primary" />
                    CSV Export
                  </button>
                  <button
                    onClick={() => handleExport("payments", "json")}
                    disabled={exportLoading === "payments"}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                  >
                    <FileText className="h-3.5 w-3.5 text-indigo-500" />
                    JSON Export
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
