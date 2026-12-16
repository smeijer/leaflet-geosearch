import AbstractProvider, { RequestType, readJson } from './provider';
import type {
  EndpointArgument,
  LatLng,
  ParseArgument,
  ProviderOptions,
  ProviderParams,
  ReverseArgument,
  SearchArgument,
  SearchResult,
} from './provider';
import requestUrl from '../lib/requestUrl';

export interface MapricotRawResult {
  id: string;
  type: string;
  name: string;
  label: string;
  lat: number;
  lon: number;
  source: string;
  [key: string]: unknown;
}

interface Attribution {
  source: string;
  text: string;
  url: string;
}

interface RequestResult {
  results: MapricotRawResult[];
  attribution: Attribution[];
}

export type MapricotProviderOptions = ProviderOptions & {
  apiKey: string;
  /** Use autocomplete for partial queries (the default). */
  autocomplete?: boolean;
};

const host = 'https://api.mapricot.com/geocoding/v1';

export default class MapricotProvider extends AbstractProvider<
  RequestResult,
  MapricotRawResult & { attribution: Attribution[] }
> {
  private apiKey: string;
  private autocomplete: boolean;

  constructor(options: MapricotProviderOptions = { apiKey: '' }) {
    super(options);
    this.apiKey = options.apiKey;
    this.autocomplete = options.autocomplete !== false;
  }

  endpoint({ query, type }: EndpointArgument): string {
    const reverse = type === RequestType.REVERSE;
    const options = this.options.params || {};
    const params: ProviderParams = {};
    // Only documented parameters may be sent; in particular, the key
    // belongs in the Authorization header, not the URL.
    for (const name of reverse
      ? ['limit', 'lang']
      : ['focus', 'country', 'limit', 'lang']) {
      if (options[name] !== undefined) {
        params[name] = options[name];
      }
    }
    if (reverse) {
      const position = query as ProviderParams;
      params.lat = position.lat;
      params.lon = position.lon;
    } else {
      params.q = query as string;
    }
    const path = reverse
      ? 'reverse'
      : this.autocomplete
        ? 'autocomplete'
        : 'search';
    const search = Object.keys(params)
      .map(
        (key) =>
          `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`,
      )
      .join('&');
    return `${host}/${path}?${search}`;
  }

  reverseParams({ lat, lng }: LatLng): ProviderParams {
    return { lat, lon: lng };
  }

  async search({ query, signal }: SearchArgument) {
    if (!query.trim()) {
      return [];
    }
    return this.request(
      this.endpoint({ query, type: RequestType.SEARCH }),
      signal,
    );
  }

  async reverse({ lat, lng, signal }: ReverseArgument) {
    return this.request(
      this.endpoint({
        query: this.reverseParams({ lat, lng }),
        type: RequestType.REVERSE,
      }),
      signal,
    );
  }

  private async request(url: string, signal?: AbortSignal) {
    const response = await fetch(requestUrl(url), {
      headers: { Authorization: `Bearer ${this.apiKey}` },
      signal,
      redirect: 'error',
    });
    const data = await readJson<
      RequestResult & { error?: { message?: string } }
    >(response);
    if (!response.ok) {
      throw new Error(
        data?.error?.message || `Request failed with status ${response.status}`,
      );
    }
    return this.parse({ data });
  }

  parse({
    data,
  }: ParseArgument<RequestResult>): SearchResult<
    MapricotRawResult & { attribution: Attribution[] }
  >[] {
    return (data.results || [])
      .filter(
        (result) =>
          Number.isFinite(result.lat) &&
          Number.isFinite(result.lon) &&
          typeof result.label === 'string',
      )
      .map((result) => ({
        x: result.lon,
        y: result.lat,
        label: result.label,
        bounds: null,
        raw: { ...result, attribution: data.attribution || [] },
      }));
  }
}
