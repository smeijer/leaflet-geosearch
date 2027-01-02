import type { ProviderParams } from '../providers/provider';

/** a=1&b=2, with every name and value encoded */
export default function encodeParams(params: ProviderParams): string {
  return Object.keys(params)
    .map(
      (key) => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`,
    )
    .join('&');
}
