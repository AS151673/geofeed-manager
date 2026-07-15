export type Role = "admin" | "user";
export type VerificationStatus = "pending" | "verified" | "rejected";

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  feedLimit: number;
  createdAt: string;
}

export interface Geofeed {
  id: string;
  publicId: string;
  ownerId: string;
  name: string;
  description: string;
  enabled: boolean;
  allowPlatformUrl: boolean;
  domain: string | null;
  domainVerified: boolean;
  domainVerificationToken: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NetworkResource {
  id: string;
  ownerId: string;
  prefix: string;
  label: string;
  rir: "ARIN" | "RIPE NCC" | "APNIC" | "LACNIC" | "AFRINIC";
  verification: VerificationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface GeoRecord {
  id: string;
  ownerId: string;
  resourceId: string;
  prefix: string;
  countryCode: string;
  regionCode: string;
  city: string;
  postalCode: string;
  feedIds: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Database {
  nextPublicFeedId: number;
  users: User[];
  feeds: Geofeed[];
  resources: NetworkResource[];
  records: GeoRecord[];
}

export type SafeUser = Omit<User, "passwordHash">;

export interface FeedView extends Geofeed {
  csv: string;
  recordCount: number;
}

export interface AdminUserView extends SafeUser {
  feedCount: number;
  resourceCount: number;
  verifiedResourceCount: number;
}

export interface AdminResourceView extends NetworkResource {
  ownerName: string;
  ownerEmail: string;
}

export interface AppSnapshot {
  user: SafeUser;
  feeds: FeedView[];
  resources: NetworkResource[];
  records: GeoRecord[];
  adminUsers: AdminUserView[];
  pendingResources: AdminResourceView[];
  publicBaseUrl: string;
}

export function safeUser(user: User): SafeUser {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}
