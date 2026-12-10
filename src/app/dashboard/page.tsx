import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { formatCurrency } from "@/lib/utils";
import {
  CreditCard,
  TrendingUp,
  TrendingDown,
  Building2,
  Home,
  Users,
  Calendar,
  Megaphone,
  ArrowUpRight,
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  Clock,
  Shield,
  FileText,
  Bell,
} from "lucide-react";
import Link from "next/link";

export default async function DashboardPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const isResident = session.user.role === "RESIDENT";
  const isAdmin = session.user.role === "SUPER_ADMIN" || session.user.role === "COMMITTEE_MEMBER";

  // Fetch real data from database
  const [
    flatCount,
    blockStats,
    occupancyStats,
    announcementCount,
    recentAnnouncements,
    totalPayments,
    totalExpenses,
    residentFlat,
  ] = await Promise.all([
    prisma.flat.count(),
    prisma.block.findMany({
      select: { name: true, totalFlats: true, totalFloors: true },
      orderBy: { name: "asc" },
    }),
    prisma.flat.groupBy({
      by: ["occupancyStatus"],
      _count: { id: true },
    }),
    prisma.announcement.count({ where: { status: "PUBLISHED" } }),
    prisma.announcement.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { publishDate: "desc" },
      take: 5,
      select: {
        id: true,
        title: true,
        priority: true,
        publishDate: true,
      },
    }),
    prisma.payment.findMany({
      where: { isReversed: false },
      select: { amount: true },
    }),
    prisma.expense.findMany({
      where: { status: { in: ["APPROVED", "PAID"] }, isReversed: false },
      select: { amount: true },
    }),
    isResident
      ? prisma.flat.findFirst({
          where: {
            OR: [
              { residents: { some: { userId: session.user.id, isActive: true } } },
              { ownerEmail: { equals: session.user.email, mode: "insensitive" } },
              { tenantEmail: { equals: session.user.email, mode: "insensitive" } },
            ],
          },
          include: {
            block: true,
            maintenanceBills: {
              orderBy: { billingPeriod: "desc" },
              take: 1,
              include: { penalties: true },
            },
          },
        })
      : null,
  ]);

  // Genuine financial totals from database
  const totalCollectionsPaise = totalPayments.reduce((acc, p) => acc + p.amount, 0);
  const totalApprovedExpensesPaise = totalExpenses.reduce((acc, e) => acc + e.amount, 0);

  // Get maintenance rates
  const rates = await prisma.maintenanceRate.findMany({
    where: { isActive: true },
    orderBy: { occupancyType: "asc" },
  });

  // Calculate occupancy breakdown
  const occupancy: Record<string, number> = {};
  for (const stat of occupancyStats) {
    occupancy[stat.occupancyStatus] = stat._count.id;
  }
  const ownerOccupied = occupancy["OWNER_OCCUPIED"] || 0;
  const rented = occupancy["RENTED"] || 0;
  const vacant = occupancy["VACANT"] || 0;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900 dark:text-white">
            {isResident ? "Resident Portal Dashboard" : "Society Management Dashboard"}
          </h1>
          <p className="text-sm text-surface-500 dark:text-slate-400 mt-1">
            Welcome back, {session.user.name}. Here&apos;s your verified society overview.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-surface-500 dark:text-slate-400">
          <Calendar className="w-4 h-4 text-primary-500" />
          {new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "Asia/Kolkata",
          })}
        </div>
      </div>

      {/* Resident Flat Card (If logged in as normal resident) */}
      {isResident && residentFlat && (
        <div className="card p-6 bg-gradient-to-r from-blue-50/70 via-white to-emerald-50/70 dark:from-[#162032] dark:via-[#1e293b] dark:to-[#162923] border border-blue-200/80 dark:border-[#2c3a50]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-primary-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
                {residentFlat.flatCode}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-surface-900 dark:text-white">
                    Flat {residentFlat.flatCode} &middot; Block {residentFlat.block.name}
                  </h2>
                  <span className="badge badge-success text-xs">
                    {residentFlat.occupancyStatus === "OWNER_OCCUPIED" ? "Owner-Occupied" : "Rented"}
                  </span>
                </div>
                <p className="text-xs text-surface-500 dark:text-slate-400 mt-0.5">
                  Registered Name: <span className="font-semibold text-surface-800 dark:text-slate-200">{residentFlat.ownerName || residentFlat.tenantName || session.user.name}</span>
                </p>
              </div>
            </div>

            {residentFlat.maintenanceBills.length > 0 ? (
              <div className="flex items-center gap-6">
                <div>
                  <p className="text-xs text-surface-500 dark:text-slate-400">Latest Bill ({residentFlat.maintenanceBills[0].billingPeriod})</p>
                  <p className="text-lg font-bold text-surface-900 dark:text-white">
                    {formatCurrency(residentFlat.maintenanceBills[0].closingBalance)}
                  </p>
                  <span className={`badge text-[10px] mt-1 ${
                    residentFlat.maintenanceBills[0].paymentStatus === "PAID"
                      ? "badge-success"
                      : residentFlat.maintenanceBills[0].paymentStatus === "OVERDUE"
                      ? "badge-danger"
                      : "badge-warning"
                  }`}>
                    {residentFlat.maintenanceBills[0].paymentStatus}
                  </span>
                </div>
                <Link
                  href="/dashboard/maintenance"
                  className="btn btn-primary text-xs flex items-center gap-1.5"
                >
                  View Receipts &rarr;
                </Link>
              </div>
            ) : (
              <div className="text-xs text-surface-500 dark:text-slate-400">
                No bills generated yet for this flat.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quick Stats - Real Data from DB */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 bg-primary-50 dark:bg-primary-950/60 rounded-xl flex items-center justify-center">
              <Building2 className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            </div>
            <span className="text-xs font-medium text-surface-400 dark:text-slate-400">Total Society</span>
          </div>
          <p className="text-2xl font-bold text-surface-900 dark:text-white">{flatCount}</p>
          <p className="text-sm text-surface-500 dark:text-slate-400 mt-1">Residential Flats</p>
          <div className="flex gap-3 mt-3 text-xs">
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">{ownerOccupied} owner</span>
            <span className="text-blue-600 dark:text-blue-400 font-medium">{rented} rented</span>
            <span className="text-surface-400 dark:text-slate-500">{vacant} vacant</span>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Total Collections</span>
          </div>
          <p className="text-2xl font-bold text-surface-900 dark:text-white">
            {formatCurrency(totalCollectionsPaise)}
          </p>
          <p className="text-sm text-surface-500 dark:text-slate-400 mt-1">
            Verified Payments
          </p>
          <p className="text-xs text-surface-400 dark:text-slate-500 mt-3">
            Deposited to Society Bank Account
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 bg-red-50 dark:bg-red-950/60 rounded-xl flex items-center justify-center">
              <TrendingDown className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
            <span className="text-xs font-medium text-red-600 dark:text-red-400">Approved Expenses</span>
          </div>
          <p className="text-2xl font-bold text-surface-900 dark:text-white">
            {formatCurrency(totalApprovedExpensesPaise)}
          </p>
          <p className="text-sm text-surface-500 dark:text-slate-400 mt-1">
            Society Outflow
          </p>
          <p className="text-xs text-surface-400 dark:text-slate-500 mt-3">
            Audited &amp; Dual-Approved Vouchers
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 bg-amber-50 dark:bg-amber-950/60 rounded-xl flex items-center justify-center">
              <Megaphone className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <span className="text-xs font-medium text-surface-400 dark:text-slate-400">Notices</span>
          </div>
          <p className="text-2xl font-bold text-surface-900 dark:text-white">
            {announcementCount}
          </p>
          <p className="text-sm text-surface-500 dark:text-slate-400 mt-1">
            Published Announcements
          </p>
          <p className="text-xs text-surface-400 dark:text-slate-500 mt-3">Active society updates</p>
        </div>
      </div>

      {/* Maintenance Rates & Occupancy Breakdown */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Approved Rates */}
        <div className="card">
          <div className="px-6 py-4 border-b border-surface-100 dark:border-[#273549] flex items-center justify-between">
            <h3 className="font-semibold text-surface-900 dark:text-white">
              Approved Maintenance Rates
            </h3>
            <span className="text-xs text-surface-500 dark:text-slate-400">Due on 10th of every month</span>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {rates.length > 0 ? (
                rates.map((rate) => (
                  <div
                    key={rate.id}
                    className="flex items-center justify-between p-4 bg-surface-50 dark:bg-[#162032] border border-surface-200 dark:border-[#2c3a50] rounded-xl"
                  >
                    <div>
                      <p className="font-medium text-surface-900 dark:text-white text-sm">
                        {rate.occupancyType === "OWNER_OCCUPIED"
                          ? "Owner-Occupied Flat"
                          : rate.occupancyType === "RENTED"
                          ? "Rented Flat"
                          : "Vacant Flat"}
                      </p>
                      <p className="text-xs text-surface-400 dark:text-slate-500 mt-0.5">
                        Late fee after grace period: ₹100
                      </p>
                    </div>
                    <p className="text-xl font-bold text-primary-600 dark:text-blue-400">
                      {formatCurrency(rate.rateInPaise)}
                      <span className="text-xs font-normal text-surface-400 dark:text-slate-500">
                        /month
                      </span>
                    </p>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-surface-400">
                  <CreditCard className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No maintenance rates recorded yet.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Occupancy Overview */}
        <div className="card">
          <div className="px-6 py-4 border-b border-surface-100 dark:border-[#273549]">
            <h3 className="font-semibold text-surface-900 dark:text-white">
              Occupancy Overview
            </h3>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {/* Visual bar */}
              <div className="h-4 rounded-full overflow-hidden flex bg-surface-100 dark:bg-slate-700">
                {ownerOccupied > 0 && (
                  <div
                    className="bg-emerald-500 transition-all duration-500"
                    style={{
                      width: `${(ownerOccupied / flatCount) * 100}%`,
                    }}
                  />
                )}
                {rented > 0 && (
                  <div
                    className="bg-blue-500 transition-all duration-500"
                    style={{
                      width: `${(rented / flatCount) * 100}%`,
                    }}
                  />
                )}
                {vacant > 0 && (
                  <div
                    className="bg-slate-400 dark:bg-slate-600 transition-all duration-500"
                    style={{
                      width: `${(vacant / flatCount) * 100}%`,
                    }}
                  />
                )}
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-900/50">
                  <div className="flex items-center gap-1.5 mb-1">
                    <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full" />
                    <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                      Owner
                    </span>
                  </div>
                  <p className="text-xl font-bold text-surface-900 dark:text-white">
                    {ownerOccupied}
                  </p>
                  <p className="text-xs text-surface-500 dark:text-slate-400">
                    {flatCount > 0 ? ((ownerOccupied / flatCount) * 100).toFixed(0) : 0}% of flats
                  </p>
                </div>

                <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-900/50">
                  <div className="flex items-center gap-1.5 mb-1">
                    <div className="w-2.5 h-2.5 bg-blue-500 rounded-full" />
                    <span className="text-xs font-medium text-blue-800 dark:text-blue-300">
                      Rented
                    </span>
                  </div>
                  <p className="text-xl font-bold text-surface-900 dark:text-white">
                    {rented}
                  </p>
                  <p className="text-xs text-surface-500 dark:text-slate-400">
                    {flatCount > 0 ? ((rented / flatCount) * 100).toFixed(0) : 0}% of flats
                  </p>
                </div>

                <div className="p-3 bg-surface-50 dark:bg-[#162032] rounded-xl border border-surface-200 dark:border-[#2c3a50]">
                  <div className="flex items-center gap-1.5 mb-1">
                    <div className="w-2.5 h-2.5 bg-slate-400 rounded-full" />
                    <span className="text-xs font-medium text-surface-700 dark:text-slate-300">
                      Vacant
                    </span>
                  </div>
                  <p className="text-xl font-bold text-surface-900 dark:text-white">
                    {vacant}
                  </p>
                  <p className="text-xs text-surface-500 dark:text-slate-400">
                    {flatCount > 0 ? ((vacant / flatCount) * 100).toFixed(0) : 0}% of flats
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions & Recent Announcements */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Quick Actions (Committee Only) */}
        {isAdmin && (
          <div className="card">
            <div className="px-6 py-4 border-b border-surface-100 dark:border-[#273549]">
              <h3 className="font-semibold text-surface-900 dark:text-white">Committee Quick Actions</h3>
            </div>
            <div className="p-4 space-y-1">
              {[
                {
                  label: "Send Maintenance Reminders",
                  href: "/dashboard/admin/reminders",
                  icon: Bell,
                  color: "text-amber-600 bg-amber-50 dark:bg-amber-950/50",
                },
                {
                  label: "Generate Monthly Bills",
                  href: "/dashboard/maintenance",
                  icon: CreditCard,
                  color: "text-primary-600 bg-primary-50 dark:bg-primary-950/50",
                },
                {
                  label: "Record Payment",
                  href: "/dashboard/maintenance",
                  icon: CheckCircle2,
                  color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50",
                },
                {
                  label: "Add Expense Voucher",
                  href: "/dashboard/finance",
                  icon: TrendingDown,
                  color: "text-red-600 bg-red-50 dark:bg-red-950/50",
                },
                {
                  label: "Bank Reconciliation",
                  href: "/dashboard/admin/bank-reconciliation",
                  icon: Shield,
                  color: "text-blue-600 bg-blue-50 dark:bg-blue-950/50",
                },
              ].map((action) => (
                <Link
                  key={action.label}
                  href={action.href}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-surface-50 dark:hover:bg-[#273549]/60 transition-colors group"
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${action.color}`}
                  >
                    <action.icon className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-medium text-surface-700 dark:text-slate-200 group-hover:text-surface-900 dark:group-hover:text-white">
                    {action.label}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-surface-300 dark:text-slate-500 ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Announcements */}
        <div className={`card ${isAdmin ? "lg:col-span-2" : "lg:col-span-3"}`}>
          <div className="px-6 py-4 border-b border-surface-100 dark:border-[#273549] flex items-center justify-between">
            <h3 className="font-semibold text-surface-900 dark:text-white">
              Recent Announcements
            </h3>
            <Link
              href="/dashboard/announcements"
              className="text-xs text-primary-600 dark:text-blue-400 hover:underline font-medium"
            >
              View all &rarr;
            </Link>
          </div>
          <div className="p-4">
            {recentAnnouncements.length > 0 ? (
              <div className="space-y-3">
                {recentAnnouncements.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-start gap-3 p-3 rounded-lg hover:bg-surface-50 dark:hover:bg-[#273549]/60 transition-colors"
                  >
                    <div
                      className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${
                        a.priority === "URGENT"
                          ? "bg-red-500"
                          : a.priority === "HIGH"
                          ? "bg-amber-500"
                          : "bg-primary-400"
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-surface-900 dark:text-white truncate">
                        {a.title}
                      </p>
                      <p className="text-xs text-surface-400 dark:text-slate-500 mt-0.5">
                        {a.publishDate
                          ? new Date(a.publishDate).toLocaleDateString(
                              "en-IN",
                              { timeZone: "Asia/Kolkata" }
                            )
                          : "Draft"}
                      </p>
                    </div>
                    <span
                      className={`badge text-[10px] ${
                        a.priority === "URGENT"
                          ? "badge-danger"
                          : a.priority === "HIGH"
                          ? "badge-warning"
                          : "badge-info"
                      }`}
                    >
                      {a.priority}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-surface-400">
                <Megaphone className="w-8 h-8 mx-auto mb-3 opacity-50" />
                <p className="text-sm font-medium">No announcements published yet.</p>
                <p className="text-xs mt-1">
                  Official notices will appear here once approved by the committee.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Block-wise Breakdown */}
      <div className="card">
        <div className="px-6 py-4 border-b border-surface-100 dark:border-[#273549]">
          <h3 className="font-semibold text-surface-900 dark:text-white">
            Block-Wise Configuration &amp; Flat Count
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Block Name</th>
                <th>Total Floors</th>
                <th>Total Flats</th>
                <th>Maintenance Demand (Monthly Base)</th>
              </tr>
            </thead>
            <tbody>
              {blockStats.map((block) => (
                <tr key={block.name}>
                  <td className="font-semibold text-surface-900 dark:text-white">Block {block.name}</td>
                  <td>{block.totalFloors} floors</td>
                  <td>{block.totalFlats} residential flats</td>
                  <td className="font-medium text-surface-900 dark:text-white">
                    {formatCurrency(block.totalFlats * 300000)} /mo
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
