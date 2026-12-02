import AbstractProvider, {
  ProviderParams,
  ProviderOptions,
  EndpointArgument,
  ParseArgument,
  SearchArgument,
  SearchResult,
  readJson,
} from './provider';
import requestUrl from '../lib/requestUrl';

interface Extent {
  xmin: number;
  ymin: number;
  xmax: number;
  ymax: number;
}

export interface RequestResult {
  spatialReference: { wkid: number; latestWkid: number };
  locations: RawResult[];
}

/** a location from `find`, the default operation */
export interface RawResult {
  name: string;
  extent: Extent;
  feature: {
    geometry: { x: number; y: number };
    attributes: { Score: number; Addr_Type: string };
  };
}

/** a location from `findAddressCandidates` */
export interface Candidate {
  address: string;
  location: { x: number; y: number };
  score: number;
  attributes: { [key: string]: unknown };
  extent?: Extent;
}

/** a suggestion from `suggest`, without coordinates */
export interface Suggestion {
  text: string;
  magicKey: string;
  isCollection: boolean;
}

export type EsriRawResult = RawResult | Candidate | Suggestion;

export type EsriRequestResult =
  | RequestResult
  | { candidates: Candidate[] }
  | { suggestions: Suggestion[] }
  | { error: { code: number; message: string } };

export type EsriProviderOptions = {
  /**
   * the geocoding operation. `find` (the default) is deprecated by Esri,
   * `findAddressCandidates` replaces it. The raw results differ, see Candidate
   */
  operation?: 'find' | 'findAddressCandidates';
  /**
   * suggestions while typing come from `suggest`. They have no coordinates,
   * a picked one is looked up with `findAddressCandidates`
   */
  suggest?: boolean;
} & ProviderOptions;

const anonymousHost = 'https://geocode.arcgis.com';
// ArcGIS wants requests with a token (an API key) on this host
const authenticatedHost = 'https://geocode-api.arcgis.com';
const servicePath = '/arcgis/rest/services/World/GeocodeServer';

/**
 * The raw results are the `find` locations by default. With another operation
 * or with suggest, name their type: `new EsriProvider<Candidate>(...)`
 */
export default class EsriProvider<
  TRawResult extends EsriRawResult = RawResult,
> extends AbstractProvider<EsriRequestResult, TRawResult> {
  searchUrl: string;
  operation: 'find' | 'findAddressCandidates';
  suggest: boolean;

  constructor(options: EsriProviderOptions = {}) {
    super(options);
    this.operation = options.operation || 'find';
    this.suggest = !!options.suggest;
    this.searchUrl = `${anonymousHost}${servicePath}/${this.operation}`;
  }

  endpoint({ query }: EndpointArgument): string {
    const text = this.operation === 'find' ? 'text' : 'SingleLine';
    const params: ProviderParams =
      typeof query === 'string' ? { [text]: query } : { ...query };
    params.f = 'json';

    // find returns a single location unless it is asked for more
    if (
      params.maxLocations === undefined &&
      this.options.params?.maxLocations === undefined
    ) {
      params.maxLocations = 5;
    }

    return this.getUrl(this.url(this.searchUrl, params), params);
  }

  /**
   * With suggest, typed text gets suggestions and a picked one comes back as
   * data. It is looked up by its magicKey, which counts as a geocode
   */
  async search({
    query,
    data,
    signal,
  }: SearchArgument & { data?: SearchResult<EsriRawResult> }): Promise<
    SearchResult<TRawResult>[]
  > {
    const picked = data && !Number.isFinite(data.x) && data.raw;
    let url: string;

    if (picked && 'magicKey' in picked) {
      const params = {
        SingleLine: picked.text,
        magicKey: picked.magicKey,
        f: 'json',
        maxLocations: 1,
      };
      url = this.getUrl(
        this.url(this.operationUrl('findAddressCandidates'), params),
        params,
      );
    } else if (this.suggest && typeof query === 'string') {
      const params = { text: query, f: 'json' };
      url = this.getUrl(this.url(this.operationUrl('suggest'), params), params);
    } else {
      url = this.endpoint({ query });
    }

    const response = await fetch(requestUrl(url), { signal });
    return this.parse({ data: await readJson<EsriRequestResult>(response) });
  }

  parse({
    data,
  }: ParseArgument<EsriRequestResult>): SearchResult<TRawResult>[] {
    // ArcGIS answers errors, like an invalid token, with status 200
    if ('error' in data) {
      throw new Error(data.error.message || `ArcGIS error ${data.error.code}`);
    }

    if ('suggestions' in data) {
      return data.suggestions.map((s) => ({
        x: NaN,
        y: NaN,
        label: s.text,
        bounds: null,
        raw: s as TRawResult,
      }));
    }

    if ('candidates' in data) {
      return data.candidates.map((c) => ({
        x: c.location.x,
        y: c.location.y,
        label: c.address,
        bounds: c.extent ? toBounds(c.extent) : null,
        raw: c as TRawResult,
      }));
    }

    return data.locations.map((r) => ({
      x: r.feature.geometry.x,
      y: r.feature.geometry.y,
      label: r.name,
      bounds: toBounds(r.extent),
      raw: r as TRawResult,
    }));
  }

  /** the url of another operation of the same service as searchUrl */
  operationUrl(operation: string): string {
    return this.searchUrl.replace(/\/[^/?]*$/, `/${operation}`);
  }

  /** requests with a token go to the authenticated host */
  url(url: string, params: ProviderParams): string {
    const token = params.token ?? this.options.params?.token;
    return token && url.indexOf(`${anonymousHost}${servicePath}/`) === 0
      ? authenticatedHost + url.slice(anonymousHost.length)
      : url;
  }
}

function toBounds(extent: Extent): [[number, number], [number, number]] {
  return [
    [extent.ymin, extent.xmin], // s, w
    [extent.ymax, extent.xmax], // n, e
  ];
}
