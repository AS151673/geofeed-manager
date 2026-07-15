import { compareCidrs } from "@/lib/cidr";
import type { GeoRecord } from "@/lib/types";

function csvField(value: string): string {
  if (!/[",\r\n]/.test(value)) return value;
  return `"${value.replaceAll('"', '""')}"`;
}

export function generateGeofeedCsv(records: GeoRecord[]): string {
  const lines = records
    .filter((record) => record.active)
    .sort((left, right) => compareCidrs(left.prefix, right.prefix))
    .map((record) =>
      [
        record.prefix,
        record.countryCode,
        record.regionCode,
        record.city,
        record.postalCode,
      ]
        .map(csvField)
        .join(","),
    );

  return lines.length > 0 ? `${lines.join("\r\n")}\r\n` : "";
}
