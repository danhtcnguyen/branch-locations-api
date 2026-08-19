import { NominatimNoMatchError, NominatimUpstreamError } from './errors';

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

const USER_AGENT = 'branch-locations-api/1.0 (technical-assessment demo)';

const REQUEST_TIMEOUT_MS = 5000;

export interface GeocodeParams {
  city: string;
  state: string;
  country: string;
}

export interface GeocodeResult {
  latitude: number;
  longitude: number;
}

interface NominatimSearchResult {
  lat: string;
  lon: string;
}

export async function geocode(params: GeocodeParams): Promise<GeocodeResult> {
  const url = new URL(NOMINATIM_URL);
  url.searchParams.set('city', params.city);
  url.searchParams.set('state', params.state);
  url.searchParams.set('country', params.country);
  url.searchParams.set('format', 'json');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: controller.signal,
    });
  } catch {
    throw new NominatimUpstreamError();
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new NominatimUpstreamError();
  }

  let results: NominatimSearchResult[];
  try {
    results = (await response.json()) as NominatimSearchResult[];
  } catch {
    throw new NominatimUpstreamError();
  }

  if (!Array.isArray(results) || results.length === 0) {
    throw new NominatimNoMatchError();
  }

  const [first] = results;
  const latitude = Number.parseFloat(first.lat);
  const longitude = Number.parseFloat(first.lon);

  if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
    throw new NominatimUpstreamError();
  }

  return { latitude, longitude };
}
