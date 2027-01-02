> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# OpenStreetMap Provider

For more options and configurations, see the [OpenStreetMap Nominatim wiki][1].



```js
import { OpenStreetMapProvider } from 'leaflet-geosearch';

const provider = new OpenStreetMapProvider();

// add to leaflet
import { GeoSearchControl } from 'leaflet-geosearch';

map.addControl(
  new GeoSearchControl({
    provider,
    style: 'bar',
  }),
);
```

## Usage policy

The public Nominatim server (`nominatim.openstreetmap.org`) is free, but it has a [usage policy][3]. The short version:

- your app must be identifiable. Browsers send a referer, which is enough. Where that is missing (e.g. in an app built with Electron), add the `email` parameter.
- search-as-you-type is not allowed on the public server, and it doesn't work well anyway, because Nominatim can't search partial words. Turn off `autoComplete` on the control, or run your own Nominatim, or use another provider for autocomplete.
- keep the number of requests low. The control can help with `minQueryLength`, `autoCompleteDelay` and `cacheSize`.

When a control uses the public server with `autoComplete` on (the default), it logs a warning in the browser console, once per page. Nothing else changes, the control still searches as you type. The warning goes away with `autoComplete: false`, with your own Nominatim server (`searchUrl`), or with another provider like [Photon](/providers/photon.md).

The `email` parameter is not a login and doesn't give you more requests. It lets the Nominatim admins tell your (small) traffic apart from scrapers they need to block.

```js
const provider = new OpenStreetMapProvider({
  params: {
    email: 'john@example.com', // identifies your app to the Nominatim admins
  },
});

map.addControl(
  new GeoSearchControl({
    provider,
    autoComplete: false, // search-as-you-type is not allowed on nominatim.openstreetmap.org
  }),
);
```

## Empty results and missing bounds

A reverse lookup for a position with no place nearby (for example in the
middle of an ocean) resolves to an empty list, `[]`, rather than rejecting:
Nominatim answers those with an `Unable to geocode` error, which the provider
treats as "no match". Other errors, such as a rate-limit response, still
reject with the provider's error message.

The provider accepts coordinates as numbers or numeric strings. A search
keeps valid places in their original order and skips malformed records.
If a non-empty response has no usable places, the request rejects so the
control can try another provider and avoid caching a failed search.

Check `bounds` before fitting the map. It is `null` when the bounding box
is missing or invalid. The provider leaves `raw` unchanged. Its TypeScript
type describes the standard Nominatim answer. If your own server leaves
fields out, check them before you use them.

## Optional parameters

OpenStreetMap Nominatim supports a number of [optional parameters][2]. As the api requires those parameters to be added to the url, they can be added to the `params` key of the provider.

All options defined next to the `params` key, would have been added to the request body.

```js
const provider = new OpenStreetMapProvider({
  params: {
    'accept-language': 'nl', // render results in Dutch
    countrycodes: 'nl', // limit search results to the Netherlands
    addressdetails: 1, // include additional address detail parts
    format: 'jsonv2', // the default is json
  },
});
```

## Limiting the results to an area

Nominatim can leave out results outside an area. With `countrycodes` it only searches the given countries ([ISO 3166-1 alpha-2][4] codes). With `viewbox` and `bounded: 1` it only searches inside a box, given as `west,north,east,south` (longitude, latitude):



```js
// the United States and Canada
const countries = new OpenStreetMapProvider({
  params: { countrycodes: 'us,ca' },
});

// a box around the contiguous United States
const box = new OpenStreetMapProvider({
  params: { viewbox: '-125,49,-66,24', bounded: 1 },
});
```

Without `bounded`, the `viewbox` only puts the results inside the box first. Other providers have their own parameters for this, like `bbox` for [Photon](/providers/photon.md) or `boundary.rect` for [Pelias](/providers/pelias.md), see the page of each provider.

[1]: http://wiki.openstreetmap.org/wiki/Nominatim

[2]: https://nominatim.org/release-docs/develop/api/Search/#parameters

[3]: https://operations.osmfoundation.org/policies/nominatim

[4]: https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2
