import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/auth";
import { isPrefixWithin, normalizeCidr } from "@/lib/cidr";
import { apiError, requestBody } from "@/lib/http";
import { updateDatabase } from "@/lib/store";
import { isIsoSubdivision } from "@/lib/location-options";
import {
  cleanText,
  normalizeCountryCode,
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

    const record = await updateDatabase((database) => {
      const candidate = database.records.find(
        (item) => item.id === id && item.ownerId === user.id,
      );
      if (!candidate) throw new ValidationError("Location record not found.", 404);
      const resource = database.resources.find(
        (item) => item.id === candidate.resourceId && item.ownerId === user.id,
      );
      if (!resource || resource.verification !== "verified") {
        throw new ValidationError("The parent resource is not verified.", 409);
      }

      if (body.prefix !== undefined) {
        const prefix = normalizeCidr(cleanText(body.prefix, "Location prefix", 64));
        if (!isPrefixWithin(prefix, resource.prefix)) {
          throw new ValidationError(`The location prefix must be within ${resource.prefix}.`);
        }
        if (
          database.records.some(
            (item) => item.id !== candidate.id && item.ownerId === user.id && item.prefix === prefix,
          )
        ) {
          throw new ValidationError("A location record already exists for this prefix.", 409);
        }
        candidate.prefix = prefix;
      }
      if (body.countryCode !== undefined) {
        const country = normalizeCountryCode(body.countryCode);
        if (country !== candidate.countryCode && body.regionCode === undefined) {
          candidate.regionCode = "";
        }
        candidate.countryCode = country;
      }
      if (body.regionCode !== undefined) {
        const region = optionalText(body.regionCode, "Region code", 6).toUpperCase();
        if (region && !isIsoSubdivision(candidate.countryCode, region)) {
          throw new ValidationError(
            `Select a valid ISO 3166-2 subdivision for ${candidate.countryCode}.`,
          );
        }
        candidate.regionCode = region;
      }
      if (body.city !== undefined) candidate.city = optionalText(body.city, "City", 100);
      if (body.postalCode !== undefined) {
        candidate.postalCode = optionalText(body.postalCode, "Postal code", 32);
      }
      if (body.active !== undefined) {
        if (typeof body.active !== "boolean") {
          throw new ValidationError("Active must be true or false.");
        }
        candidate.active = body.active;
      }
      if (body.feedIds !== undefined) {
        if (!Array.isArray(body.feedIds)) throw new ValidationError("Select valid geofeeds.");
        const feedIds = [
          ...new Set(body.feedIds.filter((value): value is string => typeof value === "string")),
        ];
        const ownedFeedIds = new Set(
          database.feeds
            .filter((feed) => feed.ownerId === user.id && feed.enabled)
            .map((feed) => feed.id),
        );
        if (feedIds.some((feedId) => !ownedFeedIds.has(feedId))) {
          throw new ValidationError("One or more selected geofeeds are unavailable.");
        }
        candidate.feedIds = feedIds;
      }
      candidate.updatedAt = new Date().toISOString();
      return candidate;
    });

    return NextResponse.json(record);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  try {
    const user = await requireRequestUser(request);
    const { id } = await context.params;
    await updateDatabase((database) => {
      const index = database.records.findIndex(
        (record) => record.id === id && record.ownerId === user.id,
      );
      if (index < 0) throw new ValidationError("Location record not found.", 404);
      database.records.splice(index, 1);
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
