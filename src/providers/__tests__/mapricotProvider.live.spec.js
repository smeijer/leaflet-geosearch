// @vitest-environment node
import { http, passthrough } from 'msw';
import Provider from '../mapricotProvider';

// Opt in with a Geocoding server key. Never use this variable in the docs
// bundle; the demo has a separate, origin-restricted browser key.
const apiKey = process.env.MAPRICOT_API_KEY;

describe.skipIf(!apiKey)('Mapricot live', () => {
  beforeEach(() => {
    globalThis.server.use(
      http.all('https://api.mapricot.com/geocoding/v1/*', () => passthrough()),
    );
  });

  test('returns coordinates and attribution for a search', async () => {
    const provider = new Provider({
      apiKey,
      params: { limit: 1, country: 'US' },
    });
    const [place] = await provider.search({ query: 'Portland, Oregon' });
    expect(place.label).toMatch(/Portland/i);
    expect(Number.isFinite(place.x)).toBe(true);
    expect(Number.isFinite(place.y)).toBe(true);
    expect(place.raw.attribution.length).toBeGreaterThan(0);
  });

  test('reverse geocodes a point', async () => {
    const provider = new Provider({ apiKey, params: { limit: 1 } });
    const [place] = await provider.reverse({ lat: 45.5217, lng: -122.6733 });
    expect(place.y).toBeCloseTo(45.5217, 1);
    expect(place.x).toBeCloseTo(-122.6733, 1);
    expect(place.raw.attribution.length).toBeGreaterThan(0);
  });
});
