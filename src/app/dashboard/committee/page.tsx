import { getCommitteeMembers } from "@/actions/committee";
import CommitteeClient from "./committee-client";

export const dynamic = "force-dynamic";

export default async function CommitteePage() {
  const result = await getCommitteeMembers();
  return <CommitteeClient initialData={result} />;
}
