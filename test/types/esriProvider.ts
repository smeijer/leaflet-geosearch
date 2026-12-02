// compiled by `npm run ci:tsc`, never run. a type error here fails CI
import {
  EsriProvider,
  type EsriCandidate,
  type EsriProviderOptions,
  type EsriSuggestion,
} from '../../src';

// the default keeps the raw results of find, code that reads them still works
const find = new EsriProvider();
find.search({ query: 'Den Haag' }).then(([result]) => {
  const x: number = result.raw.feature.geometry.x;
  const name: string = result.raw.name;
  return [x, name];
});

// findAddressCandidates, with the type of its raw results
const options: EsriProviderOptions = { operation: 'findAddressCandidates' };
const candidates = new EsriProvider<EsriCandidate>(options);
candidates.search({ query: 'Den Haag' }).then(([result]) => {
  const address: string = result.raw.address;
  return address;
});

// suggestions while typing, a picked one is looked up as a candidate
const suggest = new EsriProvider<EsriSuggestion | EsriCandidate>({
  suggest: true,
  params: { token: 'key' },
});
suggest
  .search({ query: 'Den' })
  .then(([picked]) => suggest.search({ query: picked.label, data: picked }));

// @ts-expect-error not an operation
new EsriProvider({ operation: 'geocode' });
