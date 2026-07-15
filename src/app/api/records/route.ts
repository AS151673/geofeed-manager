import { randomUUID } from "node:crypto";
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

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await requireRequestUser(request);
    const body = await requestBody(request);
    const resourceId = cleanText(body.resourceId, "Network resource", 80);
    const prefix = normalizeCidr(cleanText(body.prefix, "Location prefix", 64));
    const countryCode = normalizeCountryCode(body.countryCode);
    const regionCode = optionalText(body.regionCode, "Region code", 6).toUpperCase();
    if (regionCode && !isIsoSubdivision(countryCode, regionCode)) {
      throw new ValidationError(`Select a valid ISO 3166-2 subdivision for ${countryCode}.`);
    }
    const city = optionalText(body.city, "City", 100);
    const postalCode = optionalText(body.postalCode, "Postal code", 32);
    const feedIds = Array.isArray(body.feedIds)
      ? [...new Set(body.feedIds.filter((value): value is string => typeof value === "string"))]
      : [];

    const record = await updateDatabase((database) => {
      if (database.records.filter((candidate) => candidate.ownerId === user.id).length >= 5000) {
        throw new ValidationError("The account location-record limit has been reached.", 409);
      }
      const resource = database.resources.find(
        (candidate) => candidate.id === resourceId && candidate.ownerId === user.id,
      );
      if (!resource) throw new ValidationError("Network resource not found.", 404);
      if (resource.verification !== "verified") {
        throw new ValidationError("The network resource must be verified first.", 409);
      }
      if (!isPrefixWithin(prefix, resource.prefix)) {
        throw new ValidationError(`The location prefix must be within ${resource.prefix}.`);
      }
      if (
        database.records.some(
          (candidate) => candidate.ownerId === user.id && candidate.prefix === prefix,
        )
      ) {
        throw new ValidationError("A location record already exists for this prefix.", 409);
      }
      const ownedFeedIds = new Set(
        database.feeds
          .filter((feed) => feed.ownerId === user.id && feed.enabled)
          .map((feed) => feed.id),
      );
      if (feedIds.some((feedId) => !ownedFeedIds.has(feedId))) {
        throw new ValidationError("One or more selected geofeeds are unavailable.");
      }

      const timestamp = new Date().toISOString();
      const created = {
        id: randomUUID(),
        ownerId: user.id,
        resourceId,
        prefix,
        countryCode,
        regionCode,
        city,
        postalCode,
        feedIds,
        active: true,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      database.records.push(created);
      return created;
    });

    return NextResponse.json(record, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
