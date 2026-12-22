> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# GeoApiFr Provider

For more options and configurations, see the [Geo Api FR][1].



```js
import { GeoApiFrProvider } from 'leaflet-geosearch';

const provider = new GeoApiFrProvider();

// add to leaflet
import { GeoSearchControl } from 'leaflet-geosearch';

map.addControl(
  new GeoSearchControl({
    provider,
    style: 'bar',
  }),
);
```

## Optional parameters

Geo Api FR supports a number of [optional parameters][2]. As the api requires those parameters to be added to the url, they can be added to the `params` key of the provider.

All options defined next to the `params` key, would have been added to the request body.

```js
const provider = new GeoApiFrProvider({
  searchUrl: 'https://data.geopf.fr/geocodage/search',
  reverseUrl: 'https://data.geopf.fr/geocodage/reverse',
  params: {
    type: 'municipality', // limit search results to city
    autocomplete: 1, // Use in autocomplete mode (search in prefix mode)
    lat: 0, // Latitude in degree
    lon: 0, // Longitude in degree
  },
});
```

[1]: https://geoservices.ign.fr/documentation/services/services-geoplateforme/geocodage

[2]: https://data.geopf.fr/geocodage/openapi
