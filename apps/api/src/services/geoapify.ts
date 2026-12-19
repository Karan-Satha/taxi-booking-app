import { env } from '../config/env.js';
import { fetchMapsJson } from './mapsHttp.js';

export interface GeoapifyFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    place_id?: string;
    formatted?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    postcode?: string;
    city?: string;
    district?: string;
    county?: string;
    state?: string;
  };
}

async function requestGeoapify(url: URL): Promise<GeoapifyFeature[]> {
  url.searchParams.set('apiKey', env.GEOAPIFY_API_KEY ?? '');
  url.searchParams.set('lang', 'en');
  const result = await fetchMapsJson<{ features?: GeoapifyFeature[] }>(url, 'geocoder');
  return result.features ?? [];
}

export function geoapifySearch(query: string, autocomplete: boolean): Promise<GeoapifyFeature[]> {
  const endpoint = autocomplete ? 'autocomplete' : 'search';
  const url = new URL(`https://api.geoapify.com/v1/geocode/${endpoint}`);
  url.searchParams.set('text', query);
  url.searchParams.set('limit', autocomplete ? '15' : '5');
  url.searchParams.set('filter', 'countrycode:gb');
  url.searchParams.set('bias', 'proximity:-0.1276,51.5072');
  return requestGeoapify(url);
}

export function geoapifyReverse(latitude: number, longitude: number): Promise<GeoapifyFeature[]> {
  const url = new URL('https://api.geoapify.com/v1/geocode/reverse');
  url.searchParams.set('lat', String(latitude));
  url.searchParams.set('lon', String(longitude));
  return requestGeoapify(url);
}
