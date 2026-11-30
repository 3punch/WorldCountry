import raw from './countries.json';

export interface Country {
  id: string;
  cca2: string;
  ccn3: string;
  name: string;
  nameEn: string;
  capital: string;
  capitalEn: string;
  region: string;
  regionFa: string;
  subregion: string;
  area: number;
  population: number;
  gdp: number;
  estimated: boolean;
  lat: number;
  lng: number;
  landlocked: boolean;
  borders: string[];
  income: number;
  garrison: number;
  power: number;
}

export interface WorldMeta {
  generatedAt: string;
  dataYear: number;
  source: string;
  count: number;
  totalGdp: number;
  totalPopulation: number;
  estimatedCount: number;
}

export const WORLD: WorldMeta = raw.meta;
export const COUNTRIES: Country[] = raw.countries as Country[];

export const COUNTRY: Record<string, Country> = Object.fromEntries(
  COUNTRIES.map((c) => [c.id, c]),
);

/** ccn3 (as used by the world-atlas topology ids) -> cca3 */
export const BY_CCN3: Record<string, string> = Object.fromEntries(
  COUNTRIES.map((c) => [c.ccn3, c.id]),
);

/** Fast adjacency lookups (land borders only). */
const NEIGHBORS: Record<string, string[]> = Object.fromEntries(
  COUNTRIES.map((c) => [c.id, c.borders.filter((b) => COUNTRY[b])]),
);

export function neighborsOf(id: string): string[] {
  return NEIGHBORS[id] ?? [];
}

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in km. */
export function distanceKm(a: Country, b: Country): number {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
}

const nf = new Intl.NumberFormat('fa-IR');
const nf1 = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 });

export function fa(n: number): string {
  return nf.format(Math.round(n));
}

export function faDecimal(n: number): string {
  return nf1.format(n);
}

/** 27.8 -> «۲۷٫۸ تریلیون» */
export function compact(n: number): string {
  if (n >= 1e12) return `${nf1.format(n / 1e12)} تریلیون`;
  if (n >= 1e9) return `${nf1.format(n / 1e9)} میلیارد`;
  if (n >= 1e6) return `${nf1.format(n / 1e6)} میلیون`;
  if (n >= 1e3) return `${nf1.format(n / 1e3)} هزار`;
  return nf.format(Math.round(n));
}

export function money(n: number): string {
  return `${compact(n)} دلار`;
}

export function areaLabel(km2: number): string {
  return `${compact(km2)} کیلومتر مربع`;
}

export function populationLabel(p: number): string {
  return `${compact(p)} نفر`;
}
