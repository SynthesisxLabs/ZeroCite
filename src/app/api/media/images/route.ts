import { fetchStudioGoogleImages } from "@/lib/scrapingdog";
import { handleStudioMediaGet } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleStudioMediaGet(request, {
    bucketPrefix: "images",
    resultField: "images",
    errorMessage: "Failed to fetch Google Images.",
    fetcher: fetchStudioGoogleImages,
  });
}
