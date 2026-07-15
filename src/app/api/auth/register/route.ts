import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { attachSession } from "@/lib/auth";
import { apiError, requestBody } from "@/lib/http";
import { hashPassword } from "@/lib/password";
import { updateDatabase } from "@/lib/store";
import { cleanText, normalizeEmail, ValidationError } from "@/lib/validation";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await requestBody(request);
    const name = cleanText(body.name, "Name", 80);
    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    if (password.length < 8 || password.length > 128) {
      throw new ValidationError("Password must be between 8 and 128 characters.");
    }

    const userId = randomUUID();
    await updateDatabase((database) => {
      if (database.users.some((user) => user.email === email)) {
        throw new ValidationError("An account already exists for this email.", 409);
      }

      const timestamp = new Date().toISOString();
      database.users.push({
        id: userId,
        name,
        email,
        passwordHash: hashPassword(password),
        role: "user",
        feedLimit: 1,
        createdAt: timestamp,
      });
      database.feeds.push({
        id: randomUUID(),
        publicId: String(database.nextPublicFeedId),
        ownerId: userId,
        name: "Primary geofeed",
        description: "Default geofeed",
        enabled: true,
        allowPlatformUrl: true,
        domain: null,
        domainVerified: false,
        domainVerificationToken: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
      database.nextPublicFeedId += 1;
    });

    const response = NextResponse.json({ ok: true }, { status: 201 });
    attachSession(response, userId);
    return response;
  } catch (error) {
    return apiError(error);
  }
}
