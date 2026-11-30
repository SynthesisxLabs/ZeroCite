import { fetchStudioGoogleVideos, handleStudioMediaGet } from "@/lib/scrapingdog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleStudioMediaGet(request, {
    bucketPrefix: "videos",
    resultField: "videos",
    errorMessage: "Failed to fetch Google Videos.",
    fetcher: fetchStudioGoogleVideos,
  });
}
