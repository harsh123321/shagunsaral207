"use client";

import { useState } from "react";
import { submitComplaint, updateComplaintStatus } from "@/actions/complaints";
import {
  MessageSquare,
  PlusCircle,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Search,
  X,
  User,
  Send,
} from "lucide-react";

interface ComplaintsClientProps {
  complaints: any[];
  userRole: string;
  userId: string;
}

export default function ComplaintsClient({
  complaints,
  userRole,
  userId,
}: ComplaintsClientProps) {
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const isAdmin = userRole === "SUPER_ADMIN" || userRole === "COMMITTEE_MEMBER";

  const filtered = complaints.filter((c) => {
    const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
    const matchesSearch =
      c.referenceId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormMessage(null);
    const formData = new FormData(e.currentTarget);
    const res = await submitComplaint(formData);
    setIsSubmitting(false);

    if (res.error) {
      setFormMessage({ type: "error", text: res.error });
    } else {
      setFormMessage({ type: "success", text: res.message || "Ticket raised!" });
      setTimeout(() => {
        setShowSubmitModal(false);
        setFormMessage(null);
      }, 1500);
    }
  }

  async function handleStatusUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    const res = await updateComplaintStatus(formData);
    setIsSubmitting(false);

    if (res.error) {
      alert(res.error);
    } else {
      setSelectedComplaint(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">Complaints &amp; Service Requests</h1>
          <p className="text-sm text-surface-500 mt-1">
            Plumbing, electrical, elevator, common campus cleanliness, and grievance tracking.
          </p>
        </div>

        <button onClick={() => setShowSubmitModal(true)} className="btn btn-primary">
          <PlusCircle className="w-4 h-4 mr-2" /> Raise Service Ticket
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-4">
          <span className="text-xs font-semibold text-surface-500 uppercase">Total Tickets</span>
          <p className="text-2xl font-bold text-surface-900 mt-1">{complaints.length}</p>
        </div>
        <div className="card p-4">
          <span className="text-xs font-semibold text-surface-500 uppercase">Open / In Progress</span>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {complaints.filter((c) => c.status === "SUBMITTED" || c.status === "IN_PROGRESS" || c.status === "UNDER_REVIEW").length}
          </p>
        </div>
        <div className="card p-4">
          <span className="text-xs font-semibold text-surface-500 uppercase">Resolved</span>
          <p className="text-2xl font-bold text-accent-700 mt-1">
            {complaints.filter((c) => c.status === "RESOLVED" || c.status === "CLOSED").length}
          </p>
        </div>
      </div>

      {/* Filter */}
      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-surface-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search ticket #, subject..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input pl-9 py-1.5 text-xs w-full"
            />
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input py-1.5 text-xs w-full"
            >
              <option value="ALL">All Statuses</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="RESOLVED">Resolved</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tickets List */}
      <div className="space-y-3">
        {filtered.length > 0 ? (
          filtered.map((c) => (
            <div
              key={c.id}
              onClick={() => setSelectedComplaint(c)}
              className="card p-5 cursor-pointer hover:border-primary-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-primary-700">{c.referenceId}</span>
                  <span className="badge text-[10px]">{c.category}</span>
                </div>
                <h4 className="font-bold text-surface-900 text-sm">{c.title}</h4>
                <p className="text-xs text-surface-500 line-clamp-1">{c.description}</p>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2">
                <span
                  className={`badge text-xs font-medium ${
                    c.status === "RESOLVED" || c.status === "CLOSED"
                      ? "badge-success"
                      : c.status === "IN_PROGRESS"
                      ? "badge-info"
                      : "badge-warning"
                  }`}
                >
                  {c.status}
                </span>
                <span className="text-[11px] text-surface-400">
                  {new Date(c.createdAt).toLocaleDateString("en-IN")}
                </span>
              </div>
            </div>
          ))
        ) : (
          <div className="card p-12 text-center text-surface-400">
            <CheckCircle2 className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="font-medium">No complaints matching your query.</p>
          </div>
        )}
      </div>

      {/* MODAL 1: RAISE COMPLAINT */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-md w-full p-6 animate-scaleIn">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100">
              <h3 className="font-bold text-surface-900 text-lg">Raise Service Complaint</h3>
              <button onClick={() => setShowSubmitModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Issue Category</label>
                <select name="category" required className="input w-full">
                  <option value="Elevator & Lift">Elevator &amp; Lift</option>
                  <option value="Common Lighting & Electrical">Common Lighting &amp; Electrical</option>
                  <option value="Water Supply & Plumbing">Water Supply &amp; Plumbing</option>
                  <option value="Housekeeping & Cleanliness">Housekeeping &amp; Cleanliness</option>
                  <option value="Security & Guard Courtesy">Security &amp; Guard Courtesy</option>
                  <option value="Parking Dispute">Parking Dispute</option>
                  <option value="Other Grievance">Other Grievance</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Subject / Short Title</label>
                <input
                  type="text"
                  name="title"
                  placeholder="e.g. Block B passenger lift vibrating strangely"
                  required
                  className="input w-full"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Detailed Description</label>
                <textarea
                  name="description"
                  rows={4}
                  placeholder="Describe exact location, block, floor, or nature of problem..."
                  required
                  className="input w-full py-2"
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
                <button type="button" onClick={() => setShowSubmitModal(false)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="btn btn-primary text-xs">
                  {isSubmitting ? "Submitting..." : "Submit Ticket"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: VIEW / RESOLVE TICKET */}
      {selectedComplaint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-lg w-full p-6 animate-scaleIn">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100">
              <div>
                <span className="font-mono text-xs text-primary-700 font-bold">{selectedComplaint.referenceId}</span>
                <h3 className="font-bold text-surface-900 text-lg mt-0.5">{selectedComplaint.title}</h3>
              </div>
              <button onClick={() => setSelectedComplaint(null)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-4">
              <div className="flex justify-between items-center text-xs">
                <span className="text-surface-500">Submitted By:</span>
                <span className="font-semibold">{selectedComplaint.submittedBy?.name || "Resident"}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-surface-500">Date Logged:</span>
                <span>{new Date(selectedComplaint.createdAt).toLocaleString("en-IN")}</span>
              </div>
              <div className="p-3 bg-surface-50 rounded-lg text-xs text-surface-700 whitespace-pre-line">
                {selectedComplaint.description}
              </div>

              {selectedComplaint.responses && selectedComplaint.responses.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-surface-600 uppercase">Committee Updates &amp; Actions</p>
                  {selectedComplaint.responses.map((r: any) => (
                    <div key={r.id} className="p-2.5 bg-primary-50/60 rounded border border-primary-100 text-xs">
                      <p className="font-medium text-primary-900">{r.message}</p>
                      <span className="text-[10px] text-primary-600 mt-1 block">
                        {r.responder?.name} &middot; {new Date(r.createdAt).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Admin Resolution Form */}
              {isAdmin && (
                <form onSubmit={handleStatusUpdate} className="pt-3 border-t border-surface-100 space-y-3">
                  <input type="hidden" name="complaintId" value={selectedComplaint.id} />
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-surface-700 block mb-1">Update Status</label>
                      <select name="status" defaultValue={selectedComplaint.status} className="input w-full text-xs">
                        <option value="SUBMITTED">Submitted</option>
                        <option value="UNDER_REVIEW">Under Review</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="RESOLVED">Resolved</option>
                        <option value="CLOSED">Closed</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-surface-700 block mb-1">Add Note</label>
                      <input
                        type="text"
                        name="resolutionNote"
                        placeholder="e.g. Electrician fixed on 24 Oct"
                        className="input w-full text-xs"
                      />
                    </div>
                  </div>
                  <button type="submit" disabled={isSubmitting} className="btn btn-primary text-xs w-full">
                    {isSubmitting ? "Updating..." : "Save Status & Action Note"}
                  </button>
                </form>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-surface-100">
              <button onClick={() => setSelectedComplaint(null)} className="btn btn-outline text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
