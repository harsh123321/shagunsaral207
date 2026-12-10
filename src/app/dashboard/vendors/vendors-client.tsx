"use client";

import { useState, useTransition } from "react";
import {
  addVendorAgency,
  updateVendorAgency,
  deleteVendorAgency,
  getVendorAgencies,
} from "@/actions/vendors";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  Wrench,
  PlusCircle,
  Phone,
  Mail,
  MapPin,
  Calendar,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Edit2,
  Trash2,
  X,
  Search,
  CheckCircle2,
  AlertCircle,
  DollarSign,
  Building,
  BellRing,
} from "lucide-react";

const VENDOR_CATEGORIES = [
  "ALL",
  "Lift Maintenance",
  "Security Agency",
  "Housekeeping Agency",
  "CCTV & Access Control",
  "Plumbing & Sanitation",
  "Electrical Contractor",
  "Fire Safety Systems",
  "Pest Control",
  "Water Supply & Treatment",
  "Garden & Landscaping",
  "Other Vendors",
];

export default function VendorsClient({ initialData }: { initialData: any }) {
  const [data, setData] = useState(initialData);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [filterActive, setFilterActive] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ACTIVE");

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editVendor, setEditVendor] = useState<any | null>(null);
  const [deleteVendor, setDeleteVendor] = useState<any | null>(null);
  const [deleteReason, setDeleteReason] = useState("");

  const [isPending, startTransition] = useTransition();

  const isCommittee = data?.isCommittee || false;
  const vendors = data?.data || [];

  const handleAddSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await addVendorAgency(formData);
      if (res.error) {
        alert(res.error);
      } else {
        alert(res.message);
        setShowAddModal(false);
        const refreshed = await getVendorAgencies();
        setData(refreshed);
      }
    });
  };

  const handleEditSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await updateVendorAgency(formData);
      if (res.error) {
        alert(res.error);
      } else {
        alert(res.message);
        setEditVendor(null);
        const refreshed = await getVendorAgencies();
        setData(refreshed);
      }
    });
  };

  const handleDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteVendor || !deleteReason.trim() || deleteReason.trim().length < 5) {
      alert("A mandatory reason (min 5 chars) is required.");
      return;
    }

    startTransition(async () => {
      const res = await deleteVendorAgency(deleteVendor.id, deleteReason.trim());
      if (res.error) {
        alert(res.error);
      } else {
        alert(res.message);
        setDeleteVendor(null);
        setDeleteReason("");
        const refreshed = await getVendorAgencies();
        setData(refreshed);
      }
    });
  };

  const expiringVendors = vendors.filter((v: any) => v.isExpiringSoon || v.isExpired);

  const filteredVendors = vendors.filter((v: any) => {
    const matchesSearch =
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.contactPerson && v.contactPerson.toLowerCase().includes(searchQuery.toLowerCase())) ||
      v.phone.includes(searchQuery);

    const matchesCategory =
      selectedCategory === "ALL" ||
      v.category.toLowerCase() === selectedCategory.toLowerCase();

    const matchesActive =
      filterActive === "ALL" ||
      (filterActive === "ACTIVE" && v.isActive) ||
      (filterActive === "INACTIVE" && !v.isActive);

    return matchesSearch && matchesCategory && matchesActive;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Wrench className="h-6 w-6 text-primary" />
            Agencies & Vendors Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Directory of essential society service contracts, maintenance agencies, and emergency contacts.
          </p>
        </div>

        {isCommittee && (
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-primary/90 transition shadow-sm"
          >
            <PlusCircle className="h-4 w-4" />
            Add Agency / Vendor
          </button>
        )}
      </div>

      {/* Renewal Alert Banner (if any contracts expiring soon or expired) */}
      {expiringVendors.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-4 flex items-start gap-3">
          <BellRing className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
              Contract Renewal Reminders ({expiringVendors.length} Action Needed)
            </h4>
            <div className="flex flex-wrap gap-2 text-xs text-amber-800 dark:text-amber-300">
              {expiringVendors.map((v: any) => (
                <span
                  key={v.id}
                  className="inline-flex items-center gap-1 bg-amber-100/80 dark:bg-amber-900/60 px-2.5 py-1 rounded-md font-medium"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {v.name} ({v.category}) —{" "}
                  <span suppressHydrationWarning>
                    {v.isExpired ? "EXPIRED" : `Renews ${formatDate(v.renewalDate || v.contractEnd)}`}
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by agency name, contact person, phone, or service..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setFilterActive("ALL")}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                filterActive === "ALL"
                  ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
              }`}
            >
              All Vendors
            </button>
            <button
              onClick={() => setFilterActive("ACTIVE")}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                filterActive === "ACTIVE"
                  ? "bg-emerald-600 text-white font-semibold"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
              }`}
            >
              Active Contracts
            </button>
            <button
              onClick={() => setFilterActive("INACTIVE")}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                filterActive === "INACTIVE"
                  ? "bg-rose-600 text-white font-semibold"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
              }`}
            >
              Inactive / Past
            </button>
          </div>
        </div>

        {/* Categories Pills */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          {VENDOR_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 text-xs rounded-full transition ${
                selectedCategory === cat
                  ? "bg-primary text-white font-medium"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Vendors Grid */}
      {filteredVendors.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <Building className="h-12 w-12 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No agencies or vendors found
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
            {searchQuery || selectedCategory !== "ALL"
              ? "Try adjusting your search criteria or category filter."
              : "No vendor contracts have been recorded yet."}
          </p>
          {isCommittee && (
            <button
              onClick={() => setShowAddModal(true)}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary/90 transition"
            >
              <PlusCircle className="h-4 w-4" />
              Add First Agency
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredVendors.map((vendor: any) => (
            <div
              key={vendor.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-lg border border-primary/20 shrink-0">
                      <Building className="h-6 w-6" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-base leading-snug">
                        {vendor.name}
                      </h4>
                      <span className="inline-block px-2.5 py-0.5 mt-1 text-xs font-medium rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {vendor.category}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-full uppercase tracking-wider ${
                      vendor.isActive
                        ? "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {vendor.isActive ? "ACTIVE" : "INACTIVE"}
                  </span>
                </div>

                {/* Expiry Badge */}
                {vendor.isExpiringSoon && (
                  <div className="mt-3 flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-lg text-xs font-medium">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>Contract expiring soon ({formatDate(vendor.renewalDate || vendor.contractEnd)})</span>
                  </div>
                )}

                {/* Contact Info */}
                <div className="mt-4 space-y-2 text-sm">
                  {vendor.contactPerson && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Contact: <span className="font-medium text-slate-900 dark:text-slate-100">{vendor.contactPerson}</span>
                    </p>
                  )}

                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <Phone className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <a
                      href={`tel:${vendor.phone}`}
                      className="font-medium hover:underline text-slate-900 dark:text-slate-100"
                    >
                      {vendor.phone}
                    </a>
                  </div>

                  {vendor.email && (
                    <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400 text-xs">
                      <Mail className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                      <a href={`mailto:${vendor.email}`} className="hover:underline truncate">
                        {vendor.email}
                      </a>
                    </div>
                  )}

                  {vendor.emergencyContact && (
                    <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 text-xs font-semibold bg-rose-50 dark:bg-rose-950/30 p-2 rounded-lg border border-rose-100 dark:border-rose-900/40">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>Emergency Helpline: {vendor.emergencyContact}</span>
                    </div>
                  )}

                  {vendor.serviceFrequency && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                      Service Frequency: <span className="text-slate-700 dark:text-slate-300 font-medium">{vendor.serviceFrequency}</span>
                    </p>
                  )}

                  {/* Committee Only Confidential Contract Financials */}
                  {isCommittee && (
                    <div className="mt-3 pt-3 border-t border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 -mx-5 -mb-5 p-4 rounded-b-xl space-y-1.5 text-xs">
                      <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                        <span className="text-slate-500 flex items-center gap-1">
                          <DollarSign className="h-3.5 w-3.5 text-amber-500" />
                          Contract Value:
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {vendor.contractAmountPaise
                            ? formatCurrency(vendor.contractAmountPaise)
                            : "As per invoice"}
                        </span>
                      </div>

                      {vendor.renewalDate && (
                        <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                          <span className="text-slate-500 flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-blue-500" />
                            Renewal Date:
                          </span>
                          <span suppressHydrationWarning className="font-medium">
                            {formatDate(vendor.renewalDate)}
                          </span>
                        </div>
                      )}

                      {vendor.paymentTerms && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                          Terms: {vendor.paymentTerms}
                        </p>
                      )}

                      {vendor.notes && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                          Notes: {vendor.notes}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Committee Actions */}
              {isCommittee && (
                <div className="mt-4 pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => setEditVendor(vendor)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    onClick={() => setDeleteVendor(vendor)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Agency Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Wrench className="h-5 w-5 text-primary" />
                Add Agency / Vendor
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="mt-4 space-y-4 text-sm">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Agency / Vendor Name *
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  placeholder="e.g. Otis Elevator Co. or Apex Security"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Service Category *
                  </label>
                  <select
                    name="category"
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Lift Maintenance">Lift Maintenance</option>
                    <option value="Security Agency">Security Agency</option>
                    <option value="Housekeeping Agency">Housekeeping Agency</option>
                    <option value="CCTV & Access Control">CCTV & Access Control</option>
                    <option value="Plumbing & Sanitation">Plumbing & Sanitation</option>
                    <option value="Electrical Contractor">Electrical Contractor</option>
                    <option value="Fire Safety Systems">Fire Safety Systems</option>
                    <option value="Pest Control">Pest Control</option>
                    <option value="Water Supply & Treatment">Water Supply & Treatment</option>
                    <option value="Garden & Landscaping">Garden & Landscaping</option>
                    <option value="Other Vendors">Other Vendors</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    name="contactPerson"
                    placeholder="e.g. Anil Joshi"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Official Phone Number *
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    required
                    placeholder="e.g. 022-28912345 or mobile"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Official Email
                  </label>
                  <input
                    type="email"
                    name="email"
                    placeholder="service@agency.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Emergency Helpline
                  </label>
                  <input
                    type="text"
                    name="emergencyContact"
                    placeholder="24x7 emergency phone"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Service Frequency
                  </label>
                  <input
                    type="text"
                    name="serviceFrequency"
                    placeholder="e.g. Monthly, Bi-weekly, On-Call"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Office Address
                </label>
                <input
                  type="text"
                  name="address"
                  placeholder="Office / workshop address"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-3">
                  Contract Financials (Committee Only)
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Contract Amount (₹)
                    </label>
                    <input
                      type="number"
                      name="contractAmountRupees"
                      placeholder="e.g. 25000"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      name="contractStart"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Renewal Due Date
                    </label>
                    <input
                      type="date"
                      name="renewalDate"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Payment Terms
                    </label>
                    <input
                      type="text"
                      name="paymentTerms"
                      placeholder="e.g. Net 30 days after invoice"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Internal Notes
                    </label>
                    <input
                      type="text"
                      name="notes"
                      placeholder="GSTIN, bank account, performance notes"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-primary/90 disabled:opacity-50"
                >
                  {isPending ? "Saving..." : "Add Agency"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Vendor Modal */}
      {editVendor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Edit2 className="h-5 w-5 text-primary" />
                Edit Agency / Vendor
              </h3>
              <button
                onClick={() => setEditVendor(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="mt-4 space-y-4 text-sm">
              <input type="hidden" name="id" value={editVendor.id} />

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Agency / Vendor Name *
                </label>
                <input
                  type="text"
                  name="name"
                  defaultValue={editVendor.name}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Service Category *
                  </label>
                  <select
                    name="category"
                    defaultValue={editVendor.category}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Lift Maintenance">Lift Maintenance</option>
                    <option value="Security Agency">Security Agency</option>
                    <option value="Housekeeping Agency">Housekeeping Agency</option>
                    <option value="CCTV & Access Control">CCTV & Access Control</option>
                    <option value="Plumbing & Sanitation">Plumbing & Sanitation</option>
                    <option value="Electrical Contractor">Electrical Contractor</option>
                    <option value="Fire Safety Systems">Fire Safety Systems</option>
                    <option value="Pest Control">Pest Control</option>
                    <option value="Water Supply & Treatment">Water Supply & Treatment</option>
                    <option value="Garden & Landscaping">Garden & Landscaping</option>
                    <option value="Other Vendors">Other Vendors</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Contract Status
                  </label>
                  <select
                    name="isActive"
                    defaultValue={editVendor.isActive ? "true" : "false"}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="true">ACTIVE</option>
                    <option value="false">INACTIVE</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Official Phone Number *
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    defaultValue={editVendor.phone}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    name="contactPerson"
                    defaultValue={editVendor.contactPerson || ""}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Emergency Helpline
                  </label>
                  <input
                    type="text"
                    name="emergencyContact"
                    defaultValue={editVendor.emergencyContact || ""}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Service Frequency
                  </label>
                  <input
                    type="text"
                    name="serviceFrequency"
                    defaultValue={editVendor.serviceFrequency || ""}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-3">
                  Contract Financials (Committee Only)
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Contract Amount (₹)
                    </label>
                    <input
                      type="number"
                      name="contractAmountRupees"
                      defaultValue={editVendor.contractAmountPaise ? editVendor.contractAmountPaise / 100 : ""}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Renewal Due Date
                    </label>
                    <input
                      type="date"
                      name="renewalDate"
                      defaultValue={editVendor.renewalDate ? new Date(editVendor.renewalDate).toISOString().split("T")[0] : ""}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Payment Terms
                    </label>
                    <input
                      type="text"
                      name="paymentTerms"
                      defaultValue={editVendor.paymentTerms || ""}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Internal Notes
                    </label>
                    <input
                      type="text"
                      name="notes"
                      defaultValue={editVendor.notes || ""}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditVendor(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-primary/90 disabled:opacity-50"
                >
                  {isPending ? "Updating..." : "Update Agency"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Vendor Confirmation Modal */}
      {deleteVendor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full shadow-2xl p-6">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400 mb-3">
              <Trash2 className="h-6 w-6" />
              <h3 className="text-lg font-bold">Remove Agency Contract</h3>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-400">
              Are you sure you want to remove{" "}
              <strong className="text-slate-900 dark:text-slate-100">
                {deleteVendor.name} ({deleteVendor.category})
              </strong>
              ? This action will remove the record and log an audit entry.
            </p>

            <form onSubmit={handleDeleteSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Mandatory Written Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Contract expired, agency vendor changed, or service discontinued"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteVendor(null);
                    setDeleteReason("");
                  }}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending || deleteReason.trim().length < 5}
                  className="px-4 py-2 bg-rose-600 text-white text-sm font-semibold rounded-lg hover:bg-rose-700 disabled:opacity-50"
                >
                  {isPending ? "Removing..." : "Confirm Removal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
