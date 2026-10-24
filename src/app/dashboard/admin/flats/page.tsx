"use client";

import { useEffect, useState, useTransition } from "react";
import { getFlatMapping, updateFlatMapping } from "@/actions/flats";
import { Building2, Search, Save, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";

interface FlatItem {
  id: string;
  flatCode: string;
  flatNumber: number | string;
  floor: number;
  block?: {
    name: string;
  };
}

export default function FlatMappingPage() {
  const [flats, setFlats] = useState<FlatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedBlock, setSelectedBlock] = useState("ALL");
  const [updates, setUpdates] = useState<Record<string, { flatCode: string; flatNumber: string }>>({});
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadData = async () => {
    setLoading(true);
    const res = await getFlatMapping();
    if (res.error) {
      setMessage({ type: "error", text: res.error });
    } else if (res.data) {
      setFlats(res.data as unknown as FlatItem[]);
      const init: Record<string, { flatCode: string; flatNumber: string }> = {};
      res.data.forEach((f: any) => {
        init[f.id] = { flatCode: f.flatCode, flatNumber: String(f.flatNumber) };
      });
      setUpdates(init);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleChange = (id: string, field: "flatCode" | "flatNumber", value: string) => {
    setUpdates((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: value,
      },
    }));
  };

  const handleSave = () => {
    startTransition(async () => {
      setMessage(null);
      const payload = Object.entries(updates).map(([flatId, val]) => ({
        flatId,
        flatCode: val.flatCode,
        flatNumber: val.flatNumber,
      }));
      const res = await updateFlatMapping(payload);
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: "success", text: res.message || "Flat mapping saved successfully!" });
        await loadData();
      }
    });
  };

  const filteredFlats = flats.filter((f) => {
    const matchesBlock = selectedBlock === "ALL" || f.block?.name === selectedBlock;
    const matchesSearch =
      f.flatCode.toLowerCase().includes(search.toLowerCase()) ||
      String(f.flatNumber).toLowerCase().includes(search.toLowerCase()) ||
      (f.block?.name || "").toLowerCase().includes(search.toLowerCase());
    return matchesBlock && matchesSearch;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-7 h-7 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Flat Mapping Administration</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Configure official unit codes and flat numbers across all 192 units (Blocks A, B, C, D).
          </p>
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
            onClick={handleSave}
            disabled={loading || isPending}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isPending ? "Saving Changes..." : "Save All Changes"}
          </button>
        </div>
      </div>

      {/* Status Messages */}
      {message && (
        <div
          className={`flex items-center gap-3 p-4 rounded-xl text-sm font-medium transition-all ${
            message.type === "success"
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
              : "bg-destructive/10 text-destructive border border-destructive/20"
          }`}
        >
          {message.type === "success" ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-card p-4 rounded-xl border border-border shadow-sm">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-semibold uppercase text-muted-foreground whitespace-nowrap">Filter Block:</span>
          {["ALL", "A", "B", "C", "D"].map((b) => (
            <button
              key={b}
              onClick={() => setSelectedBlock(b)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                selectedBlock === b
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {b === "ALL" ? "All Blocks" : `Block ${b}`}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search flat code or number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition"
          />
        </div>
      </div>

      {/* Flat Data Table */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
            <RefreshCw className="w-6 h-6 animate-spin text-primary" />
            <p className="text-sm">Loading flat mappings from database...</p>
          </div>
        ) : filteredFlats.length === 0 ? (
          <div className="text-center py-12 text-sm text-muted-foreground">
            No flats found matching the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 border-b border-border text-xs uppercase font-semibold text-muted-foreground tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Block</th>
                  <th className="px-6 py-3.5">Floor</th>
                  <th className="px-6 py-3.5">Database Flat Code</th>
                  <th className="px-6 py-3.5">Database Flat Number</th>
                  <th className="px-6 py-3.5">Editable Flat Code</th>
                  <th className="px-6 py-3.5">Editable Flat Number</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredFlats.map((flat) => {
                  const currentCode = updates[flat.id]?.flatCode ?? flat.flatCode;
                  const currentNum = updates[flat.id]?.flatNumber ?? flat.flatNumber;
                  const isModified = currentCode !== flat.flatCode || currentNum !== flat.flatNumber;

                  return (
                    <tr
                      key={flat.id}
                      className={`hover:bg-muted/30 transition-colors ${
                        isModified ? "bg-amber-500/5 dark:bg-amber-400/5" : ""
                      }`}
                    >
                      <td className="px-6 py-3 font-semibold text-foreground">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary">
                          Block {flat.block?.name || "N/A"}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-muted-foreground font-medium">Floor {flat.floor}</td>
                      <td className="px-6 py-3 font-mono text-muted-foreground">{flat.flatCode}</td>
                      <td className="px-6 py-3 font-mono text-muted-foreground">{flat.flatNumber}</td>
                      <td className="px-6 py-3">
                        <input
                          type="text"
                          className="w-36 px-2.5 py-1 text-sm font-mono rounded-md border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                          value={currentCode}
                          onChange={(e) => handleChange(flat.id, "flatCode", e.target.value)}
                        />
                      </td>
                      <td className="px-6 py-3">
                        <input
                          type="text"
                          className="w-36 px-2.5 py-1 text-sm font-mono rounded-md border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                          value={currentNum}
                          onChange={(e) => handleChange(flat.id, "flatNumber", e.target.value)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
