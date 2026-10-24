"use client";

import { useState } from "react";
import { createAnnouncement } from "@/actions/announcements";
import {
  Megaphone,
  PlusCircle,
  Calendar,
  AlertTriangle,
  Globe,
  Lock,
  X,
  Search,
} from "lucide-react";

interface AnnouncementsClientProps {
  announcements: any[];
  userRole: string;
}

export default function AnnouncementsClient({
  announcements,
  userRole,
}: AnnouncementsClientProps) {
  const [showModal, setShowModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const isAdmin = userRole === "SUPER_ADMIN" || userRole === "COMMITTEE_MEMBER";

  const filtered = announcements.filter((a) => {
    const matchesPriority = priorityFilter === "ALL" || a.priority === priorityFilter;
    const matchesSearch =
      a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.content.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesPriority && matchesSearch;
  });

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFormMessage(null);
    const formData = new FormData(e.currentTarget);
    const res = await createAnnouncement(formData);
    setIsSubmitting(false);

    if (res.error) {
      setFormMessage({ type: "error", text: res.error });
    } else {
      setFormMessage({ type: "success", text: res.message || "Announcement published!" });
      setTimeout(() => {
        setShowModal(false);
        setFormMessage(null);
      }, 1500);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">Society Announcements</h1>
          <p className="text-sm text-surface-500 mt-1">
            Official notices, committee meeting resolutions, maintenance alerts &amp; event updates.
          </p>
        </div>

        {isAdmin && (
          <button onClick={() => setShowModal(true)} className="btn btn-primary">
            <PlusCircle className="w-4 h-4 mr-2" /> Post Announcement
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-surface-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search announcements..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input pl-9 py-1.5 text-xs w-full"
            />
          </div>

          <div>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="input py-1.5 text-xs w-full"
            >
              <option value="ALL">All Priorities</option>
              <option value="URGENT">Urgent Notices</option>
              <option value="HIGH">High Priority</option>
              <option value="NORMAL">Normal</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Announcements Feed */}
      <div className="space-y-4">
        {filtered.length > 0 ? (
          filtered.map((a) => (
            <div
              key={a.id}
              className={`card p-6 border-l-4 transition-all ${
                a.priority === "URGENT"
                  ? "border-l-red-500 bg-red-50/10"
                  : a.priority === "HIGH"
                  ? "border-l-amber-500"
                  : "border-l-primary-500"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className={`badge text-[10px] ${
                        a.priority === "URGENT"
                          ? "badge-danger"
                          : a.priority === "HIGH"
                          ? "badge-warning"
                          : "badge-neutral"
                      }`}
                    >
                      {a.priority}
                    </span>
                    {a.isPublic && (
                      <span className="badge badge-success text-[10px] flex items-center gap-1">
                        <Globe className="w-3 h-3" /> Public
                      </span>
                    )}
                    <span className="text-xs text-surface-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(a.publishDate).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-surface-900">{a.title}</h3>
                </div>
              </div>

              <div className="mt-3 text-sm text-surface-700 whitespace-pre-line leading-relaxed">
                {a.content}
              </div>

              <div className="mt-4 pt-3 border-t border-surface-100 flex items-center justify-between text-xs text-surface-400">
                <span>By: {a.author?.name || "Managing Committee"}</span>
                <span>Shagun Saral 207 Notice Board</span>
              </div>
            </div>
          ))
        ) : (
          <div className="card p-12 text-center text-surface-400">
            <Megaphone className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="font-medium">No announcements published matching your search.</p>
          </div>
        )}
      </div>

      {/* MODAL: POST ANNOUNCEMENT */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-lg w-full p-6 animate-scaleIn">
            <div className="flex items-center justify-between pb-4 border-b border-surface-100">
              <h3 className="font-bold text-surface-900 text-lg">Post Official Announcement</h3>
              <button onClick={() => setShowModal(false)} className="text-surface-400 hover:text-surface-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Notice Title</label>
                <input
                  type="text"
                  name="title"
                  placeholder="e.g. Annual General Body Meeting (AGM) Scheduled"
                  required
                  className="input w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Priority</label>
                  <select name="priority" className="input w-full">
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High Priority</option>
                    <option value="URGENT">Urgent Emergency</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-surface-700 block mb-1">Public Landing Page</label>
                  <select name="isPublic" className="input w-full">
                    <option value="false">Members Only (Private)</option>
                    <option value="true">Show on Public Website</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-surface-700 block mb-1">Notice Content</label>
                <textarea
                  name="content"
                  rows={5}
                  placeholder="Enter full announcement details, timings, instructions..."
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
                <button type="button" onClick={() => setShowModal(false)} className="btn btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="btn btn-primary text-xs">
                  {isSubmitting ? "Publishing..." : "Publish Announcement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
