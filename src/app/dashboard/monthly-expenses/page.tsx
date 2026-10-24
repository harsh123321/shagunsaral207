import { getMonthlyExpensesData } from "@/actions/monthly-expenses";
import MonthlyExpensesClient from "./monthly-expenses-client";

export const dynamic = "force-dynamic";

export default async function MonthlyExpensesPage(props: {
  searchParams?: Promise<{ month?: string }>;
}) {
  const searchParams = await props.searchParams;
  const initialMonth = searchParams?.month;
  const initialData = await getMonthlyExpensesData(initialMonth);

  return <MonthlyExpensesClient initialData={initialData} initialMonth={initialMonth} />;
}
