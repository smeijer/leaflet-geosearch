export { default as AMapProvider } from './amapProvider';
export { default as BingProvider } from './bingProvider';
export { default as CivilDefenseMapProvider } from './civilDefenseMapProvider';
export { default as EsriProvider } from './esriProvider';
export { default as GeoApiFrProvider } from './geoApiFrProvider';
export { default as GeoapifyProvider } from './geoapifyProvider';
export { default as GeocodeEarthProvider } from './geocodeEarthProvider';
export { default as GoogleProvider } from './googleProvider';
export { default as LegacyGoogleProvider } from './legacyGoogleProvider';
export { default as HereProvider } from './hereProvider';
export { default as LocationIQProvider } from './locationIQProvider';
export { default as MapBoxProvider } from './mapBoxProvider';
export { default as MapricotProvider } from './mapricotProvider';
export { default as OpenCageProvider } from './openCageProvider';
export { default as OpenGeocodingProvider } from './openGeocodingProvider';
export { default as OpenStreetMapProvider } from './openStreetMapProvider';
export { default as PdokNlProvider } from './pdokNlProvider';
export { default as PeliasProvider } from './peliasProvider';
export { default as PhotonProvider } from './photonProvider';

export { default as Provider } from './provider';
export { default as JsonProvider } from './provider';

// for custom formatters: escape what comes from a provider before it goes
// into html
export { escapeHtml } from '../domUtils';

export type {
  EsriProviderOptions,
  Candidate as EsriCandidate,
  Suggestion as EsriSuggestion,
} from './esriProvider';
