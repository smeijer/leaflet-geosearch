// Compiled by ci:tsc with strict null checks.
import { OpenStreetMapProvider } from '../../src';
import type { RawResult } from '../../src/providers/openStreetMapProvider';

// The standard Nominatim record has a four-string bounding box.
declare const raw: RawResult;
const provider = new OpenStreetMapProvider();
const [parsed] = provider.parse({ data: [raw] });
const south: string = parsed.raw.boundingbox[0];

provider.search({ query: 'Den Haag' }).then(([place]) => {
  const north: string = place.raw.boundingbox[1];
  return [south, north];
});

new OpenStreetMapProvider({ params: { format: 'jsonv2' } })
  .reverse({ lat: 52, lng: 4 })
  .then(([place]) => {
    const box: RawResult['boundingbox'] = place.raw.boundingbox;
    return box;
  });

// A custom endpoint can send numbers and omit the box.
const custom = new OpenStreetMapProvider({ reverseUrl: '/reverse' });
custom.reverse({ lat: 0, lng: 4 }).then(([place]) => {
  const lat: string | number = place.raw.lat;
  const west: string | undefined = place.raw.boundingbox?.[2];
  // @ts-expect-error a custom response need not include a box
  const required: string = place.raw.boundingbox[2];
  return [lat, west, required];
});

const { boundingbox, ...rest } = raw;
provider.parse({
  data: [
    { ...rest, lat: 0, lon: 4 },
    { ...rest, boundingbox },
  ],
});
provider.parse({
  data: { error: { code: 429, message: 'Too many requests' } },
});
