export { default as GeoSearchControl } from './SearchControl';
export { default as SearchControl } from './SearchControl';
export { default as SearchElement } from './SearchElement';

export { default as AMapProvider } from './providers/amapProvider';
export { default as BingProvider } from './providers/bingProvider';
export { default as CivilDefenseMapProvider } from './providers/civilDefenseMapProvider';
export { default as EsriProvider } from './providers/esriProvider';
export { default as GeoApiFrProvider } from './providers/geoApiFrProvider';
export { default as GeoapifyProvider } from './providers/geoapifyProvider';
export { default as GeocodeEarthProvider } from './providers/geocodeEarthProvider';
export { default as GoogleProvider } from './providers/googleProvider';
export { default as LegacyGoogleProvider } from './providers/legacyGoogleProvider';
export { default as HereProvider } from './providers/hereProvider';
export { default as LocationIQProvider } from './providers/locationIQProvider';
export { default as MapBoxProvider } from './providers/mapBoxProvider';
export { default as MapricotProvider } from './providers/mapricotProvider';
export { default as OpenCageProvider } from './providers/openCageProvider';
export { default as OpenGeocodingProvider } from './providers/openGeocodingProvider';
export { default as OpenStreetMapProvider } from './providers/openStreetMapProvider';
export { default as PeliasProvider } from './providers/peliasProvider';
export { default as PdokNlProvider } from './providers/pdokNlProvider';
export { default as PhotonProvider } from './providers/photonProvider';

export { default as JsonProvider } from './providers/provider';

// for custom resultFormat and popupFormat: the parts that come from a
// provider have to be escaped before they go into the html
export { escapeHtml } from './domUtils';

export type {
  SearchControlOptions,
  ProviderChoice,
  ProviderInfo,
  SearchControlLabels,
  SelectedProvider,
} from './SearchControl';

// raw results of the Esri operations, e.g. new EsriProvider<EsriCandidate>()
export type {
  EsriProviderOptions,
  Candidate as EsriCandidate,
  Suggestion as EsriSuggestion,
} from './providers/esriProvider';

export type {
  MapricotProviderOptions,
  MapricotRawResult,
} from './providers/mapricotProvider';
