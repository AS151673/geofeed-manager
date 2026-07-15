import { csvResponse, publishedFeedByDomain } from "@/lib/publishing";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const host = (request.headers.get("host") || "")
    .toLowerCase()
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");
  if (!host) return new Response("Not found", { status: 404 });
  const csv = await publishedFeedByDomain(host);
  if (csv === null) return new Response("Not found", { status: 404 });
  return csvResponse(csv);
}
