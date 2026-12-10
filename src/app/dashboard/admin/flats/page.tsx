"use client";

import { useEffect, useState, useTransition } from "react";
import { getFlatMapping, updateFlatMapping } from "@/actions/flats";
import { Building2, Search, Save, CheckCircle2, AlertCircle, RefreshCw, Mail, Phone, User } from "lucide-react";

interface FlatItem {
  id: string;
  flatCode: string;
  flatNumber: number | string;
  floor: number;
  ownerName?: string | null;
  ownerEmail?: string | null;
  ownerPhone?: string | null;
  block?: {
    name: string;
  };
}

export default function FlatMappingPage() {
  const [flats, setFlats] = useState<FlatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedBlock, setSelectedBlock] = useState("ALL");
  const [updates, setUpdates] = useState<
    Record<
      string,
      {
        flatCode: string;
        flatNumber: string;
        ownerEmail: string;
        ownerPhone: string;
        ownerName: string;
      }
    >
  >({});
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadData = async () => {
    setLoading(true);
    const res = await getFlatMapping();
    if (res.error) {
      setMessage({ type: "error", text: res.error });
    } else if (res.data) {
      setFlats(res.data as unknown as FlatItem[]);
      const init: Record<
        string,
        {
          flatCode: string;
          flatNumber: string;
          ownerEmail: string;
          ownerPhone: string;
          ownerName: string;
        }
      > = {};
      res.data.forEach((f: any) => {
        init[f.id] = {
          flatCode: f.flatCode,
          flatNumber: String(f.flatNumber),
          ownerEmail: f.ownerEmail || "",
          ownerPhone: f.ownerPhone || "",
          ownerName: f.ownerName || "",
        };
      });
      setUpdates(init);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleChange = (
    id: string,
    field: "flatCode" | "flatNumber" | "ownerEmail" | "ownerPhone" | "ownerName",
    value: string
  ) => {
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
        ownerEmail: val.ownerEmail,
        ownerPhone: val.ownerPhone,
        ownerName: val.ownerName,
      }));
      const res = await updateFlatMapping(payload);
      if (res.error) {
        setMessage({ type: "error", text: res.error });
      } else {
        setMessage({ type: "success", text: res.message || "Flat mapping and contact emails saved successfully!" });
        await loadData();
      }
    });
  };

  const filteredFlats = flats.filter((f) => {
    const matchesBlock = selectedBlock === "ALL" || f.block?.name === selectedBlock;
    const term = search.toLowerCase();
    const current = updates[f.id];
    const matchesSearch =
      f.flatCode.toLowerCase().includes(term) ||
      String(f.flatNumber).toLowerCase().includes(term) ||
      (f.block?.name || "").toLowerCase().includes(term) ||
      (current?.ownerEmail || f.ownerEmail || "").toLowerCase().includes(term) ||
      (current?.ownerName || f.ownerName || "").toLowerCase().includes(term);
    return matchesBlock && matchesSearch;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-7 h-7 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Flat Administration &amp; Directory</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Configure unit codes, flat numbers, and resident emails for automated maintenance reminders across all 192 flats.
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

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search flat code, name, email..."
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
                  <th className="px-4 py-3.5">Block / Floor</th>
                  <th className="px-4 py-3.5">Flat Code</th>
                  <th className="px-4 py-3.5">Flat Number</th>
                  <th className="px-4 py-3.5">Resident / Owner Name</th>
                  <th className="px-4 py-3.5">Email (For Reminders)</th>
                  <th className="px-4 py-3.5">Phone / WhatsApp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredFlats.map((flat) => {
                  const currentCode = updates[flat.id]?.flatCode ?? flat.flatCode;
                  const currentNum = updates[flat.id]?.flatNumber ?? flat.flatNumber;
                  const currentEmail = updates[flat.id]?.ownerEmail ?? (flat.ownerEmail || "");
                  const currentPhone = updates[flat.id]?.ownerPhone ?? (flat.ownerPhone || "");
                  const currentName = updates[flat.id]?.ownerName ?? (flat.ownerName || "");

                  const isModified =
                    currentCode !== flat.flatCode ||
                    currentNum !== flat.flatNumber ||
                    currentEmail !== (flat.ownerEmail || "") ||
                    currentPhone !== (flat.ownerPhone || "") ||
                    currentName !== (flat.ownerName || "");

                  return (
                    <tr
                      key={flat.id}
                      className={`hover:bg-muted/30 transition-colors ${
                        isModified ? "bg-amber-500/5 dark:bg-amber-400/5" : ""
                      }`}
                    >
                      <td className="px-4 py-3 font-semibold text-foreground">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary">
                          Block {flat.block?.name || "N/A"}
                        </span>
                        <span className="block text-[11px] font-normal text-muted-foreground mt-0.5">
                          Floor {flat.floor}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          className="w-24 px-2 py-1 text-xs font-mono rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                          value={currentCode}
                          onChange={(e) => handleChange(flat.id, "flatCode", e.target.value)}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          className="w-20 px-2 py-1 text-xs font-mono rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                          value={currentNum}
                          onChange={(e) => handleChange(flat.id, "flatNumber", e.target.value)}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          placeholder="Resident Name"
                          className="w-40 px-2.5 py-1 text-xs rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                          value={currentName}
                          onChange={(e) => handleChange(flat.id, "ownerName", e.target.value)}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="relative">
                          <input
                            type="email"
                            placeholder="resident@example.com"
                            className="w-56 pl-7 pr-2.5 py-1 text-xs rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                            value={currentEmail}
                            onChange={(e) => handleChange(flat.id, "ownerEmail", e.target.value)}
                          />
                          <Mail className="w-3.5 h-3.5 text-muted-foreground absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="relative">
                          <input
                            type="tel"
                            placeholder="9876543210"
                            className="w-36 pl-7 pr-2.5 py-1 text-xs rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                            value={currentPhone}
                            onChange={(e) => handleChange(flat.id, "ownerPhone", e.target.value)}
                          />
                          <Phone className="w-3.5 h-3.5 text-muted-foreground absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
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
