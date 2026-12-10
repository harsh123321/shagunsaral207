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
  Shield,
  KeyRound,
  CheckCircle2,
} from "lucide-react";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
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
        portal: "member",
        redirect: false,
      });

      if (result?.error) {
        setError("Invalid email address or password. Please verify your credentials.");
      } else {
        router.push(callbackUrl);
        router.refresh();
      }
    } catch {
      setError("An unexpected error occurred during sign-in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-surface-50 dark:bg-[#0f172a] text-surface-900 dark:text-slate-100 transition-colors">
      {/* Left Panel — Resident Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-primary-900 via-primary-800 to-slate-900 relative overflow-hidden text-white border-r border-slate-700/50">
        <div className="absolute inset-0 opacity-15">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `radial-gradient(circle at 30% 20%, rgba(255,255,255,0.2) 0%, transparent 50%),
                                radial-gradient(circle at 70% 80%, rgba(52,211,153,0.15) 0%, transparent 50%)`,
            }}
          />
        </div>

        <div className="relative flex flex-col justify-center px-16 z-10">
          <div className="flex items-center gap-3.5 mb-8">
            <div className="w-14 h-14 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20">
              <Building2 className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">
                Shagun Saral 207
              </h1>
              <p className="text-xs text-white/70">Resident &amp; Member Portal &middot; Gandhinagar</p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/15 mb-6 w-fit">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-medium text-white/90">
              Resident Self-Service &amp; Financial Transparency
            </span>
          </div>

          <h2 className="text-4xl font-extrabold text-white leading-tight mb-5">
            Your Society Records,
            <br />
            <span className="text-emerald-400">100% Transparent.</span>
          </h2>

          <p className="text-base text-white/80 max-w-md leading-relaxed mb-10">
            Sign in with your registered resident account to view your flat&apos;s maintenance bills, download official payment receipts, and review verified society expense summaries.
          </p>

          <div className="space-y-3.5">
            {[
              "View maintenance bills, payment history & ledger receipts",
              "Check approved monthly expense reports & income summaries",
              "Access society announcements & AGM notices",
              "Submit maintenance requests, feedback & suggestions",
            ].map((item, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span className="text-white/90 text-sm font-medium">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel — Resident Sign-in Form */}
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
              href="/login/admin"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 dark:text-blue-400 hover:underline"
            >
              <Shield className="w-3.5 h-3.5" />
              Admin Login &rarr;
            </Link>
          </div>

          <div className="p-8 bg-white dark:bg-[#1e293b] rounded-2xl border border-surface-200 dark:border-[#2c3a50] shadow-card">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-surface-900 dark:text-white">
                Resident Sign-In
              </h2>
              <p className="text-xs text-surface-500 dark:text-slate-400 mt-1">
                Enter your registered resident email and password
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
                  htmlFor="member-email"
                  className="block text-xs font-medium text-surface-700 dark:text-slate-300 mb-1.5"
                >
                  Registered Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400 dark:text-slate-500" />
                  <input
                    id="member-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-surface-300 dark:border-[#334155] bg-white dark:bg-[#162032] text-surface-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-colors"
                    placeholder="resident@shagunsaral207.com"
                    required
                    autoComplete="email"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="member-password"
                  className="block text-xs font-medium text-surface-700 dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400 dark:text-slate-500" />
                  <input
                    id="member-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-11 py-2.5 text-sm rounded-lg border border-surface-300 dark:border-[#334155] bg-white dark:bg-[#162032] text-surface-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-colors"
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
                  className="w-full py-2.5 px-4 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm hover:shadow disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <span>Sign In to Resident Portal</span>
                  )}
                </button>
              </div>
            </form>

            <div className="mt-6 pt-5 border-t border-surface-100 dark:border-[#273549] text-center">
              <p className="text-xs text-surface-500 dark:text-slate-400">
                Are you a Society Administrator?{" "}
                <Link
                  href="/login/admin"
                  className="text-primary-600 dark:text-blue-400 font-semibold hover:underline"
                >
                  Use Admin Login
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
