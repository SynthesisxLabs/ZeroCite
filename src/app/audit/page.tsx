import { CiteDiffWorkbench } from "@/components/audit/cite-diff-workbench";
import { loadWorkbenchPageData } from "@/lib/workbench-page";

export const dynamic = "force-dynamic";

interface AuditPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AuditPage({ searchParams }: AuditPageProps) {
  const params = await searchParams;
  const props = await loadWorkbenchPageData({
    routePath: "/audit",
    isDemoMode: params.demo === "1",
    requireAuth: false,
  });

  return <CiteDiffWorkbench {...props} />;
}
