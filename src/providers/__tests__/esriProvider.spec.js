import Provider from '../esriProvider';
import fixtures from './esriResponse.json';
import candidates from './esriCandidatesResponse.json';
import suggestions from './esriSuggestResponse.json';
import { mockResponse } from '../../../test';
import answerRequests from '../../../test/answerRequests';

const service =
  'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer';

const urlOf = (url) => `${url.origin}${url.pathname}`;
const paramsOf = (url) => Object.fromEntries(url.searchParams);

describe('EsriProvider', () => {
  beforeAll(() => {
    mockResponse(JSON.stringify(fixtures));
  });

  test('Can fetch results', async () => {
    const provider = new Provider();

    const results = await provider.search({ query: 'Madurodam' });
    const result = results[0];

    expect(result.label).toBeTruthy();
    expect(result.x).toEqual(fixtures.locations[0].feature.geometry.x);
    expect(result.y).toEqual(fixtures.locations[0].feature.geometry.y);
    expect(result.bounds).toBeValidBounds();
  });

  test('uses find by default (#318)', async () => {
    const urls = answerRequests(fixtures);

    await new Provider().search({ query: 'Madurodam' });

    expect(urlOf(urls[0])).toEqual(`${service}/find`);
    expect(paramsOf(urls[0])).toEqual({
      text: 'Madurodam',
      f: 'json',
      maxLocations: '5',
    });
  });

  test('throws the message of an ArcGIS error, which comes with status 200', async () => {
    answerRequests({
      error: { code: 498, details: [], message: 'Invalid Token' },
    });

    await expect(
      new Provider({ params: { token: 'bad' } }).search({ query: 'x' }),
    ).rejects.toThrow('Invalid Token');
  });
});

describe('EsriProvider with findAddressCandidates (#318)', () => {
  test('sends the text as SingleLine and reads the candidates', async () => {
    const urls = answerRequests(candidates);
    const provider = new Provider({ operation: 'findAddressCandidates' });

    const results = await provider.search({ query: 'Madurodam' });

    expect(urlOf(urls[0])).toEqual(`${service}/findAddressCandidates`);
    expect(paramsOf(urls[0])).toEqual({
      SingleLine: 'Madurodam',
      f: 'json',
      maxLocations: '5',
    });

    const [first] = candidates.candidates;
    expect(results).toHaveLength(candidates.candidates.length);
    expect(results[0]).toEqual({
      x: first.location.x,
      y: first.location.y,
      label: first.address,
      bounds: [
        [first.extent.ymin, first.extent.xmin],
        [first.extent.ymax, first.extent.xmax],
      ],
      raw: first,
    });
  });

  test('a candidate without an extent has no bounds', async () => {
    const [first] = candidates.candidates;
    answerRequests({ candidates: [{ ...first, extent: undefined }] });

    const [result] = await new Provider({
      operation: 'findAddressCandidates',
    }).search({ query: 'Madurodam' });

    expect(result.bounds).toBeNull();
    expect([result.x, result.y]).toEqual([first.location.x, first.location.y]);
  });

  test('sends requests with a token to geocode-api.arcgis.com', async () => {
    const urls = answerRequests(candidates);

    await new Provider({
      operation: 'findAddressCandidates',
      params: { token: 'key' },
    }).search({ query: 'Madurodam' });

    expect(urlOf(urls[0])).toEqual(
      'https://geocode-api.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates',
    );
    expect(urls[0].searchParams.get('token')).toEqual('key');
  });
});

describe('EsriProvider with suggest', () => {
  test('suggests while typing, without coordinates', async () => {
    const urls = answerRequests(suggestions);
    const provider = new Provider({
      suggest: true,
      params: { countryCode: 'NLD' },
    });

    const results = await provider.search({ query: 'Madurod' });

    expect(urlOf(urls[0])).toEqual(`${service}/suggest`);
    expect(paramsOf(urls[0])).toEqual({
      countryCode: 'NLD',
      text: 'Madurod',
      f: 'json',
    });
    expect(results.map((r) => r.label)).toEqual(
      suggestions.suggestions.map((s) => s.text),
    );
    // a picked suggestion is searched again, see the next test
    expect(Number.isFinite(results[0].x)).toBe(false);
    expect(results[0].bounds).toBeNull();
    expect(results[0].raw).toEqual(suggestions.suggestions[0]);
  });

  test('looks a picked suggestion up by its magicKey', async () => {
    answerRequests(suggestions);
    const provider = new Provider({ suggest: true });
    const [picked] = await provider.search({ query: 'Madurod' });
    const urls = answerRequests(candidates);

    const [place] = await provider.search({
      query: picked.label,
      data: picked,
    });

    expect(urlOf(urls[0])).toEqual(`${service}/findAddressCandidates`);
    expect(paramsOf(urls[0])).toEqual({
      SingleLine: picked.raw.text,
      magicKey: picked.raw.magicKey,
      f: 'json',
      maxLocations: '1',
    });
    expect([place.x, place.y]).toEqual([
      candidates.candidates[0].location.x,
      candidates.candidates[0].location.y,
    ]);
  });

  test('a picked result with coordinates is searched with the operation', async () => {
    const urls = answerRequests(fixtures);
    const provider = new Provider({ suggest: true });
    const data = { x: 4, y: 52, label: 'Den Haag', bounds: null, raw: {} };

    await provider.search({ query: 'Den Haag', data });

    // without a magicKey the label is suggested again, like typed text
    expect(urlOf(urls[0])).toEqual(`${service}/suggest`);
  });

  test('suggest and the lookup go to geocode-api.arcgis.com with a token', async () => {
    const provider = new Provider({ suggest: true, params: { token: 'key' } });
    let urls = answerRequests(suggestions);
    const [picked] = await provider.search({ query: 'Madurod' });
    expect(urls[0].host).toEqual('geocode-api.arcgis.com');
    expect(urls[0].pathname).toMatch(/\/suggest$/);

    urls = answerRequests(candidates);
    await provider.search({ query: picked.label, data: picked });
    expect(urls[0].host).toEqual('geocode-api.arcgis.com');
    expect(urls[0].pathname).toMatch(/\/findAddressCandidates$/);
    expect(urls[0].searchParams.get('token')).toEqual('key');
  });

  test('uses the service of a custom searchUrl', async () => {
    const provider = new Provider({ suggest: true });
    provider.searchUrl =
      'https://gis.example.com/server/rest/services/Locator/GeocodeServer/find';
    const urls = answerRequests(suggestions);

    await provider.search({ query: 'Madurod' });

    expect(urlOf(urls[0])).toEqual(
      'https://gis.example.com/server/rest/services/Locator/GeocodeServer/suggest',
    );
  });
});

describe('EsriProvider reverse', () => {
  test('rejects, the Esri provider has no reverse geocoding', async () => {
    await expect(
      new Provider().reverse({ lat: 52.3731, lng: 4.8926 }),
    ).rejects.toThrow('This provider does not support reverse geocoding');
  });
});
