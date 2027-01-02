import type { BoundsTuple } from '../providers/provider';

/** the bounds of a GeoJSON bbox, [west, south, east, north] */
export default function bboxToBounds(bbox: unknown): BoundsTuple | null {
  if (!Array.isArray(bbox) || bbox.length !== 4) {
    return null;
  }

  const [west, south, east, north] = bbox.map(Number);
  return [
    [south, west],
    [north, east],
  ];
}
