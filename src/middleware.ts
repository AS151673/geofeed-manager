import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest): NextResponse {
  const host = (request.headers.get("host") || "")
    .toLowerCase()
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");
  const destination = request.nextUrl.clone();
  destination.pathname = "/api/public/domain";
  destination.search = "";
  destination.searchParams.set("rewritten", host ? "1" : "0");
  return NextResponse.rewrite(destination);
}

export const config = {
  matcher: ["/geofeed.csv"],
};
