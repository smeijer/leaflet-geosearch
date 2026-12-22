> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# Esri Provider

For more options and configurations, see the [ArcGIS developer docs][1].



```js
import { EsriProvider } from 'leaflet-geosearch';

const provider = new EsriProvider();

// add to leaflet
import { GeoSearchControl } from 'leaflet-geosearch';

map.addControl(
  new GeoSearchControl({
    provider,
    style: 'bar',
  }),
);
```

The provider asks for up to 5 locations. Pass `maxLocations` in `params` to change that:

```js
const provider = new EsriProvider({ params: { maxLocations: 10 } });
```

## findAddressCandidates

By default the provider uses the `find` operation. Esri has deprecated it in favor of `findAddressCandidates`. Both still work without a key. To use `findAddressCandidates`, set `operation`:

```js
const provider = new EsriProvider({ operation: 'findAddressCandidates' });
```

The `x`, `y`, `label` and `bounds` of a result are the same, but `raw` is the candidate as ArcGIS returns it (`address`, `location`, `score`, `attributes`, `extent`), not the `find` location. Parameters of the operation, like `outFields` or `sourceCountry`, go in `params`. In TypeScript, name the raw type:

```ts
import { EsriProvider, type EsriCandidate } from 'leaflet-geosearch';

const provider = new EsriProvider<EsriCandidate>({
  operation: 'findAddressCandidates',
});
```

## Suggestions while typing

With `suggest: true`, the suggestions in the list come from the `suggest` operation, which is made for search as you type and also finds partial words. A suggestion has no coordinates yet. The picked one is looked up with `findAddressCandidates` and its `magicKey`, so a search costs one extra request when it's picked, not one per key press. Enter on typed text looks up the first suggestion.



```js
const provider = new EsriProvider({
  suggest: true,
  params: { countryCode: 'NLD' }, // suggest only places in the Netherlands
});
```

`params` go to every request, the suggestions and the lookup. ArcGIS ignores the ones an operation doesn't know. While typing, `raw` is the suggestion (`text`, `magicKey`, `isCollection`), after the lookup it's the candidate. In TypeScript that is `EsriProvider<EsriSuggestion | EsriCandidate>`.

## API key

Without a key the provider uses the free `geocode.arcgis.com` service. With an [ArcGIS API key][2], pass it as `token`. ArcGIS asks for authenticated requests to go to `geocode-api.arcgis.com`, so the provider sends them there:

```js
const provider = new EsriProvider({ params: { token: '__YOUR_ARCGIS_KEY__' } });
```

This works the same with `operation` and `suggest`. ArcGIS answers an invalid token with an error, which the control reports with `geosearch/error`.

[1]: https://developers.arcgis.com/rest/geocode/api-reference/overview-world-geocoding-service.htm

[2]: https://developers.arcgis.com/documentation/security-and-authentication/api-key-authentication/
