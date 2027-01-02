import AbstractProvider, {
  ProviderParams,
  BoundsTuple,
  EndpointArgument,
  ParseArgument,
  ProviderOptions,
  RequestType,
  SearchResult,
  LatLng,
} from './provider';
import { placesOrError } from '../lib/answers';

export type RequestResult = {
  results: RawResult[];
  query: RawQuery[];
  /** only in an error */
  message?: string;
};

export interface RawResult {
  country: string;
  country_code: string;
  state: string;
  county: string;
  city: string;
  postcode: number;
  suburb: string;
  street: string;
  lon: string;
  lat: string;
  state_code: string;
  formatted: string;
  bbox?: BBox;
}

export interface RawQuery {
  text: string;
  parsed: RawQueryParsed;
}

export type RawQueryParsed = {
  city: string;
  expected_type: string;
};

export type BBox = {
  lon1: string;
  lat1: string;
  lon2: string;
  lat2: string;
};

export type GeoapifyProviderOptions = {
  searchUrl?: string;
  reverseUrl?: string;
} & ProviderOptions;

export default class GeoapifyProvider extends AbstractProvider<
  RequestResult,
  RawResult
> {
  searchUrl: string;
  reverseUrl: string;

  constructor(options: GeoapifyProviderOptions = {}) {
    super(options);

    const host = 'https://api.geoapify.com/v1/geocode';
    this.searchUrl = options.searchUrl || `${host}/search`;
    this.reverseUrl = options.reverseUrl || `${host}/reverse`;
  }

  endpoint({ query, type }: EndpointArgument): string {
    const params: ProviderParams =
      typeof query === 'string' ? { text: query } : { ...query };
    params.format = 'json';

    switch (type) {
      case RequestType.REVERSE:
        return this.getUrl(this.reverseUrl, params);

      default:
        return this.getUrl(this.searchUrl, params);
    }
  }

  reverseParams({ lat, lng }: LatLng): ProviderParams {
    return { lat, lon: lng };
  }

  parse({ data }: ParseArgument<RequestResult>): SearchResult<RawResult>[] {
    const { results } = data;
    const isSinglePlace = !!results && !Array.isArray(results);
    const places = isSinglePlace ? [results as RawResult] : results;

    return placesOrError(places, data.message).map((r) => {
      let bounds = null;
      if (r.bbox) {
        bounds = [
          [parseFloat(r.bbox.lat1), parseFloat(r.bbox.lon1)], // s, w
          [parseFloat(r.bbox.lat2), parseFloat(r.bbox.lon2)], // n, e
        ] as BoundsTuple;
      }
      return {
        x: Number(r.lon),
        y: Number(r.lat),
        label: r.formatted,
        bounds,
        raw: r,
      };
    });
  }
}
