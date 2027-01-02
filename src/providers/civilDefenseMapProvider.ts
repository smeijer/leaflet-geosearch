import OpenStreetMapProvider, {
  OpenStreetMapProviderOptions,
} from './openStreetMapProvider';

export type {
  OpenStreetMapProviderOptions,
  RawResult,
  RequestResult,
} from './openStreetMapProvider';

const host = 'https://civildefense.fit.vutbr.cz';

// CivilDefenseMap runs Nominatim, its answers and errors have the same format
export default class CivilDefenseMapProvider extends OpenStreetMapProvider {
  constructor(options: OpenStreetMapProviderOptions = {}) {
    super({
      ...options,
      searchUrl: options.searchUrl || `${host}/search`,
      reverseUrl: options.reverseUrl || `${host}/reverse`,
    });
  }
}
