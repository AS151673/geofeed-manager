import { NextResponse } from "next/server";
import { ValidationError } from "@/lib/validation";

export async function requestBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const declaredLength = Number(request.headers.get("content-length") || 0);
    if (declaredLength > 32_768) {
      throw new ValidationError("The request body is too large.", 413);
    }
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > 32_768) {
      throw new ValidationError("The request body is too large.", 413);
    }
    const body = JSON.parse(raw) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new ValidationError("A JSON object is required.");
    }
    return body as Record<string, unknown>;
  } catch (error) {
    if (error instanceof ValidationError) throw error;
    throw new ValidationError("The request body is not valid JSON.");
  }
}

export function apiError(error: unknown): NextResponse {
  if (error instanceof Error && error.message === "UNAUTHORIZED") {
    return NextResponse.json({ message: "Sign in to continue." }, { status: 401 });
  }
  if (error instanceof ValidationError) {
    return NextResponse.json({ message: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ message: "The request could not be completed." }, { status: 500 });
}
