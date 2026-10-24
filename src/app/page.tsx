import Link from "next/link";
import {
  Building2,
  Shield,
  BarChart3,
  Users,
  Phone,
  Mail,
  MapPin,
  ChevronRight,
  Landmark,
  FileText,
  Bell,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Navigation */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-surface-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-surface-900 leading-tight">
                  Shagun Saral 207
                </h1>
                <p className="text-xs text-surface-500 leading-tight">
                  Gandhinagar, Gujarat
                </p>
              </div>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors shadow-sm"
            >
              Resident Login
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary-900 via-primary-800 to-primary-700">
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-10">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `radial-gradient(circle at 25% 25%, rgba(255,255,255,0.15) 0%, transparent 50%),
                                radial-gradient(circle at 75% 75%, rgba(255,255,255,0.1) 0%, transparent 50%)`,
            }}
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-36">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white/10 backdrop-blur-sm rounded-full mb-6">
              <div className="w-2 h-2 bg-accent-400 rounded-full animate-pulse" />
              <span className="text-sm text-white/90 font-medium">
                Society Management Portal
              </span>
            </div>

            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white mb-6 leading-tight">
              Welcome to
              <br />
              <span className="text-accent-300">Shagun Saral 207</span>
            </h2>

            <p className="text-lg sm:text-xl text-white/80 mb-10 max-w-xl leading-relaxed">
              Your trusted society management portal — bringing complete
              financial transparency, efficient operations, and easy access to
              all society information for every resident.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-white text-primary-700 rounded-xl text-base font-semibold hover:bg-surface-50 transition-all shadow-lg hover:shadow-xl"
              >
                <Shield className="w-5 h-5" />
                Member Login
              </Link>
              <a
                href="#features"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-white/10 text-white border border-white/20 rounded-xl text-base font-medium hover:bg-white/20 transition-all backdrop-blur-sm"
              >
                Learn More
                <ChevronRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-16">
            {[
              { label: "Blocks", value: "4", icon: Building2 },
              { label: "Flats", value: "192", icon: Users },
              { label: "Transparent", value: "100%", icon: BarChart3 },
              { label: "Since 2024", value: "Active", icon: Shield },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-white/10 backdrop-blur-sm rounded-xl p-5 border border-white/10"
              >
                <stat.icon className="w-5 h-5 text-accent-300 mb-2" />
                <p className="text-2xl font-bold text-white">{stat.value}</p>
                <p className="text-sm text-white/60">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 sm:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h3 className="text-3xl sm:text-4xl font-bold text-surface-900 mb-4">
              Everything You Need
            </h3>
            <p className="text-lg text-surface-500 max-w-2xl mx-auto">
              A comprehensive platform designed for complete society
              management and financial transparency.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Landmark,
                title: "Financial Transparency",
                description:
                  "Complete income and expenditure tracking with detailed reports, receipts, and audit trails for every transaction.",
                color: "bg-primary-50 text-primary-600",
              },
              {
                icon: FileText,
                title: "Maintenance Management",
                description:
                  "Automated billing, payment tracking, arrears management, and collection reports for all 192 flats.",
                color: "bg-accent-50 text-accent-600",
              },
              {
                icon: BarChart3,
                title: "Reports & Analytics",
                description:
                  "Monthly, quarterly, and annual reports with charts and exportable data for complete accountability.",
                color: "bg-blue-50 text-blue-600",
              },
              {
                icon: Users,
                title: "Resident Portal",
                description:
                  "Each resident can view their bills, payment history, society announcements, and submit requests online.",
                color: "bg-purple-50 text-purple-600",
              },
              {
                icon: Bell,
                title: "Announcements & Events",
                description:
                  "Society notices, festival management, event coordination, and important updates — all in one place.",
                color: "bg-amber-50 text-amber-600",
              },
              {
                icon: Shield,
                title: "Secure & Accountable",
                description:
                  "Role-based access, complete audit logs, and data protection for all residents&apos; information.",
                color: "bg-rose-50 text-rose-600",
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="card p-6 hover:border-primary-200 transition-all group"
              >
                <div
                  className={`w-12 h-12 ${feature.color} rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform`}
                >
                  <feature.icon className="w-6 h-6" />
                </div>
                <h4 className="text-lg font-semibold text-surface-900 mb-2">
                  {feature.title}
                </h4>
                <p className="text-surface-500 text-sm leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Society Info */}
      <section className="py-20 bg-surface-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-start">
            <div>
              <h3 className="text-3xl font-bold text-surface-900 mb-6">
                About Our Society
              </h3>
              <p className="text-surface-600 mb-6 leading-relaxed">
                Shagun Saral 207 is a well-maintained residential society
                located in Gandhinagar, Gujarat. With 192 flats across 4
                blocks (A, B, C, D), our society is committed to providing a
                clean, safe, and harmonious living environment for all
                residents.
              </p>
              <p className="text-surface-600 mb-8 leading-relaxed">
                Our committee works diligently to maintain complete financial
                transparency. Every rupee collected and spent is documented,
                verified, and made available for residents to review through
                this portal.
              </p>

              <div className="grid sm:grid-cols-2 gap-4">
                {[
                  { block: "Block A", floors: 13, flats: 50 },
                  { block: "Block B", floors: 13, flats: 50 },
                  { block: "Block C", floors: 12, flats: 46 },
                  { block: "Block D", floors: 12, flats: 46 },
                ].map((item) => (
                  <div
                    key={item.block}
                    className="bg-white rounded-lg p-4 border border-surface-200"
                  >
                    <p className="font-semibold text-surface-900">
                      {item.block}
                    </p>
                    <p className="text-sm text-surface-500">
                      {item.floors} floors &middot; {item.flats} flats
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl p-8 border border-surface-200 shadow-sm">
              <h4 className="text-xl font-semibold text-surface-900 mb-6">
                Contact Information
              </h4>

              <div className="space-y-5">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-primary-50 rounded-lg flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-5 h-5 text-primary-600" />
                  </div>
                  <div>
                    <p className="font-medium text-surface-900">Address</p>
                    <p className="text-sm text-surface-500 mt-1">
                      Shagun Saral 207, Gandhinagar,
                      <br />
                      Gujarat, India
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-accent-50 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Mail className="w-5 h-5 text-accent-600" />
                  </div>
                  <div>
                    <p className="font-medium text-surface-900">Email</p>
                    <p className="text-sm text-surface-500 mt-1">
                      committee@shagunsaral207.com
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Phone className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-medium text-surface-900">
                      Committee Office
                    </p>
                    <p className="text-sm text-surface-500 mt-1">
                      Available during office hours
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-surface-100">
                <Link
                  href="/login"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors"
                >
                  <Shield className="w-4 h-4" />
                  Resident Login
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-surface-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
                <Building2 className="w-4 h-4 text-white" />
              </div>
              <span className="font-semibold">Shagun Saral 207</span>
            </div>
            <p className="text-sm text-surface-400">
              &copy; {new Date().getFullYear()} Shagun Saral 207, Gandhinagar.
              All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
