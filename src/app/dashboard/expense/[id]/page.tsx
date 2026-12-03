import NewExpenseDetailPage from "@/new-ui/expense/[id]/page";

// Old UI preserved
export default function ExpenseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <NewExpenseDetailPage params={params} />;
}
