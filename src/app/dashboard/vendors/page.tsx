import { getVendorAgencies } from "@/actions/vendors";
import VendorsClient from "./vendors-client";

export const dynamic = "force-dynamic";

export default async function VendorsPage() {
  const result = await getVendorAgencies();
  return <VendorsClient initialData={result} />;
}
