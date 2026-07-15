import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/auth";
import { apiError, requestBody } from "@/lib/http";
import { updateDatabase } from "@/lib/store";
import { cleanText, optionalText, ValidationError } from "@/lib/validation";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await requireRequestUser(request);
    const body = await requestBody(request);
    const name = cleanText(body.name, "Geofeed name", 80);
    const description = optionalText(body.description, "Description", 180);

    const feed = await updateDatabase((database) => {
      const currentUser = database.users.find((candidate) => candidate.id === user.id);
      if (!currentUser) throw new Error("UNAUTHORIZED");
      const activeCount = database.feeds.filter(
        (candidate) => candidate.ownerId === user.id && candidate.enabled,
      ).length;
      if (activeCount >= currentUser.feedLimit) {
        throw new ValidationError("Your geofeed allowance has been reached.", 409);
      }
      const retainedCount = database.feeds.filter((candidate) => candidate.ownerId === user.id).length;
      if (retainedCount >= Math.max(10, currentUser.feedLimit * 3)) {
        throw new ValidationError("Delete an archived geofeed before creating another one.", 409);
      }

      const timestamp = new Date().toISOString();
      const created = {
        id: randomUUID(),
        publicId: String(database.nextPublicFeedId),
        ownerId: user.id,
        name,
        description,
        enabled: true,
        allowPlatformUrl: true,
        domain: null,
        domainVerified: false,
        domainVerificationToken: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      database.feeds.push(created);
      database.nextPublicFeedId += 1;
      return created;
    });

    return NextResponse.json(feed, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
