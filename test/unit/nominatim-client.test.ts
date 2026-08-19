import { geocode } from '../../src/shared/nominatim-client';
import { NominatimNoMatchError, NominatimUpstreamError } from '../../src/shared/errors';

const originalFetch = global.fetch;

function mockFetch(impl: typeof fetch) {
  global.fetch = impl as typeof global.fetch;
}

afterEach(() => {
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

describe('geocode', () => {
  it('parses lat/lon from the first result and sets a User-Agent header', async () => {
    const fetchSpy = jest.fn(async (_url, init) => {
      expect((init as RequestInit).headers).toMatchObject({
        'User-Agent': expect.stringContaining('branch-locations-api'),
      });
      return new Response(
        JSON.stringify([{ lat: '32.7762719', lon: '-96.7968559' }, { lat: '0', lon: '0' }]),
        { status: 200 },
      );
    });
    mockFetch(fetchSpy as unknown as typeof fetch);

    const result = await geocode({ city: 'Dallas', state: 'Texas', country: 'United States' });

    expect(result).toEqual({ latitude: 32.7762719, longitude: -96.7968559 });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('throws NominatimNoMatchError on an empty results array', async () => {
    mockFetch(async () => new Response(JSON.stringify([]), { status: 200 }));

    await expect(
      geocode({ city: 'Nowhereville', state: 'Nowhere', country: 'Nowhereland' }),
    ).rejects.toBeInstanceOf(NominatimNoMatchError);
  });

  it('throws NominatimUpstreamError on a non-2xx response', async () => {
    mockFetch(async () => new Response('error', { status: 500 }));

    await expect(
      geocode({ city: 'Dallas', state: 'Texas', country: 'United States' }),
    ).rejects.toBeInstanceOf(NominatimUpstreamError);
  });

  it('throws NominatimUpstreamError when fetch itself rejects (network error/timeout)', async () => {
    mockFetch(async () => {
      throw new Error('network error');
    });

    await expect(
      geocode({ city: 'Dallas', state: 'Texas', country: 'United States' }),
    ).rejects.toBeInstanceOf(NominatimUpstreamError);
  });

  it('throws NominatimUpstreamError when lat/lon are not parseable numbers', async () => {
    mockFetch(async () => new Response(JSON.stringify([{ lat: 'oops', lon: 'oops' }]), { status: 200 }));

    await expect(
      geocode({ city: 'Dallas', state: 'Texas', country: 'United States' }),
    ).rejects.toBeInstanceOf(NominatimUpstreamError);
  });
});
