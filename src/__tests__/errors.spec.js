import { http, HttpResponse } from 'msw';
import SearchControl from '../SearchControl';
import SearchElement from '../SearchElement';
import { LocationIQProvider, OpenStreetMapProvider } from '../providers/index';
import randomId from '../../test/randomId';
import { answerRequests } from '../../test';

function setup(provider, options = {}) {
  const div = document.createElement('div');
  div.id = randomId();
  document.body.appendChild(div);

  const map = new L.Map(div, { center: [0, 0], zoom: 2 });
  const control = new SearchControl({ provider, ...options }).addTo(map);
  const errors = [];
  map.on('geosearch/error', (e) => errors.push(e));

  return { map, control, errors, input: control.searchElement.input };
}

const failing = (error = new Error('offline')) => ({
  search: vi.fn(async () => {
    throw error;
  }),
});

describe('failed searches', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  test('a failed submit fires geosearch/error and shows the error state', async () => {
    const error = new Error('offline');
    const { control, errors } = setup(failing(error));

    await expect(control.onSubmit({ query: 'den' })).resolves.toBeUndefined();

    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ error, query: 'den', source: 'submit' });
    expect(control.searchElement.container.classList.contains('error')).toBe(
      true,
    );
    expect(control.markers.getLayers()).toHaveLength(0);
  });

  test('a 429 from Nominatim fires geosearch/error and tries the next provider', async () => {
    let requests = 0;
    globalThis.server.use(
      http.get('https://nominatim.openstreetmap.org/search', () => {
        requests += 1;
        return HttpResponse.json(
          { error: 'Too many requests' },
          { status: 429 },
        );
      }),
    );
    const place = { x: 4.3, y: 52.1, label: 'Den Haag', bounds: null, raw: {} };
    const { map, control, errors } = setup(undefined, {
      providers: [
        { label: 'OpenStreetMap', provider: new OpenStreetMapProvider() },
        { label: 'Next', provider: { search: async () => [place] } },
      ],
      fallback: 'error',
      autoComplete: false,
      updateMap: false,
    });
    const shown = [];
    map.on('geosearch/showlocation', (e) => shown.push(e.location.label));
    control.selectProvider(0);

    await control.onSubmit({ query: 'den' });

    expect(requests).toBe(1);
    expect(errors.map((e) => e.error.message)).toEqual(['Too many requests']);
    expect(shown).toEqual(['Den Haag']);
  });

  test('an invalid key fires geosearch/error and is not cached as "no results"', async () => {
    const urls = answerRequests({ error: 'Invalid key' });
    const provider = new LocationIQProvider({ params: { key: 'x' } });
    const { control, errors } = setup(provider, {
      cacheSize: 10,
      autoComplete: false,
    });

    await control.onSubmit({ query: 'den' });
    await control.onSubmit({ query: 'den' });

    expect(urls).toHaveLength(2);
    expect(errors.map((e) => e.error.message)).toEqual([
      'Invalid key',
      'Invalid key',
    ]);
  });

  test('no match at Nominatim is not an error', async () => {
    globalThis.server.use(
      http.get('https://nominatim.openstreetmap.org/search', () =>
        HttpResponse.json({ error: 'Unable to geocode' }),
      ),
    );
    const { control, errors } = setup(new OpenStreetMapProvider());

    await control.onSubmit({ query: 'den' });

    expect(errors).toEqual([]);
    expect(control.markers.getLayers()).toHaveLength(0);
  });

  test('retries a malformed Nominatim response and caches the successful retry', async () => {
    const requests = [];
    const place = { lat: '52.1', lon: '4.3', display_name: 'Den Haag' };
    globalThis.server.use(
      http.get('https://nominatim.openstreetmap.org/search', ({ request }) => {
        requests.push(new URL(request.url).searchParams.get('q'));
        return HttpResponse.json(
          requests.length === 1 ? { message: 'proxy failure' } : [place],
        );
      }),
    );
    const { map, control, errors } = setup(new OpenStreetMapProvider(), {
      cacheSize: 10,
      autoComplete: false,
      updateMap: false,
    });
    const shown = [];
    map.on('geosearch/showlocation', (e) => shown.push(e.location.label));

    await control.onSubmit({ query: 'den' });
    expect(errors).toHaveLength(1);
    expect(errors[0].error.message).toBe('Invalid Nominatim response');
    expect(shown).toEqual([]);

    await control.onSubmit({ query: 'den' });
    await control.onSubmit({ query: 'den' });
    expect(requests).toEqual(['den', 'den']);
    expect(shown).toEqual(['Den Haag', 'Den Haag']);
    expect(errors).toHaveLength(1);
  });

  test('a failed second search of a first result without coordinates fires geosearch/error', async () => {
    const error = new Error('retrieve failed');
    const partial = { label: 'Amsterdam', x: NaN, y: NaN, bounds: null };
    const provider = { search: vi.fn(async () => [partial]) };
    provider.search.mockResolvedValueOnce([partial]);
    provider.search.mockRejectedValueOnce(error);
    const { control, errors } = setup(provider);

    await control.onSubmit({ query: 'ams' });

    expect(provider.search).toHaveBeenCalledTimes(2);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ error, source: 'submit' });
    expect(control.searchElement.container.classList.contains('error')).toBe(
      true,
    );
    expect(control.markers.getLayers()).toHaveLength(0);
  });

  test('a failed autocomplete fires geosearch/error and keeps the old list', async () => {
    vi.useFakeTimers();
    const error = new Error('offline');
    const { control, errors, input } = setup(failing(error));

    input.value = 'den';
    input.dispatchEvent(new KeyboardEvent('keyup', { keyCode: 65 }));
    await vi.advanceTimersByTimeAsync(250);
    vi.useRealTimers();

    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({
      error,
      query: 'den',
      source: 'autocomplete',
    });
    expect(control.resultList.container.children.length).toEqual(0);
  });

  test('typing again clears the error state', async () => {
    const { control, input } = setup(failing());
    await control.onSubmit({ query: 'den' });

    input.dispatchEvent(new Event('input'));

    expect(control.searchElement.container.classList.contains('error')).toBe(
      false,
    );
    expect(control.searchElement.hasError).toBe(false);
  });

  test('enter in the input clears the pending state after a failure', async () => {
    const { control, input } = setup(failing());
    input.value = 'den';

    input.dispatchEvent(new KeyboardEvent('keypress', { keyCode: 13 }));
    await new Promise((r) => setTimeout(r, 0));

    const { classList } = control.searchElement.container;
    expect(classList.contains('pending')).toBe(false);
    expect(classList.contains('error')).toBe(true);
  });

  test('a successful search after a failure works as before', async () => {
    const provider = failing();
    const { control } = setup(provider);
    await control.onSubmit({ query: 'den' });

    provider.search.mockResolvedValueOnce([
      { x: 1, y: 2, label: 'ok', bounds: null, raw: {} },
    ]);
    await control.onSubmit({ query: 'den' });

    expect(control.markers.getLayers()).toHaveLength(1);
  });
});

