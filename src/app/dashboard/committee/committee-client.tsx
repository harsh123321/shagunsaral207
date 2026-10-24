"use client";

import { useState, useTransition } from "react";
import {
  addCommitteeMember,
  updateCommitteeMember,
  deleteCommitteeMember,
  getCommitteeMembers,
} from "@/actions/committee";
import {
  Users,
  PlusCircle,
  Phone,
  Mail,
  Home,
  Calendar,
  ShieldCheck,
  Edit2,
  Trash2,
  X,
  Search,
  CheckCircle2,
  Award,
} from "lucide-react";

export default function CommitteeClient({ initialData }: { initialData: any }) {
  const [data, setData] = useState(initialData);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterActive, setFilterActive] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ACTIVE");

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editMember, setEditMember] = useState<any | null>(null);
  const [deleteMember, setDeleteMember] = useState<any | null>(null);
  const [deleteReason, setDeleteReason] = useState("");

  const [isPending, startTransition] = useTransition();

  const isCommittee = data?.isCommittee || false;
  const members = data?.data || [];

  const handleAddSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await addCommitteeMember(formData);
      if (res.error) {
        alert(res.error);
      } else {
        alert(res.message);
        setShowAddModal(false);
        const refreshed = await getCommitteeMembers();
        setData(refreshed);
      }
    });
  };

  const handleEditSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await updateCommitteeMember(formData);
      if (res.error) {
        alert(res.error);
      } else {
        alert(res.message);
        setEditMember(null);
        const refreshed = await getCommitteeMembers();
        setData(refreshed);
      }
    });
  };

  const handleDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteMember || !deleteReason.trim() || deleteReason.trim().length < 5) {
      alert("A mandatory reason (min 5 chars) is required.");
      return;
    }

    startTransition(async () => {
      const res = await deleteCommitteeMember(deleteMember.id, deleteReason.trim());
      if (res.error) {
        alert(res.error);
      } else {
        alert(res.message);
        setDeleteMember(null);
        setDeleteReason("");
        const refreshed = await getCommitteeMembers();
        setData(refreshed);
      }
    });
  };

  const filteredMembers = members.filter((m: any) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.designation.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.flatNumber && m.flatNumber.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus =
      filterActive === "ALL" || (filterActive === "ACTIVE" ? m.isActive : !m.isActive);

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-200 dark:border-surface-700 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center shadow-xs">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-surface-900 dark:text-white leading-tight">
                Society Committee Members
              </h1>
              <p className="text-xs text-surface-500 dark:text-surface-400">
                Official governing body &amp; designated office bearers for Shagun Saral 207.
              </p>
            </div>
          </div>
        </div>

        {isCommittee && (
          <button
            onClick={() => setShowAddModal(true)}
            className="btn btn-primary py-1.5 px-3.5 text-xs flex items-center gap-1.5 shadow-xs self-start sm:self-auto"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Committee Member</span>
          </button>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="card p-4 bg-white dark:bg-[#111827] flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-surface-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search by name, role, flat..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input pl-9 w-full text-xs"
          />
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <span className="text-xs font-semibold text-surface-500">Filter:</span>
          <button
            onClick={() => setFilterActive("ACTIVE")}
            className={`px-3 py-1 text-xs rounded-lg font-medium transition-colors ${
              filterActive === "ACTIVE"
                ? "bg-primary-600 text-white"
                : "bg-surface-100 dark:bg-surface-800 text-surface-600 dark:text-surface-300"
            }`}
          >
            Current Committee
          </button>
          <button
            onClick={() => setFilterActive("ALL")}
            className={`px-3 py-1 text-xs rounded-lg font-medium transition-colors ${
              filterActive === "ALL"
                ? "bg-primary-600 text-white"
                : "bg-surface-100 dark:bg-surface-800 text-surface-600 dark:text-surface-300"
            }`}
          >
            All / History
          </button>
        </div>
      </div>

      {/* Grid of Committee Members */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredMembers.length > 0 ? (
          filteredMembers.map((member: any) => (
            <div
              key={member.id}
              className={`card p-5 bg-white dark:bg-[#111827] border transition-all space-y-4 ${
                member.isActive
                  ? "border-surface-200 dark:border-surface-700 hover:shadow-md"
                  : "border-surface-200 dark:border-surface-800 opacity-75"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-primary-600 to-indigo-500 flex items-center justify-center text-white font-black text-lg shadow-xs">
                    {member.name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-bold text-surface-900 dark:text-white text-base">
                      {member.name}
                    </h3>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 dark:text-primary-400">
                      <Award className="w-3.5 h-3.5" />
                      {member.designation}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <span
                    className={`badge text-[10px] ${
                      member.isActive ? "badge-success" : "badge-neutral"
                    }`}
                  >
                    {member.isActive ? "ACTIVE" : "INACTIVE"}
                  </span>
                  {isCommittee && (
                    <div className="flex items-center ml-2 gap-1">
                      <button
                        onClick={() => setEditMember(member)}
                        className="p-1 rounded text-surface-400 hover:text-surface-600 hover:bg-surface-100 dark:hover:bg-surface-800"
                        title="Edit Details"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setDeleteMember(member);
                          setDeleteReason("");
                        }}
                        className="p-1 rounded text-surface-400 hover:text-red-600 hover:bg-surface-100 dark:hover:bg-surface-800"
                        title="Remove Member"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Contact & Flat Details */}
              <div className="space-y-1.5 text-xs text-surface-600 dark:text-surface-300 pt-1 border-t border-surface-100 dark:border-surface-800">
                {member.flatNumber && (
                  <p className="flex items-center gap-2">
                    <Home className="w-3.5 h-3.5 text-surface-400" />
                    <span>Flat {member.flatNumber}</span>
                  </p>
                )}
                <p className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-surface-400" />
                  <a href={`tel:${member.phone}`} className="hover:underline font-mono text-primary-600 dark:text-primary-400">
                    {member.phone}
                  </a>
                </p>
                {member.email && (
                  <p className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-surface-400" />
                    <a href={`mailto:${member.email}`} className="hover:underline">
                      {member.email}
                    </a>
                  </p>
                )}
                <p className="flex items-center gap-2 text-surface-400 text-[11px]">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>
                    Term: {new Date(member.termStart).toLocaleDateString("en-IN")}
                    {member.termEnd ? ` to ${new Date(member.termEnd).toLocaleDateString("en-IN")}` : " (Present)"}
                  </span>
                </p>
              </div>

              {/* Responsibilities */}
              {member.responsibilities && (
                <div className="text-xs p-2.5 rounded-lg bg-surface-50 dark:bg-surface-800/60 border border-surface-200/60 dark:border-surface-700/60">
                  <span className="font-semibold text-surface-700 dark:text-surface-300 block mb-0.5">
                    Responsibilities:
                  </span>
                  <p className="text-surface-600 dark:text-surface-400">{member.responsibilities}</p>
                </div>
              )}

              {/* Private Notes (Committee Only) */}
              {isCommittee && member.notes && (
                <div className="text-[11px] p-2.5 rounded bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-300 border border-amber-200/60 dark:border-amber-900/50">
                  <span className="font-bold uppercase text-[9px] block">Committee Private Note:</span>
                  <p className="italic">{member.notes}</p>
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="col-span-3 card p-12 text-center text-surface-400">
            <Users className="w-12 h-12 mx-auto mb-2 opacity-40" />
            <p className="font-semibold text-base">No committee members found.</p>
            <p className="text-xs mt-1">Use &ldquo;Add Committee Member&rdquo; to populate the official directory.</p>
          </div>
        )}
      </div>

      {/* MODAL: ADD COMMITTEE MEMBER */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="card max-w-lg w-full p-6 animate-scaleIn bg-white dark:bg-[#111827] border border-surface-200 dark:border-surface-700 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-surface-100 dark:border-surface-800">
              <h3 className="font-bold text-surface-900 dark:text-white text-base">
                Add Society Committee Member
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4 pt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input type="text" name="name" required placeholder="e.g. Sanjay Sharma" className="input w-full text-xs" />
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Designation / Role <span className="text-red-500">*</span>
                  </label>
                  <select name="designation" required className="input w-full text-xs">
                    <option value="President">President</option>
                    <option value="Secretary">Hon. Secretary</option>
                    <option value="Treasurer">Hon. Treasurer</option>
                    <option value="Vice President">Vice President</option>
                    <option value="Joint Secretary">Joint Secretary</option>
                    <option value="Committee Member">Executive Committee Member</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Phone Number <span className="text-red-500">*</span>
                  </label>
                  <input type="tel" name="phone" required placeholder="9876543210" className="input w-full text-xs font-mono" />
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Flat Number (Optional)
                  </label>
                  <input type="text" name="flatNumber" placeholder="e.g. A-201" className="input w-full text-xs" />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                  Email Address (Optional)
                </label>
                <input type="email" name="email" placeholder="secretary@shagunsaral.com" className="input w-full text-xs" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Term Start Date
                  </label>
                  <input type="date" name="termStart" defaultValue={new Date().toISOString().split("T")[0]} className="input w-full text-xs" />
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Term End Date
                  </label>
                  <input type="date" name="termEnd" className="input w-full text-xs" />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                  Responsibilities &amp; Portfolio
                </label>
                <textarea name="responsibilities" rows={2} placeholder="e.g. Finance & accounts reconciliation, bank signatory" className="input w-full text-xs" />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                  Internal Notes (Committee Only)
                </label>
                <textarea name="notes" rows={2} placeholder="Confidential committee handover remarks..." className="input w-full text-xs" />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100 dark:border-surface-800">
                <button type="button" onClick={() => setShowAddModal(false)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={isPending} className="btn btn-primary text-xs">
                  {isPending ? "Saving..." : "Add Member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT COMMITTEE MEMBER */}
      {editMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="card max-w-lg w-full p-6 animate-scaleIn bg-white dark:bg-[#111827] border border-surface-200 dark:border-surface-700 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-surface-100 dark:border-surface-800">
              <h3 className="font-bold text-surface-900 dark:text-white text-base">
                Edit Committee Member
              </h3>
              <button onClick={() => setEditMember(null)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 pt-4">
              <input type="hidden" name="id" value={editMember.id} />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Full Name
                  </label>
                  <input type="text" name="name" defaultValue={editMember.name} required className="input w-full text-xs" />
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Designation
                  </label>
                  <input type="text" name="designation" defaultValue={editMember.designation} required className="input w-full text-xs" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Phone Number
                  </label>
                  <input type="tel" name="phone" defaultValue={editMember.phone} required className="input w-full text-xs font-mono" />
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                    Flat Number
                  </label>
                  <input type="text" name="flatNumber" defaultValue={editMember.flatNumber || ""} className="input w-full text-xs" />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                  Status
                </label>
                <select name="isActive" defaultValue={editMember.isActive ? "true" : "false"} className="input w-full text-xs">
                  <option value="true">Active Office Bearer</option>
                  <option value="false">Past / Inactive Member</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                  Responsibilities
                </label>
                <textarea name="responsibilities" defaultValue={editMember.responsibilities || ""} rows={2} className="input w-full text-xs" />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                  Internal Notes
                </label>
                <textarea name="notes" defaultValue={editMember.notes || ""} rows={2} className="input w-full text-xs" />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100 dark:border-surface-800">
                <button type="button" onClick={() => setEditMember(null)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={isPending} className="btn btn-primary text-xs">
                  {isPending ? "Updating..." : "Update Details"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DELETE CONFIRMATION */}
      {deleteMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn bg-white dark:bg-[#111827] border border-red-200 dark:border-red-900/60 shadow-2xl">
            <h3 className="font-bold text-surface-900 dark:text-white text-base mb-2">
              Remove Committee Member
            </h3>
            <p className="text-xs text-surface-600 dark:text-surface-400 mb-4">
              Are you sure you want to remove <strong>{deleteMember.name}</strong> ({deleteMember.designation}) from the society committee records?
            </p>

            <form onSubmit={handleDeleteSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-surface-700 dark:text-surface-300 block mb-1">
                  Mandatory Written Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="e.g. Resigned from committee; moved out of society; AGM re-election."
                  required
                  rows={3}
                  className="input w-full text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-surface-100 dark:border-surface-800">
                <button type="button" onClick={() => setDeleteMember(null)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending || !deleteReason.trim()}
                  className="btn btn-primary text-xs bg-red-600 hover:bg-red-700 text-white"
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
