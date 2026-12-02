// the public Nominatim server doesn't allow search as you type (#430)

// the warning shows once per page, so every test loads a fresh module
async function load() {
  vi.resetModules();
  const { default: SearchControl } = await import('../SearchControl');
  const providers = await import('../providers/index');
  return { SearchControl, ...providers };
}

let warn;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
});

const nominatimWarnings = () =>
  warn.mock.calls.filter(([message]) => /public Nominatim/.test(message));

describe('search as you type on the public Nominatim server', () => {
  test('warns once, with autoComplete on (the default)', async () => {
    const { SearchControl, OpenStreetMapProvider } = await load();

    new SearchControl({ provider: new OpenStreetMapProvider() });
    new SearchControl({ provider: new OpenStreetMapProvider() });

    expect(nominatimWarnings()).toHaveLength(1);
    const [[message]] = nominatimWarnings();
    expect(message).toContain('autoComplete: false');
    expect(message).toContain('PhotonProvider');
    expect(message).toContain(
      'https://operations.osmfoundation.org/policies/nominatim/',
    );
  });

  test('warns when one of several providers uses it', async () => {
    const { SearchControl, OpenStreetMapProvider, PhotonProvider } =
      await load();

    new SearchControl({
      providers: [
        { label: 'Photon', provider: new PhotonProvider() },
        { label: 'OSM', provider: new OpenStreetMapProvider() },
      ],
    });

    expect(nominatimWarnings()).toHaveLength(1);
  });

  test('does not warn with autoComplete off', async () => {
    const { SearchControl, OpenStreetMapProvider } = await load();

    new SearchControl({
      provider: new OpenStreetMapProvider(),
      autoComplete: false,
      showResultListOnSubmit: true,
    });

    expect(nominatimWarnings()).toHaveLength(0);
  });

  test('does not warn for an own Nominatim server or other providers', async () => {
    const { SearchControl, OpenStreetMapProvider, PhotonProvider } =
      await load();

    new SearchControl({
      provider: new OpenStreetMapProvider({
        searchUrl: 'https://nominatim.example.com/search',
      }),
    });
    new SearchControl({ provider: new PhotonProvider() });

    expect(nominatimWarnings()).toHaveLength(0);
  });

  test('only warns, the control still searches as you type', async () => {
    const { SearchControl, OpenStreetMapProvider } = await load();

    const control = new SearchControl({
      provider: new OpenStreetMapProvider(),
    });

    expect(control.options.autoComplete).toBe(true);
  });
});
