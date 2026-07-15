import { createHash } from "node:crypto";
import { generateGeofeedCsv } from "@/lib/csv";
import { readDatabase } from "@/lib/store";
import type { Database, Geofeed, GeoRecord } from "@/lib/types";

export function recordsForFeed(database: Database, feed: Geofeed): GeoRecord[] {
  const verifiedResources = new Set(
    database.resources
      .filter((resource) => resource.verification === "verified" && resource.ownerId === feed.ownerId)
      .map((resource) => resource.id),
  );

  return database.records.filter(
    (record) =>
      record.ownerId === feed.ownerId &&
      record.active &&
      record.feedIds.includes(feed.id) &&
      verifiedResources.has(record.resourceId),
  );
}

export async function publishedFeedByPublicId(publicId: string): Promise<string | null> {
  const database = await readDatabase();
  const feed = database.feeds.find(
    (candidate) => candidate.publicId === publicId && candidate.enabled && candidate.allowPlatformUrl,
  );
  if (!feed) return null;
  return generateGeofeedCsv(recordsForFeed(database, feed));
}

export async function publishedFeedByDomain(domain: string): Promise<string | null> {
  const normalized = domain.toLowerCase().replace(/\.$/, "");
  const database = await readDatabase();
  const feed = database.feeds.find(
    (candidate) =>
      candidate.enabled &&
      candidate.domainVerified &&
      candidate.domain?.toLowerCase() === normalized,
  );
  if (!feed) return null;
  return generateGeofeedCsv(recordsForFeed(database, feed));
}

export function csvResponse(csv: string): Response {
  const etag = `"${createHash("sha256").update(csv).digest("base64url")}"`;
  return new Response(csv, {
    status: 200,
    headers: {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Content-Disposition": 'inline; filename="geofeed.csv"',
      "Content-Type": "text/csv; charset=utf-8",
      ETag: etag,
      Vary: "Host",
    },
  });
}
