"use client";

import { useState } from "react";
import { formatCurrency } from "@/lib/utils";
import { updateFlatOccupancy } from "@/actions/flats";
import {
  Building2,
  Home,
  Users,
  Search,
  Filter,
  CheckCircle2,
  Phone,
  Mail,
  User,
  Edit,
  X,
  CreditCard,
  Eye,
} from "lucide-react";

interface BlocksClientProps {
  blocks: any[];
  flats: any[];
  userRole: string;
}

export default function BlocksClient({
  blocks,
  flats,
  userRole,
}: BlocksClientProps) {
  const [selectedBlock, setSelectedBlock] = useState<string>("A");
  const [occupancyFilter, setOccupancyFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedFlat, setSelectedFlat] = useState<any | null>(null);
  const [editingFlat, setEditingFlat] = useState<any | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const isAdmin = userRole === "SUPER_ADMIN" || userRole === "COMMITTEE_MEMBER";

  // Filter flats
  const filteredFlats = flats.filter((f) => {
    const matchesBlock = selectedBlock === "ALL" || f.block.name === selectedBlock;
    const matchesOccupancy = occupancyFilter === "ALL" || f.occupancyStatus === occupancyFilter;
    const matchesSearch =
      f.flatCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (f.ownerName && f.ownerName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (f.tenantName && f.tenantName.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesBlock && matchesOccupancy && matchesSearch;
  });

  // Calculate approximate floor based on flatNumber (e.g. flatNumber / 4 or sequential floors)
  const getFloorNumber = (flat: any) => {
    if (flat.floor !== null && flat.floor !== undefined) return flat.floor;
    // Derive from flat number if standard 4 flats per floor: (flatNumber - 1) / 4 + 1
    return Math.floor((flat.flatNumber - 1) / 4) + 1;
  };

  // Group flats by floor for the selected block
  const floorsMap = new Map<number, any[]>();
  for (const flat of filteredFlats) {
    const floor = getFloorNumber(flat);
    if (!floorsMap.has(floor)) {
      floorsMap.set(floor, []);
    }
    floorsMap.get(floor)!.push(flat);
  }
  const sortedFloors = Array.from(floorsMap.keys()).sort((a, b) => b - a); // Top floor down to ground

  // Handle Edit Flat submit
  async function handleEditSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormMessage(null);
    const formData = new FormData(e.currentTarget);
    const res = await updateFlatOccupancy(formData);
    setIsSubmitting(false);

    if (res.error) {
      setFormMessage({ type: "error", text: res.error });
    } else {
      setFormMessage({ type: "success", text: res.message || "Flat updated!" });
      setTimeout(() => {
        setEditingFlat(null);
        setSelectedFlat(null);
        setFormMessage(null);
      }, 1500);
    }
  }

  // Count stats
  const totalFlatsCount = flats.length;
  const ownerCount = flats.filter((f) => f.occupancyStatus === "OWNER_OCCUPIED").length;
  const rentedCount = flats.filter((f) => f.occupancyStatus === "RENTED").length;
  const vacantCount = flats.filter((f) => f.occupancyStatus === "VACANT").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">Blocks &amp; Flats Directory</h1>
          <p className="text-sm text-surface-500 mt-1">
            Complete inventory of 192 residential flats across 4 blocks (A, B, C, D).
          </p>
        </div>
      </div>

      {/* Block Cards Header */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {blocks.map((b) => {
          const isSelected = selectedBlock === b.name;
          const blockFlats = flats.filter((f) => f.blockId === b.id);
          const blockOwnerCount = blockFlats.filter((f) => f.occupancyStatus === "OWNER_OCCUPIED").length;
          const blockRentedCount = blockFlats.filter((f) => f.occupancyStatus === "RENTED").length;

          return (
            <button
              key={b.id}
              onClick={() => setSelectedBlock(b.name)}
              className={`p-4 rounded-xl border text-left transition-all ${
                isSelected
                  ? "bg-primary-50 border-primary-500 shadow-sm ring-2 ring-primary-500/20"
                  : "bg-white dark:bg-[#1e293b] border-surface-200 dark:border-[#334155] text-surface-700 dark:text-slate-200 hover:border-surface-300 dark:hover:border-slate-500"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`text-base font-bold ${isSelected ? "text-primary-700" : "text-surface-900"}`}>
                  Block {b.name}
                </span>
                <span className="badge badge-neutral text-xs font-semibold">{b.totalFlats} Flats</span>
              </div>
              <p className="text-xs text-surface-500">
                {b.totalFloors} Floors &middot; {blockOwnerCount} Owner / {blockRentedCount} Rented
              </p>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-medium text-surface-600 mb-1 block">Active Block</label>
            <select
              value={selectedBlock}
              onChange={(e) => setSelectedBlock(e.target.value)}
              className="input py-1.5 text-sm"
            >
              <option value="ALL">All Blocks (192 Flats)</option>
              <option value="A">Block A (50 Flats)</option>
              <option value="B">Block B (50 Flats)</option>
              <option value="C">Block C (46 Flats)</option>
              <option value="D">Block D (46 Flats)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-surface-600 mb-1 block">Occupancy Status</label>
            <select
              value={occupancyFilter}
              onChange={(e) => setOccupancyFilter(e.target.value)}
              className="input py-1.5 text-sm"
            >
              <option value="ALL">All Occupancy Types</option>
              <option value="OWNER_OCCUPIED">Owner-Occupied ({ownerCount})</option>
              <option value="RENTED">Rented / Tenanted ({rentedCount})</option>
              <option value="VACANT">Vacant ({vacantCount})</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-surface-600 mb-1 block">Search Flat / Resident</label>
            <div className="relative">
              <Search className="w-4 h-4 text-surface-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search flat code, owner..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input pl-9 py-1.5 text-sm"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Architectural Floor-by-Floor Flat Matrix */}
      <div className="space-y-4">
        {sortedFloors.length > 0 ? (
          sortedFloors.map((floorNum) => {
            const floorFlats = floorsMap.get(floorNum) || [];
            return (
              <div key={floorNum} className="card p-4">
                <div className="flex items-center gap-2 mb-3 pb-2 border-b border-surface-100">
                  <span className="text-xs font-bold text-surface-500 uppercase tracking-wider">
                    {floorNum === 0 ? "Ground Floor" : `Floor ${floorNum}`}
                  </span>
                  <span className="text-xs text-surface-400">({floorFlats.length} flats)</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
                  {floorFlats.map((flat) => {
                    const isOwner = flat.occupancyStatus === "OWNER_OCCUPIED";
                    const isRented = flat.occupancyStatus === "RENTED";

                    return (
                      <div
                        key={flat.id}
                        onClick={() => setSelectedFlat(flat)}
                        className={`p-3 rounded-lg border text-center cursor-pointer transition-all hover:scale-[1.02] ${
                          isOwner
                            ? "bg-accent-50/50 border-accent-200 hover:border-accent-400"
                            : isRented
                            ? "bg-blue-50/50 border-blue-200 hover:border-blue-400"
                            : "bg-surface-50 border-surface-200 hover:border-surface-400"
                        }`}
                      >
                        <p className="font-bold text-surface-900 text-sm">{flat.flatCode}</p>
                        <span
                          className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded-full mt-1 ${
                            isOwner
                              ? "bg-accent-100 text-accent-700"
                              : isRented
                              ? "bg-blue-100 text-blue-700"
                              : "bg-surface-200 text-surface-600"
                          }`}
                        >
                          {isOwner ? "Owner" : isRented ? "Rented" : "Vacant"}
                        </span>
                        {flat.ownerName && (
                          <p className="text-[11px] text-surface-500 truncate mt-1">{flat.ownerName}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        ) : (
          <div className="card p-12 text-center text-surface-400">
            <Home className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="font-medium">No flats matched your query.</p>
          </div>
        )}
      </div>

      {/* MODAL 1: VIEW FLAT DETAILS */}
      {selectedFlat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-lg w-full p-6 animate-scaleIn">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center text-primary-700 font-bold">
                  {selectedFlat.flatCode}
                </div>
                <div>
                  <h3 className="font-bold text-surface-900 text-lg">Flat {selectedFlat.flatCode}</h3>
                  <p className="text-xs text-surface-500">
                    Block {selectedFlat.block.name} &middot; Floor {getFloorNumber(selectedFlat)}
                  </p>
                </div>
              </div>
              <button onClick={() => setSelectedFlat(null)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-4">
              <div className="flex justify-between items-center p-3 bg-surface-50 rounded-lg">
                <span className="text-xs font-medium text-surface-600">Occupancy Status</span>
                <span
                  className={`badge ${
                    selectedFlat.occupancyStatus === "OWNER_OCCUPIED"
                      ? "badge-success"
                      : selectedFlat.occupancyStatus === "RENTED"
                      ? "badge-info"
                      : "badge-neutral"
                  }`}
                >
                  {selectedFlat.occupancyStatus}
                </span>
              </div>

              {/* Owner Info */}
              <div className="p-4 border border-surface-200 rounded-lg space-y-2">
                <p className="text-xs font-semibold text-surface-500 uppercase tracking-wider">Owner Information</p>
                <div className="flex items-center gap-2 text-sm text-surface-900">
                  <User className="w-4 h-4 text-surface-400" />
                  <span className="font-medium">{selectedFlat.ownerName || "Not registered yet"}</span>
                </div>
                {selectedFlat.ownerPhone && (
                  <div className="flex items-center gap-2 text-xs text-surface-600">
                    <Phone className="w-3.5 h-3.5 text-surface-400" />
                    <span>{selectedFlat.ownerPhone}</span>
                  </div>
                )}
              </div>

              {/* Tenant Info */}
              {selectedFlat.occupancyStatus === "RENTED" && (
                <div className="p-4 border border-blue-200 bg-blue-50/50 rounded-lg space-y-2">
                  <p className="text-xs font-semibold text-blue-700 uppercase tracking-wider">Tenant Information</p>
                  <div className="flex items-center gap-2 text-sm text-surface-900">
                    <User className="w-4 h-4 text-blue-500" />
                    <span className="font-medium">{selectedFlat.tenantName || "Tenant details pending"}</span>
                  </div>
                  {selectedFlat.tenantPhone && (
                    <div className="flex items-center gap-2 text-xs text-surface-600">
                      <Phone className="w-3.5 h-3.5 text-blue-500" />
                      <span>{selectedFlat.tenantPhone}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Maintenance summary */}
              <div className="p-4 border border-surface-200 rounded-lg">
                <p className="text-xs font-semibold text-surface-500 uppercase tracking-wider mb-2">
                  Maintenance Invoicing
                </p>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-surface-600">Recent Bills Issued:</span>
                  <span className="font-semibold">{selectedFlat.maintenanceBills?.length || 0}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-surface-100">
              {isAdmin ? (
                <button
                  onClick={() => {
                    setEditingFlat(selectedFlat);
                  }}
                  className="btn btn-outline text-xs"
                >
                  <Edit className="w-3.5 h-3.5 mr-1.5" /> Edit Flat Details
                </button>
              ) : <div />}

              <button onClick={() => setSelectedFlat(null)} className="btn btn-primary text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT FLAT DETAILS */}
      {editingFlat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100">
              <h3 className="font-bold text-surface-900 text-lg">Edit Flat {editingFlat.flatCode}</h3>
              <button onClick={() => setEditingFlat(null)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 pt-4">
              <input type="hidden" name="flatId" value={editingFlat.id} />

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Occupancy Classification</label>
                <select
                  name="occupancyStatus"
                  defaultValue={editingFlat.occupancyStatus}
                  required
                  className="input w-full"
                >
                  <option value="OWNER_OCCUPIED">Owner-Occupied</option>
                  <option value="RENTED">Rented / Tenanted</option>
                  <option value="VACANT">Vacant</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Owner Name</label>
                <input
                  type="text"
                  name="ownerName"
                  defaultValue={editingFlat.ownerName || ""}
                  placeholder="e.g. Ramesh Patel"
                  className="input w-full"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Owner Phone</label>
                <input
                  type="text"
                  name="ownerPhone"
                  defaultValue={editingFlat.ownerPhone || ""}
                  placeholder="e.g. +91 98765 43210"
                  className="input w-full"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Tenant Name (if rented)</label>
                <input
                  type="text"
                  name="tenantName"
                  defaultValue={editingFlat.tenantName || ""}
                  placeholder="e.g. Ankit Sharma"
                  className="input w-full"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Tenant Phone</label>
                <input
                  type="text"
                  name="tenantPhone"
                  defaultValue={editingFlat.tenantPhone || ""}
                  placeholder="e.g. +91 98234 56789"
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

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100">
                <button type="button" onClick={() => setEditingFlat(null)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="btn btn-primary text-xs">
                  {isSubmitting ? "Saving..." : "Update Flat Details"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
