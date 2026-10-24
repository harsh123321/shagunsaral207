"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "@/components/providers/theme-provider";
import {
  Building2,
  LayoutDashboard,
  CreditCard,
  TrendingUp,
  PartyPopper,
  Heart,
  Home,
  Megaphone,
  BookOpen,
  FileText,
  MessageSquare,
  User,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Shield,
  Bell,
  Sun,
  Moon,
  Landmark,
  Layers,
  Users,
  Briefcase,
  Wrench,
  Receipt,
  ArrowDownUp,
  FolderDown,
} from "lucide-react";

const navigationItems = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Maintenance",
    href: "/dashboard/maintenance",
    icon: CreditCard,
  },
  {
    label: "Monthly Expenses",
    href: "/dashboard/monthly-expenses",
    icon: Receipt,
  },
  {
    label: "Income & Expenditure",
    href: "/dashboard/finance",
    icon: TrendingUp,
  },
  {
    label: "Festival Management",
    href: "/dashboard/festivals",
    icon: PartyPopper,
  },
  {
    label: "Donations",
    href: "/dashboard/donations",
    icon: Heart,
  },
  {
    label: "Blocks & Flats",
    href: "/dashboard/blocks",
    icon: Home,
  },
  {
    label: "Committee Members",
    href: "/dashboard/committee",
    icon: Users,
  },
  {
    label: "Manager & Staff",
    href: "/dashboard/staff",
    icon: Briefcase,
  },
  {
    label: "Agencies & Vendors",
    href: "/dashboard/vendors",
    icon: Wrench,
  },
  {
    label: "Announcements",
    href: "/dashboard/announcements",
    icon: Megaphone,
  },
  {
    label: "Documents & Reports",
    href: "/dashboard/documents",
    icon: FileText,
  },
  {
    label: "Complaints",
    href: "/dashboard/complaints",
    icon: MessageSquare,
  },
];

const adminItems = [
  {
    label: "Bank & Account Balance",
    href: "/dashboard/admin/bank-reconciliation",
    icon: Landmark,
  },
  {
    label: "Import & Export",
    href: "/dashboard/admin/import-export",
    icon: ArrowDownUp,
  },
  {
    label: "Flat Mapping Config",
    href: "/dashboard/admin/flats",
    icon: Layers,
  },
  {
    label: "Audit Logs",
    href: "/dashboard/admin/audit",
    icon: FileText,
  },
  {
    label: "Society Settings & Backups",
    href: "/dashboard/admin/settings",
    icon: Settings,
  },
];

