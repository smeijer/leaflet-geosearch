// Compiled by ci:tsc with strict null checks. The types are the same with a
// custom url, in the options or in a variable, so existing code keeps compiling.
import { OpenStreetMapProvider } from '../../src';
import type {
  OpenStreetMapProviderOptions,
  RawResult,
} from '../../src/providers/openStreetMapProvider';
import type {
  OpenStreetMapProviderOptions as CivilDefenseMapOptions,
  RawResult as CivilDefenseMapResult,
  RequestResult as CivilDefenseMapAnswer,
} from '../../src/providers/civilDefenseMapProvider';
import type { SearchResult } from '../../src/providers/provider';

const options: OpenStreetMapProviderOptions = { searchUrl: '/search' };

const providers: OpenStreetMapProvider[] = [
  new OpenStreetMapProvider(),
  new OpenStreetMapProvider({ params: { format: 'jsonv2' } }),
  new OpenStreetMapProvider({ searchUrl: '/search' }),
  new OpenStreetMapProvider({ reverseUrl: '/reverse' }),
  new OpenStreetMapProvider(options),
];

for (const provider of providers) {
  provider.search({ query: 'Den Haag' }).then(([place]) => {
    const south: string = place.raw.boundingbox[0];
    return south;
  });
  provider.reverse({ lat: 52, lng: 4 }).then(([place]) => place.raw.lon.trim());
}

declare const raw: RawResult;
const parsed: SearchResult<RawResult>[] = providers[0].parse({ data: [raw] });

// the box can be missing, so bounds has to be checked
// @ts-expect-error bounds can be null
export const corner = parsed[0].bounds[0];

// CivilDefenseMap uses the OpenStreetMap provider, its module exports the same types
export const civilDefenseMapOptions: CivilDefenseMapOptions = options;
export const civilDefenseMapAnswer: CivilDefenseMapAnswer = [raw];
export const civilDefenseMapResult: CivilDefenseMapResult = raw;
