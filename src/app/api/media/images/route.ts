import { fetchStudioGoogleImages, handleStudioMediaGet } from "@/lib/scrapingdog";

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
