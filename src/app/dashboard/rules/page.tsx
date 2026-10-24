import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  BookOpen,
  Car,
  Clock,
  Trash2,
  Volume2,
  ShieldAlert,
  Dog,
  FileCheck,
  PhoneCall,
  Flame,
  CheckCircle2,
} from "lucide-react";

export default async function RulesPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const rules = [
    {
      category: "Maintenance & Financial Regulations",
      icon: Clock,
      items: [
        "Monthly maintenance is due on or before the 15th of every calendar month.",
        "A late fee penalty of ₹100/month is applicable for payments received past the due date.",
        "Continuous default of 3 months will result in suspension of non-essential amenities.",
        "Official printed/digital receipts must be collected and preserved for all cash or cheque payments.",
      ],
    },
    {
      category: "Parking & Vehicle Management",
      icon: Car,
      items: [
        "Each flat is allotted designated parking slots. Parking in driveways or common passageways is strictly prohibited.",
        "Society vehicle security stickers must be affixed on the windshield of four-wheelers and rear mudguard of two-wheelers.",
        "Visitor vehicles must be registered at the security gate and parked only in designated 'Visitor Parking' bays for a maximum duration of 6 hours.",
        "Speed limit inside the campus is strictly 10 km/h. Honking inside the society is forbidden.",
      ],
    },
    {
      category: "Flat Renovation & Interior Work",
      icon: Volume2,
      items: [
        "Prior written NOC from the Managing Committee is required before starting any civil or structural modification.",
        "Drilling, hammering, and noisy construction work is strictly permitted only Monday to Saturday between 10:00 AM – 1:00 PM and 3:00 PM – 6:30 PM.",
        "No construction or drilling work is allowed on Sundays and public holidays under any circumstance.",
        "Debris must not be dumped in common shafts or compound corridors; debris disposal is the sole responsibility of the flat owner.",
      ],
    },
    {
      category: "Waste Segregation & Cleanliness",
      icon: Trash2,
      items: [
        "Segregation of wet (organic) and dry (recyclable) waste is mandatory per Gandhinagar Municipal Corporation (GMC) norms.",
        "Waste disposal door-to-door collection takes place daily between 8:00 AM and 9:30 AM.",
        "Drying of clothes on outer balconies overlooking primary road façades is prohibited.",
        "Spitting, littering, or smoking in lifts, staircases, and podium areas carries a fine of ₹500.",
      ],
    },
    {
      category: "Tenant Verification & NOC Procedure",
      icon: FileCheck,
      items: [
        "Owners must submit Police Verification Certificate and Tenant Profile Form to the society office prior to move-in.",
        "A nominal move-in / move-out shifting charge of ₹1,000 is applicable towards elevator protection padding and common cleaning.",
        "Tenants are entitled to full usage of common amenities subject to society rules adherence.",
      ],
    },
    {
      category: "Pet Guidelines & Campus Courtesy",
      icon: Dog,
      items: [
        "Pet dogs must always be kept on a leash in common areas, elevators, and gardens.",
        "Pet owners are solely responsible for cleaning any mess or droppings created by their pets inside society premises.",
        "Late evening or early morning excessive dog barking must be moderated to preserve peace for senior residents and children.",
      ],
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-surface-900">Rules &amp; Regulations</h1>
        <p className="text-sm text-surface-500 mt-1">
          Official bylaws registered under Gujarat Co-operative Societies Act for peaceful harmonious community living.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {rules.map((section, idx) => (
          <div key={idx} className="card p-6 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-surface-100">
              <div className="w-10 h-10 rounded-xl bg-primary-50 flex items-center justify-center text-primary-600">
                <section.icon className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-surface-900 text-base">{section.category}</h3>
            </div>

            <ul className="space-y-2.5">
              {section.items.map((item, i) => (
                <li key={i} className="flex items-start gap-2.5 text-xs text-surface-700 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-accent-600 flex-shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Emergency Contacts Banner */}
      <div className="card p-6 bg-surface-900 text-white">
        <h3 className="text-lg font-bold mb-3 flex items-center gap-2">
          <PhoneCall className="w-5 h-5 text-accent-400" />
          Emergency &amp; Security Desk Contacts
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs text-surface-300">
          <div>
            <p className="font-semibold text-white">Main Security Gate</p>
            <p className="text-accent-400 font-mono text-sm mt-0.5">+91 79 2321 0207</p>
          </div>
          <div>
            <p className="font-semibold text-white">Society Office / Manager</p>
            <p className="text-accent-400 font-mono text-sm mt-0.5">+91 98250 12345</p>
          </div>
          <div>
            <p className="font-semibold text-white">Lift Breakdown 24x7 AMC</p>
            <p className="text-accent-400 font-mono text-sm mt-0.5">1800 233 4567</p>
          </div>
          <div>
            <p className="font-semibold text-white">Fire &amp; Emergency (Gandhinagar)</p>
            <p className="text-red-400 font-mono text-sm mt-0.5">101 / 112</p>
          </div>
        </div>
      </div>
    </div>
  );
}
