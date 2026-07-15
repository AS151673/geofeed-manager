import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/auth";
import { apiError } from "@/lib/http";
import { updateDatabase } from "@/lib/store";
import { ValidationError } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  try {
    const user = await requireRequestUser(request);
    const { id } = await context.params;
    await updateDatabase((database) => {
      const index = database.resources.findIndex(
        (resource) => resource.id === id && resource.ownerId === user.id,
      );
      if (index < 0) throw new ValidationError("Network resource not found.", 404);
      database.resources.splice(index, 1);
      database.records = database.records.filter((record) => record.resourceId !== id);
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
