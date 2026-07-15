import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { readDatabase } from "@/lib/store";
import type { User } from "@/lib/types";

const sessionCookie = "atlasfeed_session";
const sessionDurationSeconds = 60 * 60 * 24 * 14;

interface SessionPayload {
  userId: string;
  expiresAt: number;
}

function secret(): string {
  const configured = process.env.SESSION_SECRET;
  if (
    process.env.NODE_ENV === "production" &&
    (!configured || configured.length < 32 || configured.includes("generate-a-unique-secret"))
  ) {
    throw new Error("SESSION_SECRET must contain at least 32 characters in production.");
  }
  return configured || "atlasfeed-local-development-secret-change-me";
}

function sign(encodedPayload: string): string {
  return createHmac("sha256", secret()).update(encodedPayload).digest("base64url");
}

function createSessionToken(userId: string): string {
  const payload: SessionPayload = {
    userId,
    expiresAt: Date.now() + sessionDurationSeconds * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

function parseSessionToken(token: string): SessionPayload | null {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const expected = Buffer.from(sign(encoded));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.userId || payload.expiresAt < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function attachSession(response: NextResponse, userId: string): void {
  response.cookies.set(sessionCookie, createSessionToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: sessionDurationSeconds,
  });
}

export function clearSession(response: NextResponse): void {
  response.cookies.set(sessionCookie, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getRequestUser(request: NextRequest): Promise<User | null> {
  const token = request.cookies.get(sessionCookie)?.value;
  if (!token) return null;
  const session = parseSessionToken(token);
  if (!session) return null;
  const database = await readDatabase();
  return database.users.find((user) => user.id === session.userId) ?? null;
}

export async function requireRequestUser(request: NextRequest): Promise<User> {
  const user = await getRequestUser(request);
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}
