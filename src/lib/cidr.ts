import ipaddr from "ipaddr.js";
import { ValidationError } from "@/lib/validation";

export class CidrError extends ValidationError {}

interface ParsedCidr {
  address: ipaddr.IPv4 | ipaddr.IPv6;
  prefixLength: number;
  networkBytes: number[];
  kind: "ipv4" | "ipv6";
}

function parseCidr(value: string): ParsedCidr {
  const trimmed = value.trim();
  let address: ipaddr.IPv4 | ipaddr.IPv6;
  let prefixLength: number;

  try {
    [address, prefixLength] = ipaddr.parseCIDR(trimmed);
  } catch {
    throw new CidrError("Enter a valid IPv4 or IPv6 prefix in CIDR notation.");
  }

  const sourceBytes = address.toByteArray();
  const networkBytes = sourceBytes.map((byte, index) => {
    const remainingBits = prefixLength - index * 8;
    if (remainingBits >= 8) return byte;
    if (remainingBits <= 0) return 0;
    return byte & (0xff << (8 - remainingBits));
  });

  if (sourceBytes.some((byte, index) => byte !== networkBytes[index])) {
    throw new CidrError("The prefix must start on its network boundary.");
  }

  return {
    address,
    prefixLength,
    networkBytes,
    kind: address.kind(),
  };
}

function bytesMatch(left: number[], right: number[], bits: number): boolean {
  const fullBytes = Math.floor(bits / 8);
  for (let index = 0; index < fullBytes; index += 1) {
    if (left[index] !== right[index]) return false;
  }

  const remainder = bits % 8;
  if (remainder === 0) return true;
  const mask = 0xff << (8 - remainder);
  return (left[fullBytes] & mask) === (right[fullBytes] & mask);
}

export function normalizeCidr(value: string): string {
  const parsed = parseCidr(value);
  const networkAddress = ipaddr.fromByteArray(parsed.networkBytes);
  return `${networkAddress.toString()}/${parsed.prefixLength}`;
}

export function isPrefixWithin(child: string, parent: string): boolean {
  const childCidr = parseCidr(child);
  const parentCidr = parseCidr(parent);
  if (childCidr.kind !== parentCidr.kind) return false;
  if (childCidr.prefixLength < parentCidr.prefixLength) return false;
  return bytesMatch(childCidr.networkBytes, parentCidr.networkBytes, parentCidr.prefixLength);
}

export function compareCidrs(left: string, right: string): number {
  const a = parseCidr(left);
  const b = parseCidr(right);
  if (a.kind !== b.kind) return a.kind === "ipv4" ? -1 : 1;
  for (let index = 0; index < a.networkBytes.length; index += 1) {
    if (a.networkBytes[index] !== b.networkBytes[index]) {
      return a.networkBytes[index] - b.networkBytes[index];
    }
  }
  return a.prefixLength - b.prefixLength;
}
