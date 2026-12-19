import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { env } from '../config/env.js';
import { HttpError } from '../middleware/errors.js';

type MapsService = 'geocoder' | 'router';

interface MapsResponse {
  status: number;
  body: string;
}

const headers = {
  Accept: 'application/geo+json, application/json',
  'User-Agent': env.MAPS_USER_AGENT,
};

function requestIpv4(url: URL): Promise<MapsResponse> {
  return new Promise((resolve, reject) => {
    const request = url.protocol === 'https:' ? httpsRequest : httpRequest;
    const outgoing = request(url, { method: 'GET', family: 4, headers }, (incoming) => {
      let body = '';
      incoming.setEncoding('utf8');
      incoming.on('data', (chunk: string) => { body += chunk; });
      incoming.on('error', reject);
      incoming.on('end', () => resolve({ status: incoming.statusCode ?? 502, body }));
    });
    outgoing.setTimeout(5500, () => outgoing.destroy(new Error('Maps request timed out')));
    outgoing.on('error', reject);
  });
}

function errorCategory(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown';
  const cause = error.cause;
  if (cause && typeof cause === 'object' && 'code' in cause) return String(cause.code);
  if ('code' in error) return String(error.code);
  return error.name;
}

function connectionTarget(error: unknown): { address?: string; port?: number } {
  const cause = error instanceof Error ? error.cause : undefined;
  const detail = cause && typeof cause === 'object' ? cause : error;
  if (!detail || typeof detail !== 'object') return {};
  return {
    address: 'address' in detail && typeof detail.address === 'string' ? detail.address : undefined,
    port: 'port' in detail && typeof detail.port === 'number' ? detail.port : undefined,
  };
}

export async function fetchMapsJson<T>(url: URL, service: MapsService): Promise<T> {
  let result: MapsResponse;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000), headers });
    result = { status: response.status, body: await response.text() };
  } catch (fetchError) {
    // Some hosting networks cannot reach the provider over the address family
    // selected by fetch. Try a normal IPv4 HTTP connection with TLS verification.
    try {
      result = await requestIpv4(url);
    } catch (ipv4Error) {
      console.warn('Maps connection failed', {
        service,
        host: url.hostname,
        fetch: errorCategory(fetchError),
        ipv4: errorCategory(ipv4Error),
        target: connectionTarget(ipv4Error),
      });
      throw new HttpError(
        502,
        service === 'geocoder' ? 'GEOCODER_UNAVAILABLE' : 'ROUTER_UNAVAILABLE',
        service === 'geocoder'
          ? 'Address suggestions are temporarily unavailable.'
          : 'We could not calculate this route. Please try again.',
      );
    }
  }

  if (result.status < 200 || result.status >= 300) {
    throw new HttpError(
      502,
      service === 'geocoder' ? 'GEOCODER_ERROR' : 'ROUTER_ERROR',
      service === 'geocoder'
        ? 'Address suggestions are temporarily unavailable.'
        : 'The route service could not calculate this journey.',
    );
  }
  try {
    return JSON.parse(result.body) as T;
  } catch {
    throw new HttpError(502, service === 'geocoder' ? 'GEOCODER_ERROR' : 'ROUTER_ERROR',
      service === 'geocoder' ? 'Address suggestions are temporarily unavailable.' : 'The route service could not calculate this journey.');
  }
}
