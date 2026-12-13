import type { TerrainGridInfo } from '../types/ibb';

export const LAT0 = 13.976;
export const LON0 = 44.171;
export const SEARCH_RADIUS_M = 2400;
export const TILE_ZOOM = 13;
export const TILE_GRID_COUNT = 4; // 4x4 grid covers Ibb, Ba'dan, Jabal Rabbi, and Jibla cleanly
export const TILE_PIXELS = 256;
export const GRID_SIZE = TILE_PIXELS * TILE_GRID_COUNT;

export const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
export const KY = 110540;

export function latLonToWorld(lat: number, lon: number): [number, number] {
  return [(lon - LON0) * KX || 0, -(lat - LAT0) * KY || 0];
}

export function worldToLatLon(x: number, z: number): { lat: number; lon: number } {
  return {
    lat: LAT0 - z / KY || 0,
    lon: LON0 + x / KX || 0,
  };
}

export function lonToTileX(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * 2 ** zoom;
}

export function latToTileY(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    2 ** zoom
  );
}

export function tileXToLon(tileX: number, zoom: number): number {
  return (tileX / 2 ** zoom) * 360 - 180;
}

export function tileYToLat(tileY: number, zoom: number): number {
  return (
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * tileY) / 2 ** zoom))) * 180) /
    Math.PI
  );
}

export function decodeTerrariumPixel(r: number, g: number, b: number): number {
  return r * 256 + g + b / 256 - 32768;
}

export interface TileGridBounds {
  tx0: number;
  ty0: number;
  xMin: number;
  xMax: number;
  zNorth: number;
  zSouth: number;
}

export function computeTileGridBounds(
  latCenter = LAT0,
  lonCenter = LON0,
  zoom = TILE_ZOOM,
  gridCount = TILE_GRID_COUNT,
): TileGridBounds {
  const tx0 = Math.floor(lonToTileX(lonCenter, zoom)) - 1;
  const ty0 = Math.floor(latToTileY(latCenter, zoom)) - 1;
  const [xMin] = latLonToWorld(latCenter, tileXToLon(tx0, zoom));
  const [xMax] = latLonToWorld(latCenter, tileXToLon(tx0 + gridCount, zoom));
  const [, zNorth] = latLonToWorld(tileYToLat(ty0, zoom), lonCenter);
  const [, zSouth] = latLonToWorld(tileYToLat(ty0 + gridCount, zoom), lonCenter);
  return { tx0, ty0, xMin, xMax, zNorth, zSouth };
}

export function sampleElevationGrid(
  heights: Float32Array,
  size: number,
  xMin: number,
  xMax: number,
  zNorth: number,
  zSouth: number,
  x: number,
  z: number,
): number {
  const spanX = xMax - xMin || 1;
  const spanZ = zSouth - zNorth || 1;
  const px = Math.min(
    size - 1.001,
    Math.max(0, ((x - xMin) / spanX) * (size - 1)),
  );
  const py = Math.min(
    size - 1.001,
    Math.max(0, ((z - zNorth) / spanZ) * (size - 1)),
  );
  const i = px | 0;
  const j = py | 0;
  const fx = px - i;
  const fy = py - j;

  const h00 = heights[j * size + i];
  const h10 = heights[j * size + i + 1];
  const h01 = heights[(j + 1) * size + i];
  const h11 = heights[(j + 1) * size + i + 1];

  return (h00 * (1 - fx) + h10 * fx) * (1 - fy) + (h01 * (1 - fx) + h11 * fx) * fy;
}

export function elevationToWorldY(
  meters: number,
  baseElevation: number,
  exaggeration: number,
): number {
  return (meters - baseElevation) * exaggeration;
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Deterministic highland terrain synthesis for Ibb & Jibla when offline or loading.
 * Models Old Ibb plateau (~2020m), Jabal Ba'dan massif to the east (~2850m),
 * Jabal Rabbi ridge to the northwest (~2350m), and the terraced valley sloping toward Jibla (~1830m).
 */
export function generateProceduralIbbTerrain(
  size = 256,
  bounds = computeTileGridBounds(),
): TerrainGridInfo {
  const heights = new Float32Array(size * size);
  const { xMin, xMax, zNorth, zSouth } = bounds;
  const spanX = xMax - xMin;
  const spanZ = zSouth - zNorth;

  for (let j = 0; j < size; j++) {
    const z = zNorth + (j / (size - 1)) * spanZ;
    for (let i = 0; i < size; i++) {
      const x = xMin + (i / (size - 1)) * spanX;

      // Base valley gradient descending toward southwest (Jibla direction)
      let elev = 2020 - z * 0.025 + x * 0.015;

      // Jabal Ba'dan ridge to the east
      const dxBadan = (x - 3600) / 2600;
      const dzBadan = (z - 450) / 3600;
      elev += 820 * Math.exp(-(dxBadan * dxBadan + dzBadan * dzBadan));

      // Jabal Rabbi northwest peak
      const dxRabbi = (x + 1150) / 1450;
      const dzRabbi = (z + 1550) / 1500;
      elev += 340 * Math.exp(-(dxRabbi * dxRabbi + dzRabbi * dzRabbi));

      // Northern Sumarah foothills
      const dxNorth = (x - 500) / 4800;
      const dzNorth = (z + 4500) / 2100;
      elev += 480 * Math.exp(-(dxNorth * dxNorth + dzNorth * dzNorth));

      // Old Ibb historic hillock mound at origin
      const dxOld = x / 520;
      const dzOld = z / 480;
      elev += 45 * Math.exp(-(dxOld * dxOld + dzOld * dzOld));

      // Natural terraced ridges & wadi undulations
      elev +=
        38 * Math.sin(x * 0.0014 + z * 0.0009) +
        22 * Math.cos(x * 0.0029 - z * 0.0021) +
        9 * Math.sin(x * 0.0068 + z * 0.0054);

      heights[j * size + i] = elev;
    }
  }

  const baseElevation = sampleElevationGrid(
    heights,
    size,
    xMin,
    xMax,
    zNorth,
    zSouth,
    0,
    0,
  );

  return {
    size,
    xMin,
    xMax,
    zNorth,
    zSouth,
    baseElevation,
    heights,
    isFallback: true,
    satelliteCanvas: null,
  };
}
