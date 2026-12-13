import {
  GRID_SIZE,
  LAT0,
  LON0,
  SEARCH_RADIUS_M,
  TILE_GRID_COUNT,
  TILE_PIXELS,
  TILE_ZOOM,
  KX,
  KY,
  computeTileGridBounds,
  decodeTerrariumPixel,
  sampleElevationGrid,
} from '../geo/projection';
import type { Landmark, OsmElement, TerrainGridInfo } from '../types/ibb';

function loadCrossOriginImage(
  url: string,
  timeoutMs: number,
): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);

    img.onload = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(img);
      }
    };
    img.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      }
    };
    img.src = url;
  });
}

export async function loadLiveTerrain(
  timeoutMs = 7500,
): Promise<TerrainGridInfo | null> {
  try {
    const bounds = computeTileGridBounds(
      LAT0,
      LON0,
      TILE_ZOOM,
      TILE_GRID_COUNT,
    );

    const elevCanvas = document.createElement('canvas');
    elevCanvas.width = elevCanvas.height = GRID_SIZE;
    const elevCtx = elevCanvas.getContext('2d', { willReadFrequently: true });

    const satCanvas = document.createElement('canvas');
    satCanvas.width = satCanvas.height = GRID_SIZE;
    const satCtx = satCanvas.getContext('2d');

    if (!elevCtx || !satCtx) return null;

    let elevSuccess = 0;
    let satSuccess = 0;
    const totalTiles = TILE_GRID_COUNT * TILE_GRID_COUNT;
    const jobs: Array<Promise<void>> = [];

    for (let a = 0; a < TILE_GRID_COUNT; a++) {
      for (let b = 0; b < TILE_GRID_COUNT; b++) {
        const x = bounds.tx0 + a;
        const y = bounds.ty0 + b;

        const elevUrl = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${TILE_ZOOM}/${x}/${y}.png`;
        const satUrl = `https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${TILE_ZOOM}/${y}/${x}`;

        jobs.push(
          loadCrossOriginImage(elevUrl, timeoutMs).then((img) => {
            if (img) {
              elevCtx.drawImage(img, a * TILE_PIXELS, b * TILE_PIXELS);
              elevSuccess += 1;
            }
          }),
        );
        jobs.push(
          loadCrossOriginImage(satUrl, timeoutMs).then((img) => {
            if (img) {
              satCtx.drawImage(img, a * TILE_PIXELS, b * TILE_PIXELS);
              satSuccess += 1;
            }
          }),
        );
      }
    }

    await Promise.all(jobs);

    // Require at least 75% of elevation tiles for coherent mesh geometry
    if (elevSuccess < totalTiles * 0.75) {
      return null;
    }

    const pixels = elevCtx.getImageData(0, 0, GRID_SIZE, GRID_SIZE).data;
    const heights = new Float32Array(GRID_SIZE * GRID_SIZE);
    for (let k = 0; k < GRID_SIZE * GRID_SIZE; k++) {
      heights[k] = decodeTerrariumPixel(
        pixels[k * 4],
        pixels[k * 4 + 1],
        pixels[k * 4 + 2],
      );
    }

    const baseElevation = sampleElevationGrid(
      heights,
      GRID_SIZE,
      bounds.xMin,
      bounds.xMax,
      bounds.zNorth,
      bounds.zSouth,
      0,
      0,
    );

    return {
      size: GRID_SIZE,
      xMin: bounds.xMin,
      xMax: bounds.xMax,
      zNorth: bounds.zNorth,
      zSouth: bounds.zSouth,
      baseElevation,
      heights,
      isFallback: false,
      satelliteCanvas: satSuccess >= totalTiles * 0.75 ? satCanvas : null,
    };
  } catch {
    return null;
  }
}

export async function loadLiveOverpass(
  timeoutMs = 18000,
): Promise<OsmElement[]> {
  const dl = SEARCH_RADIUS_M / KY;
  const dn = SEARCH_RADIUS_M / KX;
  const bbox = `${LAT0 - dl},${LON0 - dn},${LAT0 + dl},${LON0 + dn}`;
  const query = `[out:json][timeout:25];(way["building"](${bbox});way["highway"](${bbox});node["tourism"]["name"](${bbox});node["historic"]["name"](${bbox});way["historic"]["name"](${bbox});nwr["wikidata"]["name"](${bbox}););out geom tags;`;

  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];

  for (const url of endpoints) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        method: 'POST',
        body: 'data=' + encodeURIComponent(query),
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (!response.ok) continue;
      const json = (await response.json()) as { elements?: OsmElement[] };
      if (Array.isArray(json.elements) && json.elements.length > 0) {
        return json.elements;
      }
    } catch {
      window.clearTimeout(timer);
    }
  }

  return [];
}

export async function fetchLandmarkPhoto(
  landmark: Landmark,
  signal?: AbortSignal,
): Promise<string | null> {
  try {
    if (landmark.wc && /^File:/i.test(landmark.wc)) {
      return (
        'https://commons.wikimedia.org/wiki/Special:FilePath/' +
        encodeURIComponent(landmark.wc.slice(5)) +
        '?width=700'
      );
    }

    if (landmark.wd) {
      const res = await fetch(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
          landmark.wd,
        )}&props=claims&format=json&origin=*`,
        { signal },
      );
      if (res.ok) {
        const data = await res.json();
        const fileName =
          data?.entities?.[landmark.wd]?.claims?.P18?.[0]?.mainsnak?.datavalue
            ?.value;
        if (typeof fileName === 'string' && fileName) {
          return (
            'https://commons.wikimedia.org/wiki/Special:FilePath/' +
            encodeURIComponent(fileName) +
            '?width=700'
          );
        }
      }
    }

    if (landmark.wp) {
      const res = await fetch(
        'https://en.wikipedia.org/api/rest_v1/page/summary/' +
          encodeURIComponent(landmark.wp),
        { signal },
      );
      if (res.ok) {
        const data = await res.json();
        if (typeof data?.thumbnail?.source === 'string') {
          return data.thumbnail.source;
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}
