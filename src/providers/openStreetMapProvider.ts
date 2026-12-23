import AbstractProvider, {
  ProviderParams,
  EndpointArgument,
  ParseArgument,
  ProviderOptions,
  RequestType,
  SearchResult,
  LatLng,
} from './provider';

export type RequestResult = RawResult[];
export type NominatimResponse =
  | RawResult[]
  | RawResult
  | { error: string | { code?: number; message: string } };

export interface RawResult {
  place_id: string;
  licence: string;
  osm_type: string;
  osm_id: number;
  boundingbox?: [string, string, string, string];
  lat: string;
  lon: string;
  display_name: string;
  class: string;
  type: string;
  importance: number;
  icon?: string;
}

export type OpenStreetMapProviderOptions = {
  searchUrl?: string;
  reverseUrl?: string;
} & ProviderOptions;

export default class OpenStreetMapProvider extends AbstractProvider<
  NominatimResponse,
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

  parse(response: ParseArgument<NominatimResponse>): SearchResult<RawResult>[] {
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
      const message =
        typeof data.error === 'string'
          ? data.error
          : typeof data.error?.message === 'string'
            ? data.error.message
            : 'Invalid Nominatim response';
      if (message === 'Unable to geocode') {
        return [];
      }
      throw new Error(message);
    }

    const records = Array.isArray(data) ? data : [data as RawResult];
    if (
      records.some(
        (r) =>
          !r ||
          typeof r !== 'object' ||
          typeof r.lat !== 'string' ||
          r.lat.trim() === '' ||
          !Number.isFinite(Number(r.lat)) ||
          typeof r.lon !== 'string' ||
          r.lon.trim() === '' ||
          !Number.isFinite(Number(r.lon)) ||
          typeof r.display_name !== 'string',
      )
    ) {
      throw new Error('Invalid Nominatim response');
    }

    return records.map((r) => ({
      x: Number(r.lon),
      y: Number(r.lat),
      label: r.display_name,
      bounds: r.boundingbox
        ? [
            [parseFloat(r.boundingbox[0]), parseFloat(r.boundingbox[2])], // s, w
            [parseFloat(r.boundingbox[1]), parseFloat(r.boundingbox[3])], // n, e
          ]
        : null,
      raw: r,
    }));
  }
}