export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { theme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const isAdmin =
    session?.user?.role === "SUPER_ADMIN" ||
    session?.user?.role === "COMMITTEE_MEMBER";

  const isNavActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  };

  const roleLabel: Record<string, string> = {
    SUPER_ADMIN: "Super Admin",
    COMMITTEE_MEMBER: "Committee",
    RESIDENT: "Resident",
    AUDITOR: "Auditor",
  };

  const roleBadgeColor: Record<string, string> = {
    SUPER_ADMIN: "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-900/60",
    COMMITTEE_MEMBER: "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-900/60",
    RESIDENT: "bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-400 border-green-200 dark:border-green-900/60",
    AUDITOR: "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-900/60",
  };

  return (
    <div className="min-h-screen bg-surface-50 dark:bg-[#0b0f19] text-surface-900 dark:text-surface-100 transition-colors duration-200">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-xs"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 z-50 h-full w-72 bg-white dark:bg-[#111827] border-r border-surface-200 dark:border-[#1f293d] transform transition-transform duration-200 ease-in-out lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between h-16 px-5 border-b border-surface-100 dark:border-[#1f293d]">
            <Link href="/dashboard" className="flex items-center gap-3">
              <div className="w-9 h-9 bg-primary-600 rounded-xl flex items-center justify-center shadow-sm">
                <Building2 className="w-4.5 h-4.5 text-white" />
              </div>
              <div>
                <p className="font-bold text-sm text-surface-900 dark:text-white leading-tight">
                  Shagun Saral
                </p>
                <p className="text-[11px] text-surface-400 dark:text-surface-400 leading-tight">
                  207 &middot; Gandhinagar
                </p>
              </div>
            </Link>
            <button
              className="lg:hidden p-1.5 text-surface-400 hover:text-surface-600 dark:hover:text-surface-200"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Nav Items */}
          <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
            {navigationItems.map((item) => {
              const active = isNavActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary-50 dark:bg-primary-950/50 text-primary-700 dark:text-primary-300 border border-primary-100 dark:border-primary-900/50"
                      : "text-surface-600 dark:text-surface-300 hover:bg-surface-50 dark:hover:bg-surface-800/40 hover:text-surface-900 dark:hover:text-white border border-transparent"
                  }`}
                >
                  <item.icon
                    className={`w-[18px] h-[18px] flex-shrink-0 ${
                      active ? "text-primary-600 dark:text-primary-400" : "text-surface-400"
                    }`}
                  />
                  {item.label}
                </Link>
              );
            })}

            {/* Admin Section */}
            {isAdmin && (
              <>
                <div className="pt-4 pb-2 px-3">
                  <p className="text-[11px] font-semibold text-surface-400 uppercase tracking-wider">
                    Committee Administration
                  </p>
                </div>
                {adminItems.map((item) => {
                  const active = isNavActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        active
                          ? "bg-primary-50 dark:bg-primary-950/50 text-primary-700 dark:text-primary-300 border border-primary-100 dark:border-primary-900/50"
                          : "text-surface-600 dark:text-surface-300 hover:bg-surface-50 dark:hover:bg-surface-800/40 hover:text-surface-900 dark:hover:text-white border border-transparent"
                      }`}
                    >
                      <item.icon
                        className={`w-[18px] h-[18px] flex-shrink-0 ${
                          active ? "text-primary-600 dark:text-primary-400" : "text-surface-400"
                        }`}
                      />
                      {item.label}
                    </Link>
                  );
                })}
              </>
            )}
          </nav>

          {/* User Profile */}
          <div className="border-t border-surface-100 dark:border-[#1f293d] p-3">
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-surface-50 dark:hover:bg-surface-800/40 transition-colors text-left"
              >
                <div className="w-8 h-8 bg-primary-100 dark:bg-primary-950/80 rounded-full flex items-center justify-center flex-shrink-0 text-primary-600 dark:text-primary-400">
                  <User className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-surface-900 dark:text-white truncate">
                    {session?.user?.name || "Committee Admin"}
                  </p>
                  <span
                    className={`inline-flex text-[10px] font-medium px-1.5 py-0.5 rounded-full border ${
                      roleBadgeColor[
                        session?.user?.role as keyof typeof roleBadgeColor
                      ] || "bg-surface-50 text-surface-600 border-surface-200"
                    }`}
                  >
                    {roleLabel[
                      session?.user?.role as keyof typeof roleLabel
                    ] || "Committee"}
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-surface-400 transition-transform ${
                    showUserMenu ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* User dropdown */}
              {showUserMenu && (
                <div className="absolute bottom-full left-0 right-0 mb-2 bg-white dark:bg-[#1f293d] border border-surface-200 dark:border-[#374151] rounded-lg shadow-elevated py-1 animate-scaleIn">
                  <button
                    onClick={() => signOut({ callbackUrl: "/" })}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-72">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm border-b border-surface-200 dark:border-[#1f293d] h-16 transition-colors duration-200">
          <div className="flex items-center justify-between h-full px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                className="lg:hidden p-2 text-surface-500 hover:text-surface-700 dark:text-surface-400 dark:hover:text-surface-200 rounded-lg hover:bg-surface-50 dark:hover:bg-surface-800"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="lg:hidden flex items-center gap-2">
                <div className="w-7 h-7 bg-primary-600 rounded-lg flex items-center justify-center">
                  <Building2 className="w-3.5 h-3.5 text-white" />
                </div>
                <span className="font-semibold text-sm text-surface-900 dark:text-white">
                  SS 207
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {/* Theme Toggle Button */}
              <button
                onClick={toggleTheme}
                aria-label="Toggle dark mode"
                className="p-2 text-surface-500 hover:text-surface-700 dark:text-surface-400 dark:hover:text-amber-300 rounded-lg hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors"
                title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              >
                {theme === "dark" ? (
                  <Sun className="w-5 h-5 text-amber-400" />
                ) : (
                  <Moon className="w-5 h-5 text-surface-600" />
                )}
              </button>

              <button className="relative p-2 text-surface-400 hover:text-surface-600 dark:hover:text-surface-200 rounded-lg hover:bg-surface-50 dark:hover:bg-surface-800">
                <Bell className="w-5 h-5" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-accent-500 rounded-full" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="px-4 sm:px-6 lg:px-8 py-6">{children}</main>
      </div>
    </div>
  );
}