describe('SearchElement used on its own', () => {
  test('a throwing handleSubmit still clears pending and is rethrown', async () => {
    const error = new Error('boom');
    const element = new SearchElement({
      handleSubmit: async () => {
        throw error;
      },
    });

    await expect(element.onSubmit(new Event('submit'))).rejects.toBe(error);

    expect(element.container.classList.contains('pending')).toBe(false);
    expect(element.container.classList.contains('error')).toBe(true);
  });
});

describe('provider http errors', () => {
  test('a non json error response rejects with the status', async () => {
    globalThis.server.use(
      http.get(
        'https://nominatim.openstreetmap.org/search',
        () =>
          new HttpResponse('<html>blocked</html>', {
            status: 418,
            statusText: "I'm a Teapot",
            headers: { 'Content-Type': 'text/html' },
          }),
      ),
    );

    await expect(
      new OpenStreetMapProvider().search({ query: 'paris' }),
    ).rejects.toThrow("Request failed with status 418 I'm a Teapot");
  });

  test('a json error response is still parsed (LocationIQ "no results")', async () => {
    globalThis.server.use(
      http.get('https://locationiq.org/v1/search.php', () =>
        HttpResponse.json({ error: 'Unable to geocode' }, { status: 404 }),
      ),
    );

    await expect(
      new LocationIQProvider({ params: { key: 'x' } }).search({
        query: 'nowhere',
      }),
    ).resolves.toEqual([]);
  });

  test('network errors are passed on', async () => {
    globalThis.server.use(
      http.get('https://nominatim.openstreetmap.org/search', () =>
        HttpResponse.error(),
      ),
    );

    await expect(
      new OpenStreetMapProvider().search({ query: 'paris' }),
    ).rejects.toThrow();
  });
});
