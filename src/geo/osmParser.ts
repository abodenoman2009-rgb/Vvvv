import { CURATED_LANDMARKS } from '../data/curatedLandmarks';
import type {
  BuildingFootprint,
  Landmark,
  LandmarkCategory,
  OsmElement,
  RoadSegment,
} from '../types/ibb';
import { haversineMeters, latLonToWorld } from './projection';

const MAJOR_ROADS = new Set([
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
]);

const IGNORED_HIGHWAYS = new Set([
  'footway',
  'path',
  'steps',
  'cycleway',
  'pedestrian',
]);

export function parseBuildingHeight(tags: Record<string, string> = {}): number {
  const rawHeight = parseFloat(tags.height ?? '');
  if (Number.isFinite(rawHeight) && rawHeight > 0) {
    return Math.min(rawHeight, 80);
  }
  const levels = parseFloat(tags['building:levels'] ?? '');
  if (Number.isFinite(levels) && levels > 0) {
    return Math.min(levels * 3.2, 80);
  }
  return 0;
}

export interface ParsedUrbanGeometry {
  buildings: BuildingFootprint[];
  roads: RoadSegment[];
  realHeightCount: number;
}

export function extractBuildingsAndRoads(
  elements: OsmElement[],
): ParsedUrbanGeometry {
  const buildings: BuildingFootprint[] = [];
  const roads: RoadSegment[] = [];
  let realHeightCount = 0;

  for (const el of elements) {
    if (el.type !== 'way' || !el.geometry || el.geometry.length < 2) continue;
    const tags = el.tags ?? {};

    if (tags.building) {
      if (el.geometry.length < 4) continue;
      const points = el.geometry.map((pt) => latLonToWorld(pt.lat, pt.lon));
      const realH = parseBuildingHeight(tags);
      if (realH > 0) {
        realHeightCount += 1;
      }
      const height = realH > 0 ? realH : 6.5 + (Math.abs(el.id) % 5) * 1.6;
      buildings.push({
        id: el.id,
        points,
        height,
        hasRealHeight: realH > 0,
        toneSeed: (Math.abs(el.id) % 100) / 100,
      });
    } else if (tags.highway && !IGNORED_HIGHWAYS.has(tags.highway)) {
      const points = el.geometry.map((pt) => latLonToWorld(pt.lat, pt.lon));
      roads.push({
        points,
        isMajor: MAJOR_ROADS.has(tags.highway),
      });
    }
  }

  return { buildings, roads, realHeightCount };
}

function classifyOsmKind(tags: Record<string, string>): {
  category: LandmarkCategory;
  kindLabel: string;
} {
  if (tags.historic) {
    return { category: 'historic', kindLabel: 'معلم تاريخي' };
  }
  if (tags.tourism === 'viewpoint' || tags.natural) {
    return { category: 'nature', kindLabel: 'مطل ومعلم طبيعي' };
  }
  if (tags.tourism) {
    return { category: 'historic', kindLabel: 'معلم سياحي' };
  }
  return { category: 'urban', kindLabel: 'معلم بارز' };
}

export function extractLandmarks(
  elements: OsmElement[],
  curated: Landmark[] = CURATED_LANDMARKS,
): Landmark[] {
  const combined: Landmark[] = [...curated];

  for (const el of elements) {
    const tags = el.tags ?? {};
    const name = (tags['name:ar'] || tags.name || '').trim();
    if (!name) continue;
    if (!(tags.wikidata || tags.wikimedia_commons || tags.historic || tags.tourism)) {
      continue;
    }

    let lat: number | undefined;
    let lon: number | undefined;
    if (el.type === 'node' && typeof el.lat === 'number' && typeof el.lon === 'number') {
      lat = el.lat;
      lon = el.lon;
    } else if (el.geometry && el.geometry.length > 0) {
      lat =
        el.geometry.reduce((sum, p) => sum + p.lat, 0) / el.geometry.length;
      lon =
        el.geometry.reduce((sum, p) => sum + p.lon, 0) / el.geometry.length;
    }

    if (typeof lat !== 'number' || typeof lon !== 'number') continue;

    // Deduplicate against curated landmarks by name or close proximity (<120m)
    const duplicate = combined.some(
      (existing) =>
        existing.name === name ||
        haversineMeters(existing.lat, existing.lon, lat!, lon!) < 120,
    );
    if (duplicate) continue;

    const { category, kindLabel } = classifyOsmKind(tags);
    combined.push({
      id: `osm-${el.type}-${el.id}`,
      name,
      englishName: tags['name:en'] || tags.name,
      lat,
      lon,
      category,
      kindLabel,
      summary:
        tags.description ||
        `${name} — معلم جغرافي مُدرج ضمن بيانات خريطة الشارع المفتوحة (OpenStreetMap) في نطاق مدينة إب.`,
      wd: tags.wikidata,
      wc: tags.wikimedia_commons,
      isCurated: false,
    });

    if (combined.length >= 26) break;
  }

  return combined;
}

