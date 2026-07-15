import { csvResponse, publishedFeedByPublicId } from "@/lib/publishing";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ feedId: string }>;
}

export async function GET(_request: Request, context: RouteContext): Promise<Response> {
  const { feedId } = await context.params;
  const csv = await publishedFeedByPublicId(feedId);
  if (csv === null) return new Response("Not found", { status: 404 });
  return csvResponse(csv);
}
