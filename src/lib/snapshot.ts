import { generateGeofeedCsv } from "@/lib/csv";
import { recordsForFeed } from "@/lib/publishing";
import { readDatabase } from "@/lib/store";
import { safeUser, type AppSnapshot, type User } from "@/lib/types";

export async function createSnapshot(user: User, publicBaseUrl: string): Promise<AppSnapshot> {
  const database = await readDatabase();
  const feeds = database.feeds
    .filter((feed) => feed.ownerId === user.id)
    .map((feed) => {
      const records = recordsForFeed(database, feed);
      return {
        ...feed,
        csv: generateGeofeedCsv(records),
        recordCount: records.length,
      };
    })
    .sort((left, right) => Number(left.publicId) - Number(right.publicId));

  const resources = database.resources
    .filter((resource) => resource.ownerId === user.id)
    .sort((left, right) => left.prefix.localeCompare(right.prefix));
  const records = database.records.filter((record) => record.ownerId === user.id);

  const adminUsers =
    user.role === "admin"
      ? database.users.map((candidate) => {
          const userFeeds = database.feeds.filter(
            (feed) => feed.ownerId === candidate.id && feed.enabled,
          );
          const userResources = database.resources.filter(
            (resource) => resource.ownerId === candidate.id,
          );
          return {
            ...safeUser(candidate),
            feedCount: userFeeds.length,
            resourceCount: userResources.length,
            verifiedResourceCount: userResources.filter(
              (resource) => resource.verification === "verified",
            ).length,
          };
        })
      : [];

  const pendingResources =
    user.role === "admin"
      ? database.resources
          .filter((resource) => resource.verification === "pending")
          .map((resource) => {
            const owner = database.users.find((candidate) => candidate.id === resource.ownerId);
            return {
              ...resource,
              ownerName: owner?.name ?? "Unknown user",
              ownerEmail: owner?.email ?? "",
            };
          })
      : [];

  return {
    user: safeUser(user),
    feeds,
    resources,
    records,
    adminUsers,
    pendingResources,
    publicBaseUrl,
  };
}
