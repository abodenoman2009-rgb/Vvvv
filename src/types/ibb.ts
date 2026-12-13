export type LandmarkCategory = 'historic' | 'nature' | 'urban';

export interface Landmark {
  id: string;
  name: string;
  englishName?: string;
  lat: number;
  lon: number;
  category: LandmarkCategory;
  kindLabel: string;
  elevationM?: number;
  era?: string;
  summary: string;
  architecturalNotes?: string;
  wd?: string;
  wc?: string;
  wp?: string;
  isCurated?: boolean;
}

export interface BuildingFootprint {
  id: number;
  points: Array<[number, number]>; // [x, z] in world meters
  height: number;
  hasRealHeight: boolean;
  toneSeed: number;
}

export interface RoadSegment {
  points: Array<[number, number]>;
  isMajor: boolean;
}

export interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  geometry?: Array<{ lat: number; lon: number }>;
  tags?: Record<string, string>;
}

export type TimeOfDayPreset = 'morning' | 'noon' | 'golden';
export type TerrainStyle = 'satellite' | 'relief';

export interface SceneSettings {
  showBuildings: boolean;
  showRoads: boolean;
  showLandmarks: boolean;
  terrainStyle: TerrainStyle;
  timeOfDay: TimeOfDayPreset;
  exaggeration: number;
  autoRotate: boolean;
}

export interface TerrainGridInfo {
  size: number;
  xMin: number;
  xMax: number;
  zNorth: number;
  zSouth: number;
  baseElevation: number;
  heights: Float32Array;
  isFallback: boolean;
  satelliteCanvas: HTMLCanvasElement | null;
}

export interface SceneStats {
  totalBuildings: number;
  realHeightBuildings: number;
  totalRoads: number;
  landmarkCount: number;
  terrainSource: 'live' | 'procedural';
  osmSource: 'live' | 'curated';
}

export type LoadingStage =
  | 'initializing'
  | 'terrain'
  | 'osm'
  | 'ready';
