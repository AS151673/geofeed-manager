import { NextRequest, NextResponse } from "next/server";
import { attachSession } from "@/lib/auth";
import { apiError, requestBody } from "@/lib/http";
import { passwordHashForUnknownAccount, verifyPassword } from "@/lib/password";
import { readDatabase } from "@/lib/store";
import { normalizeEmail, ValidationError } from "@/lib/validation";

const attempts = new Map<string, { count: number; resetAt: number }>();
const attemptWindowMs = 15 * 60 * 1000;

function checkRateLimit(key: string): void {
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || current.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + attemptWindowMs });
    return;
  }
  if (current.count >= 10) {
    throw new ValidationError("Too many sign-in attempts. Try again later.", 429);
  }
  current.count += 1;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await requestBody(request);
    const email = normalizeEmail(body.email);
    const client = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rateLimitKey = `${client}:${email}`;
    checkRateLimit(rateLimitKey);
    const password = typeof body.password === "string" ? body.password : "";
    const database = await readDatabase();
    const user = database.users.find((candidate) => candidate.email === email);
    const passwordMatches = verifyPassword(
      password,
      user?.passwordHash ?? passwordHashForUnknownAccount(),
    );
    if (!user || !passwordMatches) {
      throw new ValidationError("Email or password is incorrect.", 401);
    }
    attempts.delete(rateLimitKey);

    const response = NextResponse.json({ ok: true });
    attachSession(response, user.id);
    return response;
  } catch (error) {
    return apiError(error);
  }
}
