import Link from "next/link";
import {
  Building2,
  Shield,
  BarChart3,
  Users,
  ChevronRight,
  Landmark,
  FileText,
  Bell,
  CheckCircle2,
  Lock,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface-50 dark:bg-[#0f172a] text-surface-900 dark:text-slate-100 transition-colors">
      {/* Navigation */}
      <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#1e293b]/95 backdrop-blur-sm border-b border-surface-200 dark:border-[#2c3a50]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center shadow-sm">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-surface-900 dark:text-white leading-tight">
                  Shagun Saral 207
                </h1>
                <p className="text-xs text-surface-500 dark:text-slate-400 leading-tight">
                  Gandhinagar, Gujarat
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-surface-700 dark:text-slate-200 hover:text-primary-600 dark:hover:text-blue-400 text-sm font-medium transition-colors"
              >
                <Users className="w-4 h-4" />
                <span className="hidden sm:inline">Resident Login</span>
              </Link>
              <Link
                href="/login/admin"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors shadow-sm"
              >
                <Shield className="w-4 h-4" />
                <span>Admin Login</span>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-primary-950 to-slate-900 text-white">
        <div className="absolute inset-0 opacity-15">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `radial-gradient(circle at 25% 25%, rgba(59,130,246,0.2) 0%, transparent 50%),
                                radial-gradient(circle at 75% 75%, rgba(16,185,129,0.15) 0%, transparent 50%)`,
            }}
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-32">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white/10 backdrop-blur-sm rounded-full mb-6 border border-white/15">
              <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
              <span className="text-xs sm:text-sm text-white/90 font-medium">
                Official Society Management &amp; Financial Portal
              </span>
            </div>

            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white mb-6 leading-tight">
              Welcome to
              <br />
              <span className="text-blue-400">Shagun Saral 207</span>
            </h2>

            <p className="text-base sm:text-lg text-slate-300 mb-10 max-w-xl leading-relaxed">
              Complete society management, verified financial transparency, automated maintenance billing, and member access for all 192 flats across Blocks A, B, C, and D.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-primary-600 hover:bg-primary-500 text-white rounded-xl text-sm font-semibold transition-all shadow-md hover:shadow-lg"
              >
                <Users className="w-4 h-4" />
                Resident Sign-In
              </Link>
              <Link
                href="/login/admin"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-slate-800/90 hover:bg-slate-700 text-white border border-slate-600 rounded-xl text-sm font-semibold transition-all shadow-md"
              >
                <Shield className="w-4 h-4 text-blue-400" />
                Admin Sign-In
              </Link>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-16">
            {[
              { label: "Residential Blocks", value: "4 (A, B, C, D)", icon: Building2 },
              { label: "Total Society Flats", value: "192", icon: Users },
              { label: "Financial Records", value: "100% Audited", icon: BarChart3 },
              { label: "Governance Model", value: "Two-Person Approval", icon: Shield },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-white/10 dark:bg-slate-800/60 backdrop-blur-sm rounded-xl p-5 border border-white/10 dark:border-slate-700/60"
              >
                <stat.icon className="w-5 h-5 text-blue-400 mb-2" />
                <p className="text-xl sm:text-2xl font-bold text-white">{stat.value}</p>
                <p className="text-xs sm:text-sm text-slate-300">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20 bg-white dark:bg-[#1e293b] border-b border-surface-200 dark:border-[#2c3a50]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h3 className="text-3xl font-bold text-surface-900 dark:text-white mb-3">
              Society Features &amp; Governance
            </h3>
            <p className="text-sm sm:text-base text-surface-500 dark:text-slate-400 max-w-2xl mx-auto">
              Built specifically for Shagun Saral 207 to ensure strict separation of duties, financial transparency, and prompt member communication.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Landmark,
                title: "Financial Transparency",
                description:
                  "Real-time income and expenditure tracking with detailed vouchers, receipts, and immutable audit logs.",
                color: "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/60",
              },
              {
                icon: FileText,
                title: "Maintenance Management",
                description:
                  "Configured monthly rates (₹3,000 owner / ₹3,300 tenant), 10th-of-month due dates, and FIFO payment allocation.",
                color: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/60",
              },
              {
                icon: Bell,
                title: "Automated Reminders",
                description:
                  "Timely maintenance reminders on the 10th and overdue notifications via verified Email and WhatsApp Business integration.",
                color: "bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/60",
              },
              {
                icon: Shield,
                title: "Two-Person Expense Approval",
                description:
                  "Expense vouchers cannot be approved by their submitter; strict dual authorization enforced in the backend.",
                color: "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900/60",
              },
              {
                icon: Lock,
                title: "Admin & Resident Portals",
                description:
                  "Dedicated login for society administration; normal residents have strict read-only access limited to their own flat.",
                color: "bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-900/60",
              },
              {
                icon: BarChart3,
                title: "Bank Reconciliation & Backups",
                description:
                  "Automated daily cryptographic backups with SHA-256 verification and bank statement reconciliation for the committee.",
                color: "bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border-teal-200 dark:border-teal-900/60",
              },
            ].map((feature, idx) => (
              <div
                key={idx}
                className="card p-6 bg-surface-50 dark:bg-[#162032] border border-surface-200 dark:border-[#2c3a50]"
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 border ${feature.color}`}
                >
                  <feature.icon className="w-5 h-5" />
                </div>
                <h4 className="text-base font-bold text-surface-900 dark:text-white mb-2">
                  {feature.title}
                </h4>
                <p className="text-xs sm:text-sm text-surface-500 dark:text-slate-400 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 bg-surface-100 dark:bg-[#0f172a] text-surface-500 dark:text-slate-400 text-xs border-t border-surface-200 dark:border-[#2c3a50]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>&copy; {new Date().getFullYear()} Shagun Saral 207 Society Committee, Gandhinagar, Gujarat. All rights reserved.</p>
          <div className="flex gap-4">
            <Link href="/login" className="hover:text-surface-900 dark:hover:text-white transition-colors">
              Resident Login
            </Link>
            <Link href="/login/admin" className="hover:text-surface-900 dark:hover:text-white transition-colors">
              Admin Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
