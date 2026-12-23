import { http, HttpResponse } from 'msw';
import Provider from '../openStreetMapProvider';
import fixtures from './openstreetmapResponse.json';
import reverseFixture from './openstreetmapReverseResponse.json';
import { answerRequests, mockResponse } from '../../../test';

describe('OpenStreetMapProvider', function () {
  beforeAll(() => {
    mockResponse(JSON.stringify(fixtures));
  });

  test('Can fetch results', async () => {
    const provider = new Provider();

    const results = await provider.search({ query: 'Madurodam' });
    const result = results[0];

    expect(result.label).toBeTruthy();
    expect(result.x).toEqual(+fixtures[0].lon);
    expect(result.y).toEqual(+fixtures[0].lat);
    expect(result.bounds).toBeValidBounds();
  });

  test('keeps valid places in order when a search includes malformed records', async () => {
    const numeric = { ...fixtures[0], lat: 0, lon: 4.3 };
    const other = fixtures[1];
    answerRequests([null, numeric, { ...other, lat: ' ' }, other, {}]);

    const results = await new Provider().search({ query: 'Madurodam' });

    expect(results.map((r) => r.raw)).toEqual([numeric, other]);
    expect(results[0]).toMatchObject({ x: 4.3, y: 0 });
    expect(results[1]).toMatchObject({ x: +other.lon, y: +other.lat });
  });

  test('distinguishes an empty array from an entirely invalid response', () => {
    const provider = new Provider();
    const place = fixtures[0];
    expect(provider.parse({ data: [] })).toEqual([]);
    const data = [
      { ...place, lat: '' },
      { ...place, lon: '   ' },
      { ...place, lat: null },
      { ...place, lon: false },
      { ...place, lat: NaN },
      { ...place, lon: Infinity },
      { ...place, lon: 'not a number' },
      { ...place, display_name: null },
    ];
    expect(() => provider.parse({ data })).toThrow(
      'Invalid Nominatim response',
    );
  });

  test('an invalid box does not discard a valid point or produce NaN bounds', () => {
    const raw = { ...fixtures[0], boundingbox: ['52', '53', '', '5'] };
    const [place] = new Provider().parse({ data: [raw] });
    expect(place.bounds).toBeNull();
    expect(place.raw).toBe(raw);
  });

  test.skip('Can get localized results', async () => {
    const provider = new Provider({
      params: {
        'accept-language': 'nl',
      },
    });

    const results = await provider.search({ query: 'Madurodam' });
    expect(results[0].label, 'Madurodam');
  });

  test('rejects a 429 JSON error with the provider message', async () => {
    globalThis.server.use(
      http.all('*', () =>
        HttpResponse.json({ error: 'Too many requests' }, { status: 429 }),
      ),
    );

    await expect(new Provider().search({ query: 'Madurodam' })).rejects.toThrow(
      'Too many requests',
    );
  });

  test.each(['Too many requests', 'Unable to geocode'])(
    'rejects a structured 429 error even when its message is "%s"',
    async (message) => {
      answerRequests({ error: { code: 429, message } });
      await expect(
        new Provider().search({ query: 'Madurodam' }),
      ).rejects.toThrow(message);
    },
  );
});

describe('OpenStreetMapProvider reverse', () => {
  test('asks /reverse with lat and lon', async () => {
    const urls = answerRequests(reverseFixture);

    await new Provider().reverse({ lat: 52.3731, lng: 4.8926 });

    expect(`${urls[0].host}${urls[0].pathname}`).toEqual(
      'nominatim.openstreetmap.org/reverse',
    );
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({
      lat: '52.3731',
      lon: '4.8926',
      format: 'json',
    });
  });

  test('reads the single place of a reverse answer', async () => {
    answerRequests(reverseFixture);

    const [place] = await new Provider().reverse({ lat: 52.3731, lng: 4.8926 });

    expect(place.label).toEqual(reverseFixture.display_name);
    expect(place.x).toEqual(Number(reverseFixture.lon));
    expect(place.y).toEqual(Number(reverseFixture.lat));
    expect(place.bounds).toBeValidBounds();
  });

  test.each([
    ['string', 'Unable to geocode'],
    ['structured', { code: 404, message: 'Unable to geocode' }],
  ])('returns no results for a %s no-match error', async (_, error) => {
    answerRequests({ error });
    await expect(
      new Provider().reverse({
        lat: 52.3731,
        lng: 4.8926,
      }),
    ).resolves.toEqual([]);
  });

  test('rejects a malformed reverse response', async () => {
    answerRequests({ message: 'proxy failure' });
    await expect(
      new Provider().reverse({ lat: 52.3731, lng: 4.8926 }),
    ).rejects.toThrow('Invalid Nominatim response');
  });

  test('accepts numeric coordinates without changing the raw place', async () => {
    const raw = { ...reverseFixture, lat: -12.5, lon: 0 };
    answerRequests(raw);
    const [place] = await new Provider().reverse({ lat: -12.5, lng: 0 });
    expect(place).toMatchObject({ x: 0, y: -12.5, raw });
    expect(place.bounds).toBeValidBounds();
  });

  test('preserves a reverse result without a bounding box', async () => {
    const result = { ...reverseFixture };
    delete result.boundingbox;
    answerRequests(result);
    const [place] = await new Provider().reverse({
      lat: 52.3731,
      lng: 4.8926,
    });
    expect(place.bounds).toBeNull();
    expect(place.raw).toEqual(result);
  });

  test('passes the signal to fetch', async () => {
    answerRequests(reverseFixture);
    const controller = new AbortController();
    controller.abort();

    await expect(
      new Provider().reverse({
        lat: 52.3731,
        lng: 4.8926,
        signal: controller.signal,
      }),
    ).rejects.toThrow();
  });
});
