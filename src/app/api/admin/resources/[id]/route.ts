import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/auth";
import { apiError, requestBody } from "@/lib/http";
import { updateDatabase } from "@/lib/store";
import type { VerificationStatus } from "@/lib/types";
import { ValidationError } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  try {
    const actor = await requireRequestUser(request);
    if (actor.role !== "admin") throw new ValidationError("Administrator access is required.", 403);
    const { id } = await context.params;
    const body = await requestBody(request);
    const verification = body.verification as VerificationStatus;
    if (!(["pending", "verified", "rejected"] as VerificationStatus[]).includes(verification)) {
      throw new ValidationError("Select a valid verification state.");
    }

    const resource = await updateDatabase((database) => {
      const candidate = database.resources.find((item) => item.id === id);
      if (!candidate) throw new ValidationError("Network resource not found.", 404);
      candidate.verification = verification;
      candidate.updatedAt = new Date().toISOString();
      return candidate;
    });
    return NextResponse.json(resource);
  } catch (error) {
    return apiError(error);
  }
}
