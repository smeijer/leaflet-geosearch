// An error, like an invalid key, must reject: only then does the control fire
// geosearch/error, try the next provider and leave the answer out of its cache.
// The answers are the ones of the real services.
import { http, HttpResponse } from 'msw';
import * as providers from '../index';
import { createScriptElement } from '../../domUtils';

vi.mock('../../domUtils', async (importOriginal) => ({
  ...(await importOriginal()),
  createScriptElement: vi.fn(), // Bing
}));

const key = { params: { key: 'k' } };
const INVALID = 'The provider sent an invalid answer';

const create = (name) =>
  new providers[name](
    /Mapricot|OpenGeocoding/.test(name) ? { apiKey: 'k' } : key,
  );

function answer(body, status = 200) {
  createScriptElement.mockResolvedValue(body);
  globalThis.server.use(
    http.all('*', () => HttpResponse.json(body, { status })),
  );
}

const errors = [
  [
    'AMapProvider',
    200,
    { status: '0', info: 'INVALID_USER_KEY', infocode: '10001' },
    'INVALID_USER_KEY',
  ],
  [
    'AMapProvider',
    200,
    { status: '0', info: 'SERVICE_ERROR', infocode: '32000' },
    'SERVICE_ERROR',
  ],
  [
    'BingProvider',
    401,
    { statusCode: 401, statusDescription: 'Unauthorized', resourceSets: [] },
    'Unauthorized',
  ],
  ['CivilDefenseMapProvider', 429, { error: 'Too many requests' }],
  [
    'GeoApiFrProvider',
    400,
    { code: 400, message: 'Failed parsing query', detail: ['q: too short'] },
    'Failed parsing query',
  ],
  [
    'GeoapifyProvider',
    401,
    { statusCode: 401, error: 'Unauthorized', message: 'Invalid apiKey' },
    'Invalid apiKey',
  ],
  [
    'GeocodeEarthProvider',
    403,
    {
      meta: { version: 1, status_code: 403 },
      results: { error: { type: 'KeyError', message: 'Invalid key' } },
    },
    'Invalid key',
  ],
  [
    'HereProvider',
    401,
    { error: 'Unauthorized', error_description: 'apiKey invalid' },
    'apiKey invalid',
  ],
  [
    'HereProvider',
    400,
    { status: 400, title: "Required parameter missing: 'q'" },
    "Required parameter missing: 'q'",
  ],
  [
    'LegacyGoogleProvider',
    200,
    {
      error_message: 'The provided API key is invalid. ',
      results: [],
      status: 'REQUEST_DENIED',
    },
    'The provided API key is invalid.',
  ],
  [
    'LegacyGoogleProvider',
    200,
    { results: [], status: 'OVER_QUERY_LIMIT' },
    'OVER_QUERY_LIMIT',
  ],
  ['LocationIQProvider', 401, { error: 'Invalid key' }],
  ['LocationIQProvider', 429, { error: 'Rate Limited Minute' }],
  [
    'MapBoxProvider',
    401,
    { message: 'Not Authorized - Invalid Token' },
    'Not Authorized - Invalid Token',
  ],
  [
    'OpenCageProvider',
    401,
    { results: [], status: { code: 401, message: 'invalid API key' } },
    'invalid API key',
  ],
  [
    'PeliasProvider',
    400,
    { geocoding: { errors: ['size is not a number'] }, features: [] },
    'size is not a number',
  ],
  [
    'PhotonProvider',
    400,
    { message: 'q parameter is required' },
    'q parameter is required',
  ],
].map(([name, status, body, message = body.error]) => [
  name,
  message,
  status,
  body,
]);

const noMatch = [
  ['AMapProvider', { status: '1', info: 'OK', count: '0', geocodes: [] }],
  [
    'AMapProvider',
    { status: '0', info: 'ENGINE_RESPONSE_DATA_ERROR', infocode: '30001' },
  ],
  ['BingProvider', { statusCode: 200, resourceSets: [] }],
  ['BingProvider', { statusCode: 200, resourceSets: [{ resources: [] }] }],
  ['CivilDefenseMapProvider', []],
  ['EsriProvider', { locations: [] }],
  ['GeoApiFrProvider', { type: 'FeatureCollection', features: [] }],
  ['GeoapifyProvider', { results: [], query: {} }],
  ['GeocodeEarthProvider', { geocoding: {}, features: [] }],
  ['HereProvider', { items: [] }],
  ['LegacyGoogleProvider', { results: [], status: 'ZERO_RESULTS' }],
  ['LocationIQProvider', { error: 'Unable to geocode' }, 404],
  ['MapBoxProvider', { type: 'FeatureCollection', features: [] }],
  ['MapricotProvider', { results: [] }],
  ['OpenCageProvider', { results: [], status: { code: 200, message: 'OK' } }],
  ['OpenGeocodingProvider', { suggestions: [] }],
  ['PdokNlProvider', { response: { numFound: 0, docs: [] }, spellcheck: {} }],
  ['PeliasProvider', { geocoding: {}, features: [] }],
  ['PhotonProvider', { type: 'FeatureCollection', features: [] }],
];

test.each(errors)(
  '%s rejects with "%s"',
  async (name, message, status, body) => {
    answer(body, status);
    const search = create(name).search({ query: 'Den Haag' });
    await expect(search).rejects.toThrow(new Error(message));
  },
);

test.each(errors.filter(([name]) => create(name).reverseParams({})))(
  '%s rejects a reverse lookup with "%s"',
  async (name, message, status, body) => {
    answer(body, status);
    const reverse = create(name).reverse({ lat: 52.1, lng: 4.3 });
    await expect(reverse).rejects.toThrow(new Error(message));
  },
);

test.each(noMatch)('%s has no results for %j', async (name, body, status) => {
  answer(body, status);
  const search = create(name).search({ query: 'nowhere' });
  await expect(search).resolves.toEqual([]);
});

test.each([
  'GeoApiFrProvider',
  'GeoapifyProvider',
  'HereProvider',
  'LegacyGoogleProvider',
  'MapBoxProvider',
  'OpenCageProvider',
  'PdokNlProvider',
  'PeliasProvider',
  'PhotonProvider',
])('%s rejects an answer without places or a message', async (name) => {
  answer({});
  const search = create(name).search({ query: 'Den Haag' });
  await expect(search).rejects.toThrow(INVALID);
});

test('Pelias keeps the places when its errors are only warnings', () => {
  const feature = {
    geometry: { coordinates: [4.3, 52.1] },
    properties: { label: 'Den Haag' },
  };
  const data = { geocoding: { errors: ['timeout'] }, features: [feature] };
  const results = new providers.PeliasProvider().parse({ data });
  expect(results.map((r) => r.label)).toEqual(['Den Haag']);
});