export function filterLandmarks(
  landmarks: Landmark[],
  query: string,
  category: LandmarkCategory | 'all',
): Landmark[] {
  const q = query.trim().toLowerCase();
  return landmarks.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      (item.englishName?.toLowerCase().includes(q) ?? false) ||
      item.kindLabel.toLowerCase().includes(q)
    );
  });
}

/**
 * Generates deterministic architectural footprints & connecting arterial roads
 * for Old City of Ibb, Al-Masha'nah, and Jibla when Overpass API is unreachable or loading.
 */
export function generateCuratedUrbanFallback(): ParsedUrbanGeometry {
  const buildings: BuildingFootprint[] = [];
  const roads: RoadSegment[] = [];
  let idCounter = 1000;

  // Deterministic pseudo-random helper
  const seeded = (n: number) => {
    const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  // Cluster 1: Old City of Ibb dense stone tower blocks (around 13.976, 44.171)
  const addCluster = (
    centerLat: number,
    centerLon: number,
    rings: number,
    spacingM: number,
    minHeight: number,
    maxHeight: number,
  ) => {
    const [cx, cz] = latLonToWorld(centerLat, centerLon);
    for (let gx = -rings; gx <= rings; gx++) {
      for (let gz = -rings; gz <= rings; gz++) {
        const dist = Math.hypot(gx, gz);
        if (dist > rings + 0.35) continue;
        const idx = idCounter++;
        const r1 = seeded(idx * 3 + 1);
        const r2 = seeded(idx * 3 + 2);
        const r3 = seeded(idx * 3 + 3);
        const r4 = seeded(idx * 7 + 5);
        if (r1 < 0.18 && dist > 1.0) continue;

        const bx = cx + gx * spacingM + (r2 - 0.5) * spacingM * 0.45;
        const bz = cz + gz * spacingM + (r3 - 0.5) * spacingM * 0.45;
        const w = 11 + r1 * 16;
        const d = 10 + r2 * 15;
        const angle = (r4 - 0.5) * 0.9;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const h = minHeight + r3 * (maxHeight - minHeight);

        const corners: Array<[number, number]> = [
          [-w / 2, -d / 2],
          [w / 2, -d / 2],
          [w / 2, d / 2],
          [-w / 2, d / 2],
          [-w / 2, -d / 2],
        ];

        buildings.push({
          id: idx,
          points: corners.map(([lx, lz]) => [
            bx + lx * cosA - lz * sinA,
            bz + lx * sinA + lz * cosA,
          ]),
          height: h,
          hasRealHeight: false,
          toneSeed: r1,
        });
      }
    }
  };

  // Old Ibb historic core
  addCluster(13.976, 44.171, 6, 44, 11, 21);
  // Al-Dhihar / Al-Odain road corridor
  addCluster(13.968, 44.177, 4, 58, 9, 17);
  // Al-Masha'nah & University district
  addCluster(13.956, 44.169, 4, 65, 8, 15);
  // Historic Jibla core
  addCluster(13.919, 44.1473, 4, 42, 10, 19);

  // Main arterial spine: North Ibb -> Old Ibb -> Al-Masha'nah -> Jibla
  const spineCoords: Array<[number, number]> = [
    [13.998, 44.164],
    [13.986, 44.168],
    [13.976, 44.171],
    [13.966, 44.174],
    [13.956, 44.165],
    [13.941, 44.157],
    [13.928, 44.151],
    [13.919, 44.147],
  ];
  roads.push({
    points: spineCoords.map(([lat, lon]) => latLonToWorld(lat, lon)),
    isMajor: true,
  });

  // East-West connector toward Jabal Ba'dan & Ibb University
  const eastRoad: Array<[number, number]> = [
    [13.976, 44.154],
    [13.975, 44.171],
    [13.972, 44.186],
    [13.972, 44.204],
  ];
  roads.push({
    points: eastRoad.map(([lat, lon]) => latLonToWorld(lat, lon)),
    isMajor: true,
  });

  const uniRoad: Array<[number, number]> = [
    [13.966, 44.174],
    [13.958, 44.178],
    [13.9522, 44.1782],
  ];
  roads.push({
    points: uniRoad.map(([lat, lon]) => latLonToWorld(lat, lon)),
    isMajor: false,
  });

  return {
    buildings,
    roads,
    realHeightCount: 0,
  };
}
