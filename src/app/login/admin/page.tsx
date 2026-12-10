"use client";

import { useState, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
  CheckCircle,
  Users,
} from "lucide-react";

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <AdminLoginForm />
    </Suspense>
  );
}

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        portal: "admin",
        redirect: false,
      });

      if (result?.error) {
        if (result.error.includes("ADMIN_ROLE_REQUIRED") || result.error === "Configuration") {
          setError(
            "Access Restricted: This account does not possess Administrator privileges. Please sign in via the Resident Login portal."
          );
        } else {
          setError("Invalid admin credentials. Please verify your email and password.");
        }
      } else {
        router.push(callbackUrl);
        router.refresh();
      }
    } catch {
      setError("An unexpected error occurred during verification. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-surface-50 dark:bg-[#0f172a] text-surface-900 dark:text-slate-100 transition-colors">
      {/* Left Panel — Admin Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-slate-900 via-slate-800 to-primary-950 relative overflow-hidden text-white border-r border-slate-700/50">
        <div className="absolute inset-0 opacity-15">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `radial-gradient(circle at 25% 20%, rgba(59,130,246,0.3) 0%, transparent 50%),
                                radial-gradient(circle at 75% 80%, rgba(16,185,129,0.2) 0%, transparent 50%)`,
            }}
          />
        </div>

        <div className="relative flex flex-col justify-center px-16 z-10">
          <div className="flex items-center gap-3.5 mb-8">
            <div className="w-14 h-14 bg-blue-600/20 backdrop-blur-md rounded-2xl flex items-center justify-center border border-blue-400/30">
              <Building2 className="w-7 h-7 text-blue-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-white tracking-tight">
                  Shagun Saral 207
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30 text-[11px] font-semibold">
                  Official
                </span>
              </div>
              <p className="text-xs text-slate-300">Society Governance &amp; Administration</p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/15 backdrop-blur-sm border border-blue-400/25 mb-6 w-fit">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <span className="text-xs font-medium text-blue-200">
              Administrator Management Portal
            </span>
          </div>

          <h2 className="text-4xl font-extrabold text-white leading-tight mb-5">
            Executive Controls
            <br />
            <span className="text-blue-400">&amp; Financial Authority</span>
          </h2>

          <p className="text-base text-slate-300 max-w-md leading-relaxed mb-10">
            Authorized administration portal for maintenance billing, payment recording, financial reconciliation, expense vouchers, and reminder dispatches.
          </p>

          <div className="space-y-3.5">
            {[
              "Record and verify member maintenance collections (FIFO allocation)",
              "Multi-voucher expense tracking with 2-person approval workflow",
              "Automated maintenance reminder dispatches via Email & WhatsApp",
              "Society bank account reconciliation and ledger audits",
              "SHA-256 verified automated cryptographic database backups",
            ].map((item, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <CheckCircle className="w-4 h-4 text-blue-400 flex-shrink-0" />
                <span className="text-slate-200 text-sm font-medium">{item}</span>
              </div>
            ))}
          </div>

          <div className="mt-12 pt-8 border-t border-slate-700/60 flex items-center gap-3 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Strict Role-Based Access Control enforced on all administrative endpoints.</span>
          </div>
        </div>
      </div>

      {/* Right Panel — Admin Sign-in Form */}
      <div className="flex-1 flex flex-col justify-center px-6 sm:px-12 lg:px-16 xl:px-24">
        <div className="w-full max-w-md mx-auto">
          {/* Header navigation */}
          <div className="mb-8 flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-surface-500 dark:text-slate-400 hover:text-surface-800 dark:hover:text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Home
            </Link>

            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              <Users className="w-3.5 h-3.5" />
              Resident Sign-In &rarr;
            </Link>
          </div>

          <div className="p-8 bg-white dark:bg-[#1e293b] rounded-2xl border border-surface-200 dark:border-[#2c3a50] shadow-card">
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="p-1.5 bg-blue-50 dark:bg-blue-950/60 rounded-lg text-blue-600 dark:text-blue-400">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <h2 className="text-xl font-bold text-surface-900 dark:text-white">
                  Admin Sign-In
                </h2>
              </div>
              <p className="text-xs text-surface-500 dark:text-slate-400">
                Enter your administrator email and password
              </p>
            </div>

            {/* Error Message */}
            {error && (
              <div className="flex items-start gap-2.5 p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl mb-6 animate-fadeIn">
                <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-red-700 dark:text-red-300 leading-relaxed font-medium">
                  {error}
                </p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-medium text-surface-700 dark:text-slate-300 mb-1.5"
                >
                  Administrator Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400 dark:text-slate-500" />
                  <input
                    id="admin-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-surface-300 dark:border-[#334155] bg-white dark:bg-[#162032] text-surface-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                    placeholder="admin@shagunsaral207.com"
                    required
                    autoComplete="email"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-medium text-surface-700 dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400 dark:text-slate-500" />
                  <input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-11 py-2.5 text-sm rounded-lg border border-surface-300 dark:border-[#334155] bg-white dark:bg-[#162032] text-surface-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                    placeholder="••••••••••••"
                    required
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-600 dark:text-slate-500 dark:hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm hover:shadow disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Verifying Credentials...</span>
                    </>
                  ) : (
                    <span>Sign In to Admin Portal</span>
                  )}
                </button>
              </div>
            </form>

            <div className="mt-6 pt-5 border-t border-surface-100 dark:border-[#273549] text-center">
              <p className="text-xs text-surface-500 dark:text-slate-400">
                Are you a Flat Resident or Member?{" "}
                <Link
                  href="/login"
                  className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
                >
                  Use Resident Login
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

