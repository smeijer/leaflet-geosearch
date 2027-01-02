import AbstractProvider, {
  EndpointArgument,
  ParseArgument,
  ProviderOptions,
  SearchResult,
} from './provider';
import { placesOrError } from '../lib/answers';
import bboxToBounds from '../lib/bboxToBounds';

export type RequestResult = {
  features: RawResult[];
  /** only in an error */
  message?: string;
};
export interface RawResult {
  center: [string, string];
  text: string;
  place_name: string;
  bbox: [string, string, string, string];
}

export type MapBoxProviderOptions = {
  searchUrl?: string;
  reverseUrl?: string;
} & ProviderOptions;

export default class MapBoxProvider extends AbstractProvider<
  RequestResult,
  RawResult
> {
  searchUrl: string;

  constructor(options: MapBoxProviderOptions = {}) {
    super(options);

    const host = 'https://a.tiles.mapbox.com';
    this.searchUrl = options.searchUrl || `${host}/v4/geocode/mapbox.places/`;
  }

  endpoint({ query }: EndpointArgument): string {
    // the text is part of the path, encoded so it can't add parameters or
    // change the path
    const text = encodeURIComponent(String(query));
    return this.getUrl(`${this.searchUrl}${text}.json`);
  }

  parse({ data }: ParseArgument<RequestResult>): SearchResult<RawResult>[] {
    return placesOrError(data.features, data.message).map((r) => ({
      x: Number(r.center[0]),
      y: Number(r.center[1]),
      label: r.place_name ? r.place_name : r.text,
      bounds: bboxToBounds(r.bbox),
      raw: r,
    }));
  }
}
