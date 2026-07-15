declare module "iso-3166-2" {
  interface IsoSubdivision {
    type: string;
    name: string;
  }

  interface IsoCountry {
    name: string;
    sub: Record<string, IsoSubdivision>;
  }

  interface Iso3166 {
    data: Record<string, IsoCountry>;
    codes: Record<string, string>;
    country(codeOrName: string): IsoCountry | null;
    subdivision(code: string): IsoSubdivision | null;
    subdivision(countryCode: string, regionCodeOrName: string): IsoSubdivision | null;
  }

  const iso3166: Iso3166;
  export default iso3166;
}
