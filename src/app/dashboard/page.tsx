import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { formatCurrency } from "@/lib/utils";
import {
  CreditCard,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Building2,
  Home,
  Users,
  Calendar,
  Megaphone,
  ArrowUpRight,
  ArrowDownRight,
  IndianRupee,
  CheckCircle2,
  Clock,
  XCircle,
} from "lucide-react";
import Link from "next/link";

export default async function DashboardPage() {
  const session = await auth();
  if (!session) redirect("/login");

  // Fetch real data from database
  const [
    flatCount,
    blockStats,
    occupancyStats,
    announcementCount,
    recentAnnouncements,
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
  ]);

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

  // Calculate potential monthly collection (illustrative, not actual)
  const ownerRate = rates.find((r) => r.occupancyType === "OWNER_OCCUPIED");
  const rentalRate = rates.find((r) => r.occupancyType === "RENTED");

  const potentialMonthlyPaise =
    (ownerOccupied * (ownerRate?.rateInPaise || 0)) +
    (rented * (rentalRate?.rateInPaise || 0)) +
    (vacant * (ownerRate?.rateInPaise || 0)); // Vacant defaults to owner rate per policy

  const isAdmin = session.user.role === "SUPER_ADMIN" || session.user.role === "COMMITTEE_MEMBER";

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">Dashboard</h1>
          <p className="text-sm text-surface-500 mt-1">
            Welcome back, {session.user.name}. Here&apos;s your society overview.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-surface-500">
          <Calendar className="w-4 h-4" />
          {new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "Asia/Kolkata",
          })}
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 bg-primary-50 rounded-xl flex items-center justify-center">
              <Building2 className="w-5 h-5 text-primary-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-surface-900">{flatCount}</p>
          <p className="text-sm text-surface-500 mt-1">Total Flats</p>
          <div className="flex gap-3 mt-3 text-xs">
            <span className="text-accent-600">{ownerOccupied} owner</span>
            <span className="text-blue-600">{rented} rented</span>
            <span className="text-surface-400">{vacant} vacant</span>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 bg-accent-50 rounded-xl flex items-center justify-center">
              <IndianRupee className="w-5 h-5 text-accent-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-surface-900">
            {formatCurrency(potentialMonthlyPaise)}
          </p>
          <p className="text-sm text-surface-500 mt-1">
            Potential Monthly Demand
          </p>
          <p className="text-xs text-surface-400 mt-3">
            Based on current rates &amp; occupancy
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
              <Home className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-surface-900">4</p>
          <p className="text-sm text-surface-500 mt-1">Blocks</p>
          <div className="flex gap-2 mt-3 text-xs text-surface-500">
            {blockStats.map((b) => (
              <span key={b.name}>{b.name}:{b.totalFlats}</span>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center">
              <Megaphone className="w-5 h-5 text-amber-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-surface-900">
            {announcementCount}
          </p>
          <p className="text-sm text-surface-500 mt-1">
            Active Announcements
          </p>
          <p className="text-xs text-surface-400 mt-3">Published notices</p>
        </div>
      </div>

      {/* Maintenance Rates & Occupancy */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Current Rates */}
        <div className="card">
          <div className="px-6 py-4 border-b border-surface-100">
            <h3 className="font-semibold text-surface-900">
              Current Maintenance Rates
            </h3>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {rates.length > 0 ? (
                rates.map((rate) => (
                  <div
                    key={rate.id}
                    className="flex items-center justify-between p-4 bg-surface-50 rounded-lg"
                  >
                    <div>
                      <p className="font-medium text-surface-900">
                        {rate.occupancyType === "OWNER_OCCUPIED"
                          ? "Owner-Occupied"
                          : rate.occupancyType === "RENTED"
                          ? "Rented"
                          : "Vacant"}
                      </p>
                      <p className="text-xs text-surface-400 mt-1">
                        Effective from{" "}
                        {new Date(rate.effectiveFrom).toLocaleDateString(
                          "en-IN",
                          { timeZone: "Asia/Kolkata" }
                        )}
                      </p>
                    </div>
                    <p className="text-xl font-bold text-primary-700">
                      {formatCurrency(rate.rateInPaise)}
                      <span className="text-xs font-normal text-surface-400">
                        /mo
                      </span>
                    </p>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-surface-400">
                  <CreditCard className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No rates configured yet</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Occupancy Breakdown */}
        <div className="card">
          <div className="px-6 py-4 border-b border-surface-100">
            <h3 className="font-semibold text-surface-900">
              Occupancy Overview
            </h3>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {/* Visual bar */}
              <div className="h-4 rounded-full overflow-hidden flex bg-surface-100">
                {ownerOccupied > 0 && (
                  <div
                    className="bg-accent-500 transition-all duration-500"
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
                    className="bg-surface-300 transition-all duration-500"
                    style={{
                      width: `${(vacant / flatCount) * 100}%`,
                    }}
                  />
                )}
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="p-3 bg-accent-50 rounded-lg border border-accent-100">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-3 h-3 bg-accent-500 rounded-full" />
                    <span className="text-xs font-medium text-accent-700">
                      Owner
                    </span>
                  </div>
                  <p className="text-xl font-bold text-surface-900">
                    {ownerOccupied}
                  </p>
                  <p className="text-xs text-surface-400">
                    {((ownerOccupied / flatCount) * 100).toFixed(0)}%
                  </p>
                </div>

                <div className="p-3 bg-blue-50 rounded-lg border border-blue-100">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-3 h-3 bg-blue-500 rounded-full" />
                    <span className="text-xs font-medium text-blue-700">
                      Rented
                    </span>
                  </div>
                  <p className="text-xl font-bold text-surface-900">
                    {rented}
                  </p>
                  <p className="text-xs text-surface-400">
                    {((rented / flatCount) * 100).toFixed(0)}%
                  </p>
                </div>

                <div className="p-3 bg-surface-50 rounded-lg border border-surface-200">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-3 h-3 bg-surface-300 rounded-full" />
                    <span className="text-xs font-medium text-surface-600">
                      Vacant
                    </span>
                  </div>
                  <p className="text-xl font-bold text-surface-900">
                    {vacant}
                  </p>
                  <p className="text-xs text-surface-400">
                    {((vacant / flatCount) * 100).toFixed(0)}%
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions & Announcements */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Quick Actions */}
        {isAdmin && (
          <div className="card">
            <div className="px-6 py-4 border-b border-surface-100">
              <h3 className="font-semibold text-surface-900">Quick Actions</h3>
            </div>
            <div className="p-4 space-y-1">
              {[
                {
                  label: "Generate Monthly Bills",
                  href: "/dashboard/maintenance",
                  icon: CreditCard,
                  color: "text-primary-600 bg-primary-50",
                },
                {
                  label: "Record Payment",
                  href: "/dashboard/maintenance",
                  icon: CheckCircle2,
                  color: "text-accent-600 bg-accent-50",
                },
                {
                  label: "Add Expense",
                  href: "/dashboard/finance",
                  icon: TrendingDown,
                  color: "text-red-600 bg-red-50",
                },
                {
                  label: "Post Announcement",
                  href: "/dashboard/announcements",
                  icon: Megaphone,
                  color: "text-amber-600 bg-amber-50",
                },
                {
                  label: "Manage Flats",
                  href: "/dashboard/blocks",
                  icon: Home,
                  color: "text-blue-600 bg-blue-50",
                },
              ].map((action) => (
                <Link
                  key={action.label}
                  href={action.href}
                  className="flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-surface-50 transition-colors group"
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center ${action.color}`}
                  >
                    <action.icon className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-medium text-surface-700 group-hover:text-surface-900">
                    {action.label}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-surface-300 ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Recent Announcements */}
        <div className={`card ${isAdmin ? "lg:col-span-2" : "lg:col-span-3"}`}>
          <div className="px-6 py-4 border-b border-surface-100 flex items-center justify-between">
            <h3 className="font-semibold text-surface-900">
              Recent Announcements
            </h3>
            <Link
              href="/dashboard/announcements"
              className="text-sm text-primary-600 hover:text-primary-700 font-medium"
            >
              View all
            </Link>
          </div>
          <div className="p-4">
            {recentAnnouncements.length > 0 ? (
              <div className="space-y-3">
                {recentAnnouncements.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-start gap-3 p-3 rounded-lg hover:bg-surface-50 transition-colors"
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
                      <p className="text-sm font-medium text-surface-900 truncate">
                        {a.title}
                      </p>
                      <p className="text-xs text-surface-400 mt-1">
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
                <p className="text-sm font-medium">No announcements yet</p>
                <p className="text-xs mt-1">
                  Announcements will appear here once published
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Block-wise Summary */}
      <div className="card">
        <div className="px-6 py-4 border-b border-surface-100">
          <h3 className="font-semibold text-surface-900">
            Block-wise Summary
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Block</th>
                <th>Total Flats</th>
                <th>Floors</th>
                <th>Owner-Occupied</th>
                <th>Rented</th>
                <th>Vacant</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {blockStats.map((block) => (
                <tr key={block.name}>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-primary-50 rounded-lg flex items-center justify-center">
                        <span className="text-sm font-bold text-primary-600">
                          {block.name}
                        </span>
                      </div>
                      <span className="font-medium">Block {block.name}</span>
                    </div>
                  </td>
                  <td className="font-semibold">{block.totalFlats}</td>
                  <td>{block.totalFloors}</td>
                  <td>—</td>
                  <td>—</td>
                  <td>—</td>
                  <td>
                    <Link
                      href={`/dashboard/blocks?block=${block.name}`}
                      className="text-sm text-primary-600 hover:text-primary-700 font-medium"
                    >
                      View Flats
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer Note */}
      <div className="text-center py-4">
        <p className="text-xs text-surface-400">
          Financial figures are calculated from actual persisted records.
          Potential amounts are illustrative based on current rates and
          occupancy.
        </p>
      </div>
    </div>
  );
}
