import AbstractProvider, {
  BoundsTuple,
  ProviderParams,
  EndpointArgument,
  ParseArgument,
  ProviderOptions,
  RequestType,
  SearchResult,
  LatLng,
} from './provider';

export interface RawResult {
  place_id: string;
  licence: string;
  osm_type: string;
  osm_id: number;
  boundingbox: [string, string, string, string];
  lat: string;
  lon: string;
  display_name: string;
  class: string;
  type: string;
  importance: number;
  icon?: string;
}

export type RequestResult = RawResult[];

// Custom Nominatim endpoints can omit the box or return numeric coordinates.
type NominatimPlace = Omit<RawResult, 'boundingbox' | 'lat' | 'lon'> & {
  boundingbox?: RawResult['boundingbox'];
  lat: string | number;
  lon: string | number;
};

export type NominatimResponse =
  | NominatimPlace[]
  | NominatimPlace
  | { error: string | { code?: number; message: string } };

export type OpenStreetMapProviderOptions = {
  searchUrl?: string;
  reverseUrl?: string;
} & ProviderOptions;

// Keep the standard server's raw type for callers that only pass params.
type ResultFor<Options> =
  Extract<keyof Options, 'searchUrl' | 'reverseUrl'> extends never
    ? RawResult
    : NominatimPlace;

export default class OpenStreetMapProvider<
  Options extends OpenStreetMapProviderOptions = ProviderOptions,
> extends AbstractProvider<NominatimResponse, ResultFor<Options>> {
  searchUrl: string;
  reverseUrl: string;

  constructor(options?: OpenStreetMapProviderOptions & Options) {
    super(options);

    const host = 'https://nominatim.openstreetmap.org';
    this.searchUrl = options?.searchUrl || `${host}/search`;
    this.reverseUrl = options?.reverseUrl || `${host}/reverse`;
  }

  endpoint({ query, type }: EndpointArgument): string {
    const params: ProviderParams =
      typeof query === 'string' ? { q: query } : { ...query };

    // json, unless another format (e.g. jsonv2) was asked for
    if (
      params.format === undefined &&
      this.options.params?.format === undefined
    ) {
      params.format = 'json';
    }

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

  parse(
    response: ParseArgument<RawResult | RequestResult>,
  ): SearchResult<RawResult>[];
  parse(
    response: ParseArgument<NominatimResponse>,
  ): SearchResult<NominatimPlace>[];
  parse(
    response: ParseArgument<NominatimResponse>,
  ): SearchResult<NominatimPlace>[] {
    const data = response.data;

    // Nominatim answers a reverse lookup with no place as
    // `{ error: 'Unable to geocode' }`, like LocationIQ does. That is an
    // empty result, not a failure. Any other error (e.g. a 429
    // 'Too many requests') must reject, so the control can fire
    // `geosearch/error`, try the next provider and skip caching it.
    if (
      !Array.isArray(data) &&
      data &&
      typeof data === 'object' &&
      'error' in data
    ) {
      const { error } = data;
      const message = typeof error === 'string' ? error : error?.message;
      const code = typeof error === 'string' ? undefined : error?.code;
      if (
        message === 'Unable to geocode' &&
        (code === undefined || code === 404)
      ) {
        return [];
      }
      throw new Error(
        typeof message === 'string' && message.trim()
          ? message
          : 'Invalid Nominatim response',
      );
    }

    const records = Array.isArray(data) ? data : [data];
    const results: SearchResult<NominatimPlace>[] = [];
    for (const record of records) {
      if (!record || typeof record.display_name !== 'string') {
        continue;
      }

      const x = coordinate(record.lon);
      const y = coordinate(record.lat);
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        continue;
      }

      results.push({
        x,
        y,
        label: record.display_name,
        bounds: parseBounds(record.boundingbox),
        raw: record,
      });
    }

    // Only a genuinely empty list is a cacheable miss.
    if (records.length && !results.length) {
      throw new Error('Invalid Nominatim response');
    }

    return results;
  }
}

// Some proxies send numbers. Reject values like null, false and whitespace
// before Number() can turn them into a valid zero.
function coordinate(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }
  return typeof value === 'string' && value.trim() ? Number(value) : NaN;
}

function parseBounds(box: unknown): BoundsTuple | null {
  if (!Array.isArray(box) || box.length !== 4) {
    return null;
  }
  const [south, north, west, east] = box.map(coordinate);
  if (![south, north, west, east].every(Number.isFinite)) {
    return null;
  }
  return [
    [south, west],
    [north, east],
  ];
}
