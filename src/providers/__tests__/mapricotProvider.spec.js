import { http, HttpResponse } from 'msw';
import Provider from '../mapricotProvider';
import autocomplete from './mapricotAutocompleteResponse.json';
import search from './mapricotSearchResponse.json';
import reverse from './mapricotReverseResponse.json';

// Fixtures are the recorded responses in https://mapricot.com/docs/geocoding/.
function answer(body, status = 200) {
  const requests = [];
  globalThis.server.use(
    http.all('*', ({ request }) => {
      requests.push(request);
      return HttpResponse.json(body, { status });
    }),
  );
  return requests;
}

const provider = (options = {}) =>
  new Provider({ apiKey: 'test-key', ...options });

describe('MapricotProvider', () => {
  test('autocomplete encodes query and sends only documented URL params', async () => {
    const requests = answer(autocomplete);
    const [place] = await provider({
      params: {
        country: 'US',
        limit: 1,
        focus: '45.52,-122.68',
        lang: 'en',
        key: 'not-in-url',
      },
    }).search({ query: 'A & B # 東京' });

    const url = new URL(requests[0].url);
    expect(url.origin + url.pathname).toEqual(
      'https://api.mapricot.com/geocoding/v1/autocomplete',
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: 'A & B # 東京',
      country: 'US',
      limit: '1',
      focus: '45.52,-122.68',
      lang: 'en',
    });
    expect(requests[0].headers.get('Authorization')).toEqual('Bearer test-key');
    expect(url.href).not.toContain('test-key');
    const result = autocomplete.results[0];
    expect(place).toEqual({
      x: result.lon,
      y: result.lat,
      label: result.label,
      bounds: null,
      raw: { ...result, attribution: autocomplete.attribution },
    });
  });

  test('can use forward search instead', async () => {
    const requests = answer(search);
    const [place] = await provider({ autocomplete: false }).search({
      query: '128 SW 3rd Ave',
    });
    expect(new URL(requests[0].url).pathname).toEqual('/geocoding/v1/search');
    expect(place.label).toEqual(search.results[0].label);
  });

  test('reverse maps lng to lon and only sends supported params', async () => {
    const requests = answer(reverse);
    const [place] = await provider({
      params: { country: 'US', focus: '1,2', limit: 1, lang: 'en' },
    }).reverse({ lat: 0, lng: 0 });
    const url = new URL(requests[0].url);
    expect(url.pathname).toEqual('/geocoding/v1/reverse');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      lat: '0',
      lon: '0',
      limit: '1',
      lang: 'en',
    });
    expect(requests[0].headers.get('Authorization')).toEqual('Bearer test-key');
    expect(place.raw).toEqual({
      ...reverse.results[0],
      attribution: reverse.attribution,
    });
  });

  test('reverse encodes positions without query injection', async () => {
    const requests = answer(reverse);
    await provider().reverse({ lat: '1&lon=2', lng: 3 });
    const url = new URL(requests[0].url);
    expect(url.searchParams.get('lat')).toEqual('1&lon=2');
    expect(url.searchParams.getAll('lon')).toEqual(['3']);
  });

  test('no request for blank input, empty results are valid', async () => {
    const requests = answer({ results: [], attribution: [] });
    expect(await provider().search({ query: '  ' })).toEqual([]);
    expect(requests).toHaveLength(0);
    expect(await provider().search({ query: 'nowhere' })).toEqual([]);
    expect(requests).toHaveLength(1);
  });

  test('ignores invalid coordinates but preserves zero and labels for the control to escape', () => {
    const result = autocomplete.results[0];
    const label = '<img src=x onerror=alert(1)>';
    const places = provider().parse({
      data: {
        ...autocomplete,
        results: [
          { ...result, lat: null },
          { ...result, lat: 0, lon: 0, label },
        ],
      },
    });
    expect(places).toHaveLength(1);
    expect(places[0]).toMatchObject({ x: 0, y: 0, label });
  });

  test('throws the API error message', async () => {
    answer({ error: { code: 'unauthenticated', message: 'Invalid key' } }, 401);
    await expect(provider().search({ query: 'Portland' })).rejects.toThrow(
      'Invalid key',
    );
  });

  test('throws status for JSON errors without a message', async () => {
    answer({}, 503);
    await expect(provider().search({ query: 'Portland' })).rejects.toThrow(
      'Request failed with status 503',
    );
  });

  test('throws status for non-JSON errors', async () => {
    globalThis.server.use(
      http.all('*', () => new HttpResponse('Bad Gateway', { status: 502 })),
    );
    await expect(provider().search({ query: 'Portland' })).rejects.toThrow(
      /502/,
    );
  });

  test('passes the abort signal on', async () => {
    answer(autocomplete);
    const controller = new AbortController();
    controller.abort();
    await expect(
      provider().search({ query: 'Portland', signal: controller.signal }),
    ).rejects.toThrow(/abort/i);
  });
});
