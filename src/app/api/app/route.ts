import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth";
import { createSnapshot } from "@/lib/snapshot";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const user = await getRequestUser(request);
  if (!user) return NextResponse.json({ message: "Sign in to continue." }, { status: 401 });

  const configuredOrigin = process.env.NEXT_PUBLIC_APP_ORIGIN?.replace(/\/$/, "");
  const snapshot = await createSnapshot(user, configuredOrigin || request.nextUrl.origin);
  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "no-store" },
  });
}
