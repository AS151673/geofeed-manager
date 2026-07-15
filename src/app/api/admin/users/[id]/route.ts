import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/auth";
import { apiError, requestBody } from "@/lib/http";
import { updateDatabase } from "@/lib/store";
import { ValidationError } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  try {
    const actor = await requireRequestUser(request);
    if (actor.role !== "admin") throw new ValidationError("Administrator access is required.", 403);
    const { id } = await context.params;
    const body = await requestBody(request);
    const feedLimit = Number(body.feedLimit);
    if (!Number.isInteger(feedLimit) || feedLimit < 1 || feedLimit > 25) {
      throw new ValidationError("Geofeed allowance must be between 1 and 25.");
    }

    const updated = await updateDatabase((database) => {
      const user = database.users.find((candidate) => candidate.id === id);
      if (!user) throw new ValidationError("User not found.", 404);
      const activeFeeds = database.feeds.filter(
        (feed) => feed.ownerId === id && feed.enabled,
      ).length;
      if (feedLimit < activeFeeds) {
        throw new ValidationError(
          `Archive ${activeFeeds - feedLimit} geofeed${activeFeeds - feedLimit === 1 ? "" : "s"} before lowering this allowance.`,
          409,
        );
      }
      user.feedLimit = feedLimit;
      return user;
    });

    return NextResponse.json({ id: updated.id, feedLimit: updated.feedLimit });
  } catch (error) {
    return apiError(error);
  }
}
