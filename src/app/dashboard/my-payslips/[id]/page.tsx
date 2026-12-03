import NewPayslipDetailPage from "@/new-ui/payslips/[id]/page";

// Old UI preserved in src/app/dashboard/my-payslips/[id]/page.tsx original
export default function MyPayslipDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ requestId?: string; download?: string }>;
}) {
  return <NewPayslipDetailPage params={params} />;
}
