import OpenStreetMapProvider, {
  OpenStreetMapProviderOptions,
} from './openStreetMapProvider';

export type {
  OpenStreetMapProviderOptions,
  RawResult,
  RequestResult,
} from './openStreetMapProvider';

const host = 'https://civildefense.fit.vutbr.cz';

// Not a Nominatim server, but /search answers in the same format
export default class CivilDefenseMapProvider extends OpenStreetMapProvider {
  constructor(options: OpenStreetMapProviderOptions = {}) {
    super({
      ...options,
      searchUrl: options.searchUrl || `${host}/search`,
      reverseUrl: options.reverseUrl || `${host}/reverse`,
    });
  }
}
