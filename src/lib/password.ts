import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const dummyPasswordHash = `atlasfeed-dummy-salt:${scryptSync(
  "not-a-real-password",
  "atlasfeed-dummy-salt",
  64,
).toString("hex")}`;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;

  const expected = Buffer.from(expectedHex, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function passwordHashForUnknownAccount(): string {
  return dummyPasswordHash;
}
