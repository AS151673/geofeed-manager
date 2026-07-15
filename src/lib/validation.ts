import { ISO_COUNTRY_CODES } from "@/lib/location-options";

const domainPattern = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const isoCountryCodes = new Set(ISO_COUNTRY_CODES);

export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
  }
}

export function cleanText(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== "string") throw new ValidationError(`${label} is required.`);
  const cleaned = value.trim();
  if (!cleaned) throw new ValidationError(`${label} is required.`);
  if (cleaned.length > maxLength) {
    throw new ValidationError(`${label} must be ${maxLength} characters or fewer.`);
  }
  return cleaned;
}

export function optionalText(value: unknown, label: string, maxLength: number): string {
  if (value == null || value === "") return "";
  return cleanText(value, label, maxLength);
}

export function normalizeEmail(value: unknown): string {
  const email = cleanText(value, "Email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError("Enter a valid email address.");
  }
  return email;
}

export function normalizeCountryCode(value: unknown): string {
  const countryCode = cleanText(value, "Country code", 2).toUpperCase();
  if (!isoCountryCodes.has(countryCode)) {
    throw new ValidationError("Use a valid two-letter ISO country code.");
  }
  return countryCode;
}

export function normalizeDomain(value: unknown): string | null {
  if (value == null || value === "") return null;
  let domain = cleanText(value, "Domain", 253).toLowerCase();
  domain = domain.replace(/^https?:\/\//, "").split("/")[0].replace(/\.$/, "");
  if (domain.includes(":")) {
    throw new ValidationError("Enter a domain without a port number.");
  }
  if (!domainPattern.test(domain)) throw new ValidationError("Enter a valid domain name.");
  return domain;
}

export function jsonError(error: unknown): { message: string; status: number } {
  if (error instanceof ValidationError) return { message: error.message, status: error.status };
  if (error instanceof Error) return { message: error.message, status: 400 };
  return { message: "Something went wrong.", status: 500 };
}
