import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/auth";
import { normalizeCidr } from "@/lib/cidr";
import { apiError, requestBody } from "@/lib/http";
import { updateDatabase } from "@/lib/store";
import { cleanText, ValidationError } from "@/lib/validation";
import type { NetworkResource } from "@/lib/types";

const rirs: NetworkResource["rir"][] = ["ARIN", "RIPE NCC", "APNIC", "LACNIC", "AFRINIC"];

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await requireRequestUser(request);
    const body = await requestBody(request);
    const prefix = normalizeCidr(cleanText(body.prefix, "Network prefix", 64));
    const label = cleanText(body.label, "Resource label", 80);
    if (typeof body.rir !== "string" || !rirs.includes(body.rir as NetworkResource["rir"])) {
      throw new ValidationError("Select a valid RIR.");
    }

    const resource = await updateDatabase((database) => {
      if (database.resources.filter((candidate) => candidate.ownerId === user.id).length >= 100) {
        throw new ValidationError("The account resource limit has been reached.", 409);
      }
      if (
        database.resources.some(
          (candidate) => candidate.ownerId === user.id && candidate.prefix === prefix,
        )
      ) {
        throw new ValidationError("This network resource is already in your account.", 409);
      }
      const timestamp = new Date().toISOString();
      const created: NetworkResource = {
        id: randomUUID(),
        ownerId: user.id,
        prefix,
        label,
        rir: body.rir as NetworkResource["rir"],
        verification: "pending",
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      database.resources.push(created);
      return created;
    });

    return NextResponse.json(resource, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
