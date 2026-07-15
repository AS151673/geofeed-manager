import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/auth";
import { apiError, requestBody } from "@/lib/http";
import { updateDatabase } from "@/lib/store";
import {
  cleanText,
  normalizeDomain,
  optionalText,
  ValidationError,
} from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  try {
    const user = await requireRequestUser(request);
    const { id } = await context.params;
    const body = await requestBody(request);

    const feed = await updateDatabase((database) => {
      const candidate = database.feeds.find(
        (item) => item.id === id && item.ownerId === user.id,
      );
      if (!candidate) throw new ValidationError("Geofeed not found.", 404);

      if (body.name !== undefined) candidate.name = cleanText(body.name, "Geofeed name", 80);
      if (body.description !== undefined) {
        candidate.description = optionalText(body.description, "Description", 180);
      }

      if (body.domain !== undefined) {
        const domain = normalizeDomain(body.domain);
        if (
          domain &&
          database.feeds.some((other) => other.id !== candidate.id && other.domain === domain)
        ) {
          throw new ValidationError("This domain is already bound to another geofeed.", 409);
        }
        if (domain !== candidate.domain) {
          candidate.domain = domain;
          candidate.domainVerified = false;
          candidate.domainVerificationToken = domain ? randomBytes(16).toString("hex") : null;
          candidate.allowPlatformUrl = true;
        }
      }

      if (body.enabled !== undefined) {
        if (typeof body.enabled !== "boolean") {
          throw new ValidationError("Enabled must be true or false.");
        }
        if (body.enabled && !candidate.enabled) {
          const currentUser = database.users.find((item) => item.id === user.id);
          const activeCount = database.feeds.filter(
            (item) => item.ownerId === user.id && item.enabled,
          ).length;
          if (!currentUser || activeCount >= currentUser.feedLimit) {
            throw new ValidationError("Your geofeed allowance has been reached.", 409);
          }
        }
        candidate.enabled = body.enabled;
      }

      if (body.allowPlatformUrl !== undefined) {
        if (typeof body.allowPlatformUrl !== "boolean") {
          throw new ValidationError("Platform access must be true or false.");
        }
        if (!body.allowPlatformUrl && (!candidate.domain || !candidate.domainVerified)) {
          throw new ValidationError(
            "Verify a custom domain before disabling the system URL.",
            409,
          );
        }
        candidate.allowPlatformUrl = body.allowPlatformUrl;
      }

      candidate.updatedAt = new Date().toISOString();
      return candidate;
    });

    return NextResponse.json(feed);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  try {
    const user = await requireRequestUser(request);
    const { id } = await context.params;
    await updateDatabase((database) => {
      const feed = database.feeds.find((item) => item.id === id && item.ownerId === user.id);
      if (!feed) throw new ValidationError("Geofeed not found.", 404);
      feed.enabled = false;
      feed.updatedAt = new Date().toISOString();
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
