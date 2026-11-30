import { TesseraDashboard } from "@/components/dashboard/tessera-dashboard";
import { loadWorkbenchPageData } from "@/lib/workbench-page";

export const dynamic = "force-dynamic";

interface DashboardPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const params = await searchParams;
  const props = await loadWorkbenchPageData({
    routePath: "/dashboard",
    isDemoMode: params.demo === "1",
    requireAuth: true,
  });

  return <TesseraDashboard {...props} />;
}
