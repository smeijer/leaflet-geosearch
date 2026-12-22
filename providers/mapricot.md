> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# Mapricot Provider

[Mapricot](https://mapricot.com) provides address and place search, autocomplete, and reverse geocoding on open data. [Create an API key](https://mapricot.com/docs/api-keys/) with the Geocoding product. For a web page, use a browser key restricted to your site's origins; never embed a server key in client code. The key is sent in the Authorization header, not the URL.



```js
import { GeoSearchControl, MapricotProvider } from 'leaflet-geosearch';

const provider = new MapricotProvider({
  apiKey: '__YOUR_MAPRICOT_BROWSER_KEY__',
});

map.addControl(new GeoSearchControl({ provider, style: 'bar' }));
```

By default, searches use the autocomplete endpoint, which returns coordinates with each suggestion. Set `autocomplete: false` to use the forward search endpoint instead. Reverse geocoding is supported through `provider.reverse({ lat, lng })`. Completed requests, including autocomplete, count towards your API allowance.

## Optional parameters

```js
const provider = new MapricotProvider({
  apiKey: '__YOUR_MAPRICOT_BROWSER_KEY__',
  params: {
    country: 'US,CA',
    limit: 5,
    focus: '45.52,-122.68',
    lang: 'en',
  },
});
```

`country` and `focus` apply to text searches only; `limit` and `lang` also apply to reverse geocoding. See the [geocoding API documentation](https://mapricot.com/docs/geocoding/) for supported parameters.

Each result preserves the API's original result fields and response-level data credits in `raw.attribution`. When displaying results, give the required [data attribution](https://mapricot.com/docs/attribution/). The demo uses OpenStreetMap tiles; geocoding data may come from additional sources as listed on that attribution page.
