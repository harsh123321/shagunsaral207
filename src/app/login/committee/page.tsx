import { redirect } from "next/navigation";

export default function CommitteeLoginRedirect() {
  redirect("/login/admin");
}
