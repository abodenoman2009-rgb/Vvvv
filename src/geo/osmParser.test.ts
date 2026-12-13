import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractBuildingsAndRoads,
  extractLandmarks,
  filterLandmarks,
  generateCuratedUrbanFallback,
  parseBuildingHeight,
} from './osmParser';
import type { OsmElement } from '../types/ibb';

test('parseBuildingHeight prefers explicit height then levels then 0', () => {
  assert.equal(parseBuildingHeight({ height: '18.5' }), 18.5);
  assert.equal(parseBuildingHeight({ 'building:levels': '4' }), 12.8);
  assert.equal(parseBuildingHeight({ height: '150' }), 80); // capped reasonably
  assert.equal(parseBuildingHeight({}), 0);
});

test('extractBuildingsAndRoads separates buildings, major/minor roads, and ignores footways', () => {
  const elements: OsmElement[] = [
    {
      type: 'way',
      id: 1,
      tags: { building: 'yes', 'building:levels': '3' },
      geometry: [
        { lat: 13.976, lon: 44.171 },
        { lat: 13.9761, lon: 44.171 },
        { lat: 13.9761, lon: 44.1711 },
        { lat: 13.976, lon: 44.1711 },
      ],
    },
    {
      type: 'way',
      id: 2,
      tags: { highway: 'primary' },
      geometry: [
        { lat: 13.976, lon: 44.171 },
        { lat: 13.975, lon: 44.171 },
      ],
    },
    {
      type: 'way',
      id: 3,
      tags: { highway: 'footway' },
      geometry: [
        { lat: 13.976, lon: 44.171 },
        { lat: 13.9762, lon: 44.1712 },
      ],
    },
  ];

  const result = extractBuildingsAndRoads(elements);
  assert.equal(result.buildings.length, 1);
  assert.equal(result.realHeightCount, 1);
  assert.ok(Math.abs(result.buildings[0].height - 9.6) < 0.01);
  assert.equal(result.roads.length, 1);
  assert.equal(result.roads[0].isMajor, true);
});

test('extractLandmarks merges curated landmarks with non-duplicate OSM POIs', () => {
  const elements: OsmElement[] = [
    {
      type: 'node',
      id: 101,
      lat: 13.976,
      lon: 44.171, // duplicate proximity to Old City of Ibb
      tags: { name: 'مدينة إب القديمة', historic: 'city' },
    },
    {
      type: 'node',
      id: 102,
      lat: 13.965,
      lon: 44.185,
      tags: { 'name:ar': 'حصن تاريخي', historic: 'castle' },
    },
  ];

  const list = extractLandmarks(elements);
  assert.ok(list.some((l) => l.name === 'جامع الملكة أروى – جبلة'));
  assert.ok(list.some((l) => l.name === 'حصن تاريخي'));
  const oldIbbMatches = list.filter((l) => l.name === 'مدينة إب القديمة');
  assert.equal(oldIbbMatches.length, 1);
});

test('filterLandmarks filters by Arabic text and category', () => {
  const fallback = generateCuratedUrbanFallback();
  assert.ok(fallback.buildings.length > 50);
  assert.ok(fallback.roads.length >= 2);

  const list = extractLandmarks([]);
  const jiblaResults = filterLandmarks(list, 'جبلة', 'all');
  assert.ok(jiblaResults.length >= 2);

  const natureOnly = filterLandmarks(list, '', 'nature');
  assert.ok(natureOnly.every((item) => item.category === 'nature'));
  assert.ok(natureOnly.length >= 2);
});
