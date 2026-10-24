import { getStaffMembers } from "@/actions/staff";
import StaffClient from "./staff-client";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const result = await getStaffMembers();
  return <StaffClient initialData={result} />;
}
