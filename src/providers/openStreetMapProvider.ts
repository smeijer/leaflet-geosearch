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

export type RequestResult = RawResult[];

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

type NominatimError = {
  error: string | { code?: number; message?: string } | null;
};

// what a server can really answer: one place for a reverse lookup, or an error
type NominatimResponse = RawResult[] | RawResult | NominatimError;

const NO_MATCH = 'Unable to geocode';
const INVALID_RESPONSE = 'Invalid Nominatim response';

export type OpenStreetMapProviderOptions = {
  searchUrl?: string;
  reverseUrl?: string;
} & ProviderOptions;

export default class OpenStreetMapProvider extends AbstractProvider<
  RawResult[],
  RawResult
> {
  searchUrl: string;
  reverseUrl: string;

  constructor(options: OpenStreetMapProviderOptions = {}) {
    super(options);

    const host = 'https://nominatim.openstreetmap.org';
    this.searchUrl = options.searchUrl || `${host}/search`;
    this.reverseUrl = options.reverseUrl || `${host}/reverse`;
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

  parse(response: ParseArgument<RequestResult>): SearchResult<RawResult>[] {
    const data = response.data as NominatimResponse;

    if (isError(data)) {
      const { message, code } = readError(data);
      // a reverse lookup with no place nearby. That is an empty result
      if (message === NO_MATCH && (code === undefined || code === 404)) {
        return [];
      }
      // the control shows the error, tries the next provider and caches nothing
      throw new Error(message || INVALID_RESPONSE);
    }

    const records = Array.isArray(data) ? data : [data];
    const results = records
      .map(toResult)
      .filter((result): result is SearchResult<RawResult> => result !== null);

    if (records.length > 0 && results.length === 0) {
      throw new Error(INVALID_RESPONSE);
    }

    return results;
  }
}

function isError(data: NominatimResponse): data is NominatimError {
  return !!data && typeof data === 'object' && 'error' in data;
}

// the error is a text, or an object with a message and a code
function readError({ error }: NominatimError): {
  message: string;
  code?: number;
} {
  const { message, code } =
    typeof error === 'string' ? { message: error } : (error ?? {});

  return { message: typeof message === 'string' ? message.trim() : '', code };
}

// null for a record without a name or a position
function toResult(record: RawResult): SearchResult<RawResult> | null {
  const x = toNumber(record?.lon);
  const y = toNumber(record?.lat);
  const label = record?.display_name;

  if (typeof label !== 'string' || !Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }

  return { x, y, label, bounds: toBounds(record.boundingbox), raw: record };
}

// null for a box that is missing or incomplete
function toBounds(box: unknown): BoundsTuple | null {
  if (!Array.isArray(box) || box.length !== 4) {
    return null;
  }

  const [south, north, west, east] = box.map(toNumber);
  if (![south, north, west, east].every(Number.isFinite)) {
    return null;
  }

  return [
    [south, west],
    [north, east],
  ];
}

// servers send numbers or text. Number() alone turns null, false and '' into 0
function toNumber(value: unknown): number {
  const isText = typeof value === 'string' && value.trim() !== '';
  return typeof value === 'number' || isText ? Number(value) : NaN;
}
