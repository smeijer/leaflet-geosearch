import OpenStreetMapProvider, {
  OpenStreetMapProviderOptions,
} from './openStreetMapProvider';

// LocationIQ runs Nominatim, its answers and errors have the same format
export default class LocationIQProvider extends OpenStreetMapProvider {
  constructor(options: OpenStreetMapProviderOptions) {
    super({
      ...options,
      searchUrl: `https://locationiq.org/v1/search.php`,
      reverseUrl: `https://locationiq.org/v1/reverse.php`,
    });
  }
}
