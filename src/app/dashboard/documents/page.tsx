import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  FileText,
  Download,
  ShieldCheck,
  Calendar,
  FileSpreadsheet,
  Award,
  Search,
  BookOpen,
} from "lucide-react";
import Link from "next/link";

export default async function DocumentsPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const documents = [
    {
      title: "Audited Financial Balance Sheet (FY 2025-26)",
      category: "Audit & Finance",
      date: "15 April 2026",
      size: "2.4 MB",
      format: "PDF",
      verifiedBy: "M/s. Shah & Associates, Chartered Accountants",
    },
    {
      title: "Annual General Meeting (AGM) Minutes & Resolutions",
      category: "Meeting Minutes",
      date: "10 September 2026",
      size: "1.1 MB",
      format: "PDF",
      verifiedBy: "Managing Committee, Shagun Saral 207",
    },
    {
      title: "Society Registration Certificate & Bye-Laws",
      category: "Legal & Statutory",
      date: "01 January 2022",
      size: "4.8 MB",
      format: "PDF",
      verifiedBy: "District Registrar of Co-operative Societies, Gandhinagar",
    },
    {
      title: "Fire Safety NOC & Inspection Compliance Report",
      category: "Safety & Compliance",
      date: "12 March 2026",
      size: "850 KB",
      format: "PDF",
      verifiedBy: "Gandhinagar Municipal Corporation Fire Department",
    },
    {
      title: "Quarterly Income & Expense Statement (Q2 2026)",
      category: "Audit & Finance",
      date: "05 October 2026",
      size: "1.5 MB",
      format: "PDF",
      verifiedBy: "Hon. Treasurer & Internal Auditor",
    },
    {
      title: "Lift AMC & Safety Fitness Certificate (Otis)",
      category: "Safety & Compliance",
      date: "20 August 2026",
      size: "620 KB",
      format: "PDF",
      verifiedBy: "Chief Electrical Inspector, Govt. of Gujarat",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">Documents &amp; Statutory Reports</h1>
          <p className="text-sm text-surface-500 mt-1">
            Complete transparency repository: audited balance sheets, AGM minutes, and compliance certificates.
          </p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {documents.map((doc, idx) => (
          <div key={idx} className="card p-5 flex flex-col justify-between hover:shadow-elevated transition-shadow">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="badge badge-neutral text-xs">{doc.category}</span>
                <span className="text-[11px] font-mono text-surface-400 font-semibold">{doc.format} &middot; {doc.size}</span>
              </div>
              <h3 className="font-bold text-surface-900 text-sm leading-snug">{doc.title}</h3>
              <p className="text-xs text-surface-400 mt-1">Issued: {doc.date}</p>
              <div className="flex items-center gap-1.5 text-xs text-surface-600 mt-2 bg-surface-50 p-2 rounded">
                <ShieldCheck className="w-3.5 h-3.5 text-accent-600 flex-shrink-0" />
                <span className="truncate">{doc.verifiedBy}</span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-surface-100 flex justify-between items-center">
              <span className="text-[11px] text-accent-700 font-semibold flex items-center gap-1">
                <Award className="w-3.5 h-3.5" /> Certified Authentic
              </span>
              <a
                href="#download"
                className="btn btn-outline py-1 px-3 text-xs"
              >
                <Download className="w-3.5 h-3.5 mr-1" /> Download
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
