import { resolveTxt } from "node:dns/promises";
import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/auth";
import { apiError } from "@/lib/http";
import { readDatabase, updateDatabase } from "@/lib/store";
import { ValidationError } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  try {
    const user = await requireRequestUser(request);
    const { id } = await context.params;
    const database = await readDatabase();
    const feed = database.feeds.find((item) => item.id === id && item.ownerId === user.id);
    if (!feed) throw new ValidationError("Geofeed not found.", 404);
    if (!feed.domain || !feed.domainVerificationToken) {
      throw new ValidationError("Add a custom domain first.");
    }

    const expected = `atlasfeed-verification=${feed.domainVerificationToken}`;
    let records: string[][];
    try {
      records = await resolveTxt(`_geofeed.${feed.domain}`);
    } catch {
      throw new ValidationError("The verification TXT record was not found.", 409);
    }
    if (!records.some((parts) => parts.join("") === expected)) {
      throw new ValidationError("The TXT record does not contain the expected value.", 409);
    }

    await updateDatabase((current) => {
      const currentFeed = current.feeds.find(
        (item) => item.id === id && item.ownerId === user.id,
      );
      if (
        !currentFeed ||
        currentFeed.domain !== feed.domain ||
        currentFeed.domainVerificationToken !== feed.domainVerificationToken
      ) {
        throw new ValidationError("The domain binding changed. Try verification again.", 409);
      }
      currentFeed.domainVerified = true;
      currentFeed.updatedAt = new Date().toISOString();
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
