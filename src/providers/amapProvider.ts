import AbstractProvider, {
  ProviderParams,
  EndpointArgument,
  ParseArgument,
  SearchResult,
} from './provider';
import { answerError } from '../lib/answers';

export type RequestResult = {
  status: number;
  count: number;
  info: string;
  infocode?: string;
  geocodes: RawResult[];
};

export interface RawResult {
  formatted_address: string;
  country: string;
  province: string;
  city: string;
  citycode: string;
  district: string;
  number: string;
  adcode: string;
  location: string;
  level: string;
}

export default class AMapProvider extends AbstractProvider<
  RequestResult,
  RawResult
> {
  searchUrl = 'https://restapi.amap.com/v3/geocode/geo';

  endpoint({ query }: EndpointArgument): string {
    const params: ProviderParams =
      typeof query === 'string' ? { address: query } : { ...query };
    params.output = 'JSON';

    return this.getUrl(this.searchUrl, params);
  }

  parse({ data }: ParseArgument<RequestResult>): SearchResult<RawResult>[] {
    // status 0 is an error, like an invalid key. The codes that start with 3
    // are also the answer to an address AMap can't find
    if (String(data.status) === '0' && !data.infocode?.startsWith('3')) {
      throw answerError(data.info);
    }

    return (data.geocodes ?? []).map((r) => ({
      x: Number(r.location.substring(0, r.location.indexOf(','))),
      y: Number(r.location.substring(r.location.indexOf(',') + 1)),
      label: r.formatted_address,
      bounds: null,
      raw: r,
    }));
  }
}
