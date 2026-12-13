import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LAT0,
  LON0,
  computeTileGridBounds,
  decodeTerrariumPixel,
  elevationToWorldY,
  generateProceduralIbbTerrain,
  haversineMeters,
  latLonToWorld,
  sampleElevationGrid,
  tileXToLon,
  tileYToLat,
  lonToTileX,
  latToTileY,
  worldToLatLon,
} from './projection';

test('latLonToWorld places origin at [0, 0] and round-trips accurately', () => {
  const [x0, z0] = latLonToWorld(LAT0, LON0);
  assert.equal(x0, 0);
  assert.equal(z0, 0);

  const jiblaLat = 13.9186;
  const jiblaLon = 44.1469;
  const [xj, zj] = latLonToWorld(jiblaLat, jiblaLon);
  assert.ok(xj < 0, 'Jibla should be west (-X) of Ibb');
  assert.ok(zj > 0, 'Jibla should be south (+Z) of Ibb');

  const roundTrip = worldToLatLon(xj, zj);
  assert.ok(Math.abs(roundTrip.lat - jiblaLat) < 1e-6);
  assert.ok(Math.abs(roundTrip.lon - jiblaLon) < 1e-6);
});

test('decodeTerrariumPixel converts RGB encoding to signed elevation meters', () => {
  // 2048m -> 2048 + 32768 = 34816 -> R = 136, G = 0, B = 0
  assert.equal(decodeTerrariumPixel(136, 0, 0), 2048);
  // Sea level 0m -> 32768 -> R = 128, G = 0, B = 0
  assert.equal(decodeTerrariumPixel(128, 0, 0), 0);
  // Fractional meter
  assert.ok(Math.abs(decodeTerrariumPixel(135, 224, 128) - 2016.5) < 0.001);
});

test('tile grid bounds cover both Old Ibb and Queen Arwa Mosque in Jibla', () => {
  const bounds = computeTileGridBounds();
  const [xIbb, zIbb] = latLonToWorld(LAT0, LON0);
  const [xJibla, zJibla] = latLonToWorld(13.9186, 44.1469);

  assert.ok(xIbb >= bounds.xMin && xIbb <= bounds.xMax);
  assert.ok(zIbb >= bounds.zNorth && zIbb <= bounds.zSouth);
  assert.ok(xJibla >= bounds.xMin && xJibla <= bounds.xMax, 'Jibla X inside 4x4 grid');
  assert.ok(zJibla >= bounds.zNorth && zJibla <= bounds.zSouth, 'Jibla Z inside 4x4 grid');

  const lon = tileXToLon(lonToTileX(44.171, 13), 13);
  const lat = tileYToLat(latToTileY(13.976, 13), 13);
  assert.ok(Math.abs(lon - 44.171) < 1e-6);
  assert.ok(Math.abs(lat - 13.976) < 1e-6);
});

test('sampleElevationGrid interpolates smoothly and clamps safely', () => {
  const heights = new Float32Array([100, 200, 300, 400]);
  const mid = sampleElevationGrid(heights, 2, 0, 100, 0, 100, 50, 50);
  assert.ok(Math.abs(mid - 250) < 0.01);

  const clamped = sampleElevationGrid(heights, 2, 0, 100, 0, 100, -50, 250);
  assert.ok(Number.isFinite(clamped));
  assert.equal(elevationToWorldY(2100, 2000, 1.5), 150);
});

test('generateProceduralIbbTerrain models Jabal Badan higher than Jibla valley', () => {
  const terrain = generateProceduralIbbTerrain(64);
  const [xBadan, zBadan] = latLonToWorld(13.972, 44.204);
  const [xJibla, zJibla] = latLonToWorld(13.9186, 44.1469);

  const hBadan = sampleElevationGrid(
    terrain.heights,
    terrain.size,
    terrain.xMin,
    terrain.xMax,
    terrain.zNorth,
    terrain.zSouth,
    xBadan,
    zBadan,
  );
  const hJibla = sampleElevationGrid(
    terrain.heights,
    terrain.size,
    terrain.xMin,
    terrain.xMax,
    terrain.zNorth,
    terrain.zSouth,
    xJibla,
    zJibla,
  );

  assert.ok(hBadan > hJibla + 600, `Expected Badan (${hBadan}) >> Jibla (${hJibla})`);
  assert.ok(haversineMeters(13.976, 44.171, 13.9186, 44.1469) > 6500);
});
