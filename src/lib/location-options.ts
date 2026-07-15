import iso3166 from "iso-3166-2";

export interface CountryOption {
  code: string;
  name: string;
}

export interface RegionOption {
  code: string;
  name: string;
  type: string;
}

export interface PostalOption {
  countryCode: string;
  regionCode: string;
  city: string;
  postalCode: string;
}

export const ISO_COUNTRY_OPTIONS: CountryOption[] = Object.entries(iso3166.data)
  .map(([code, country]) => ({ code, name: country.name }))
  .sort((left, right) => left.name.localeCompare(right.name));

export const ISO_COUNTRY_CODES = ISO_COUNTRY_OPTIONS.map((country) => country.code);

export function isoRegionsForCountry(countryCode: string): RegionOption[] {
  const country = iso3166.data[countryCode];
  if (!country) return [];
  return Object.entries(country.sub || {})
    .map(([code, region]) => ({
      code,
      name: region.name,
      type: region.type,
    }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function isIsoSubdivision(countryCode: string, regionCode: string): boolean {
  return Boolean(iso3166.data[countryCode]?.sub?.[regionCode]);
}

export const POSTAL_OPTIONS: PostalOption[] = [
  { countryCode: "US", regionCode: "US-CA", city: "San Jose", postalCode: "95113" },
  { countryCode: "US", regionCode: "US-CA", city: "Los Angeles", postalCode: "90012" },
  { countryCode: "US", regionCode: "US-NY", city: "New York", postalCode: "10001" },
  { countryCode: "US", regionCode: "US-WA", city: "Seattle", postalCode: "98101" },
  { countryCode: "US", regionCode: "US-TX", city: "Dallas", postalCode: "75201" },
  { countryCode: "US", regionCode: "US-VA", city: "Ashburn", postalCode: "20147" },
  { countryCode: "CA", regionCode: "CA-ON", city: "Toronto", postalCode: "M5V 3A8" },
  { countryCode: "CA", regionCode: "CA-QC", city: "Montreal", postalCode: "H2Y 1C6" },
  { countryCode: "GB", regionCode: "GB-ENG", city: "London", postalCode: "EC1A 1BB" },
  { countryCode: "DE", regionCode: "DE-HE", city: "Frankfurt am Main", postalCode: "60311" },
  { countryCode: "DE", regionCode: "DE-BE", city: "Berlin", postalCode: "10115" },
  { countryCode: "FR", regionCode: "FR-IDF", city: "Paris", postalCode: "75001" },
  { countryCode: "NL", regionCode: "NL-NH", city: "Amsterdam", postalCode: "1012" },
  { countryCode: "JP", regionCode: "JP-13", city: "Tokyo", postalCode: "100-0001" },
  { countryCode: "JP", regionCode: "JP-27", city: "Osaka", postalCode: "530-0001" },
  { countryCode: "SG", regionCode: "SG-01", city: "Singapore", postalCode: "018956" },
  { countryCode: "AU", regionCode: "AU-NSW", city: "Sydney", postalCode: "2000" },
  { countryCode: "AU", regionCode: "AU-VIC", city: "Melbourne", postalCode: "3000" },
  { countryCode: "BR", regionCode: "BR-SP", city: "Sao Paulo", postalCode: "01000-000" },
  { countryCode: "IN", regionCode: "IN-MH", city: "Mumbai", postalCode: "400001" },
];
