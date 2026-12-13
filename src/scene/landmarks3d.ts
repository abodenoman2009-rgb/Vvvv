import * as THREE from 'three';
import { elevationToWorldY, latLonToWorld, sampleElevationGrid } from '../geo/projection';
import type { Landmark, TerrainGridInfo } from '../types/ibb';

export interface LandmarkVisualEntry {
  landmark: Landmark;
  group: THREE.Group;
  beaconMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  hitProxy: THREE.Mesh;
  worldX: number;
  worldZ: number;
}

interface SharedLandmarkResources {
  stoneMat: THREE.MeshStandardMaterial;
  limeMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  amberBeaconMat: THREE.MeshStandardMaterial;
  emeraldBeaconMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
  hitMat: THREE.MeshBasicMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  plinthGeo: THREE.CylinderGeometry;
  stepGeo: THREE.CylinderGeometry;
  shaftGeo: THREE.CylinderGeometry;
  domeGeo: THREE.SphereGeometry;
  finialGeo: THREE.ConeGeometry;
  ringGeo: THREE.TorusGeometry;
  hitGeo: THREE.CylinderGeometry;
  shadowGeo: THREE.CircleGeometry;
}

export function createSharedLandmarkResources(
  shadowTexture: THREE.CanvasTexture,
): SharedLandmarkResources {
  return {
    stoneMat: new THREE.MeshStandardMaterial({
      color: 0x6f6858,
      roughness: 0.88,
      metalness: 0.05,
    }),
    limeMat: new THREE.MeshStandardMaterial({
      color: 0xf1eadb,
      roughness: 0.62,
      metalness: 0.04,
    }),
    brassMat: new THREE.MeshStandardMaterial({
      color: 0xe8b84a,
      roughness: 0.24,
      metalness: 0.85,
    }),
    amberBeaconMat: new THREE.MeshStandardMaterial({
      color: 0xf3c356,
      emissive: 0xb87e14,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.65,
    }),
    emeraldBeaconMat: new THREE.MeshStandardMaterial({
      color: 0x5cc58a,
      emissive: 0x1e6b43,
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.5,
    }),
    ringMat: new THREE.MeshBasicMaterial({
      color: 0xe8b84a,
      transparent: true,
      opacity: 0.85,
    }),
    hitMat: new THREE.MeshBasicMaterial({
      visible: false,
    }),
    shadowMat: new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
    plinthGeo: new THREE.CylinderGeometry(24, 30, 12, 8),
    stepGeo: new THREE.CylinderGeometry(16, 21, 14, 8),
    shaftGeo: new THREE.CylinderGeometry(5, 9, 76, 10),
    domeGeo: new THREE.SphereGeometry(14, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
    finialGeo: new THREE.ConeGeometry(8, 22, 8),
    ringGeo: new THREE.TorusGeometry(28, 2.4, 8, 24),
    hitGeo: new THREE.CylinderGeometry(48, 48, 170, 8),
    shadowGeo: new THREE.CircleGeometry(42, 20),
  };
}

/**
 * Builds a composite 5-7 part 3D landmark monument pivoted at bottom-center (y = 0).
 */
export function buildLandmarkMonument(
  landmark: Landmark,
  res: SharedLandmarkResources,
  worldX: number,
  worldZ: number,
): LandmarkVisualEntry {
  const group = new THREE.Group();
  group.position.set(worldX, 0, worldZ);

  // Soft ground contact shadow disc
  const contactShadow = new THREE.Mesh(res.shadowGeo, res.shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.8;
  group.add(contactShadow);

  // Part 1: Dressed basalt stone plinth
  const plinth = new THREE.Mesh(res.plinthGeo, res.stoneMat);
  plinth.position.y = 6;
  group.add(plinth);

  // Part 2: Whitewashed Yemeni collar / stepped tier
  const step = new THREE.Mesh(res.stepGeo, res.limeMat);
  step.position.y = 19;
  group.add(step);

  // Part 3: Tapered minaret/compass shaft
  const shaft = new THREE.Mesh(
    res.shaftGeo,
    landmark.category === 'nature' ? res.stoneMat : res.limeMat,
  );
  shaft.position.y = 64;
  group.add(shaft);

  // Part 4: Brass architectural ring collar
  const collar = new THREE.Mesh(res.ringGeo, res.brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.scale.setScalar(0.36);
  collar.position.y = 92;
  group.add(collar);

  // Part 5: Dome / beacon cap
  const beaconMat =
    landmark.category === 'nature' ? res.emeraldBeaconMat : res.amberBeaconMat;
  const beaconMesh = new THREE.Mesh(
    landmark.category === 'historic' ? res.domeGeo : res.finialGeo,
    beaconMat.clone(),
  );
  beaconMesh.position.y = landmark.category === 'historic' ? 102 : 112;
  group.add(beaconMesh);

  // Part 6: Brass spire finial
  const spire = new THREE.Mesh(res.finialGeo, res.brassMat);
  spire.scale.set(0.45, 0.8, 0.45);
  spire.position.y = 122;
  group.add(spire);

  // Part 7: Ground halo selection ring
  const ringMesh = new THREE.Mesh(res.ringGeo, res.ringMat.clone());
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 2.2;
  group.add(ringMesh);

  // Invisible simplified raycast proxy
  const hitProxy = new THREE.Mesh(res.hitGeo, res.hitMat);
  hitProxy.position.y = 85;
  hitProxy.userData.landmarkId = landmark.id;
  group.add(hitProxy);

  return {
    landmark,
    group,
    beaconMesh,
    ringMesh,
    hitProxy,
    worldX,
    worldZ,
  };
}

/**
 * Builds composite Yemeni architectural hero silhouettes (Queen Arwa Mosque in Jibla
 * & Great Mosque of Ibb) placed at their authentic coordinates.
 */
export function buildHeroMosqueMonuments(
  terrain: TerrainGridInfo,
  exaggeration: number,
  stoneMat: THREE.MeshStandardMaterial,
  limeMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const container = new THREE.Group();

  const specs = [
    { lat: 13.9186, lon: 44.1469, twinMinarets: true, scale: 1.05 }, // Queen Arwa Mosque
    { lat: 13.9766, lon: 44.1718, twinMinarets: false, scale: 0.9 }, // Great Mosque Ibb
  ];

  for (const spec of specs) {
    const [wx, wz] = latLonToWorld(spec.lat, spec.lon);
    const groundY = elevationToWorldY(
      sampleElevationGrid(
        terrain.heights,
        terrain.size,
        terrain.xMin,
        terrain.xMax,
        terrain.zNorth,
        terrain.zSouth,
        wx,
        wz,
      ),
      terrain.baseElevation,
      exaggeration,
    );

    const mosque = new THREE.Group();
    mosque.position.set(wx, groundY, wz);
    mosque.scale.setScalar(spec.scale);

    // Stone courtyard base
    const base = new THREE.Mesh(new THREE.BoxGeometry(54, 10, 48), stoneMat);
    base.position.y = 2;
    mosque.add(base);

    // Whitewashed prayer hall
    const hall = new THREE.Mesh(new THREE.BoxGeometry(44, 12, 22), limeMat);
    hall.position.set(0, 13, -10);
    mosque.add(hall);

    // Main central dome + side domes
    const mainDome = new THREE.Mesh(
      new THREE.SphereGeometry(9.5, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      limeMat,
    );
    mainDome.position.set(0, 19, -10);
    mosque.add(mainDome);

    const domeFinial = new THREE.Mesh(
      new THREE.ConeGeometry(1.4, 5, 8),
      brassMat,
    );
    domeFinial.position.set(0, 29, -10);
    mosque.add(domeFinial);

    // Cylindrical minarets (twin for Queen Arwa)
    const minaretPositions: Array<[number, number]> = spec.twinMinarets
      ? [
          [22, 16],
          [-22, -18],
        ]
      : [[21, 14]];

    for (const [mx, mz] of minaretPositions) {
      const mBase = new THREE.Mesh(new THREE.BoxGeometry(9, 14, 9), stoneMat);
      mBase.position.set(mx, 7, mz);
      mosque.add(mBase);

      const mShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(3.4, 4.4, 28, 12),
        limeMat,
      );
      mShaft.position.set(mx, 28, mz);
      mosque.add(mShaft);

      const mBalcony = new THREE.Mesh(
        new THREE.CylinderGeometry(5.2, 4.6, 2.5, 12),
        stoneMat,
      );
      mBalcony.position.set(mx, 36, mz);
      mosque.add(mBalcony);

      const mCap = new THREE.Mesh(
        new THREE.SphereGeometry(3.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
        limeMat,
      );
      mCap.position.set(mx, 42, mz);
      mosque.add(mCap);

      const mCrescent = new THREE.Mesh(
        new THREE.ConeGeometry(0.9, 3.5, 8),
        brassMat,
      );
      mCrescent.position.set(mx, 46, mz);
      mosque.add(mCrescent);
    }

    container.add(mosque);
  }

  return container;
}

/**
 * Populates instanced highland cypress & terraced grove trees across mid-to-high slopes
 * of Ibb ("اللواء الأخضر") with single draw-call efficiency.
 */
export function buildInstancedHighlandTrees(
  terrain: TerrainGridInfo,
  exaggeration: number,
  count = 260,
): THREE.Group {
  const group = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(1.1, 1.8, 9, 6);
  trunkGeo.translate(0, 4.5, 0);
  const crownGeo = new THREE.ConeGeometry(6.5, 18, 7);
  crownGeo.translate(0, 14, 0);

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x564332,
    roughness: 0.92,
    metalness: 0.02,
  });
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.02,
  });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const spanX = terrain.xMax - terrain.xMin;
  const spanZ = terrain.zSouth - terrain.zNorth;

  const seeded = (n: number) => {
    const x = Math.sin(n * 91.345 + 17.13) * 47453.5453;
    return x - Math.floor(x);
  };

  for (let i = 0; i < count; i++) {
    const rx = seeded(i * 5 + 1);
    const rz = seeded(i * 5 + 2);
    const rs = seeded(i * 5 + 3);
    const rc = seeded(i * 5 + 4);

    // Favor lush hills around Ba'dan, Rabbi, and Jibla slopes (avoid origin core)
    let x = terrain.xMin + (0.08 + rx * 0.84) * spanX;
    let z = terrain.zNorth + (0.08 + rz * 0.84) * spanZ;
    if (Math.hypot(x, z) < 950) {
      x += x >= 0 ? 1100 : -1100;
    }

    const hMeters = sampleElevationGrid(
      terrain.heights,
      terrain.size,
      terrain.xMin,
      terrain.xMax,
      terrain.zNorth,
      terrain.zSouth,
      x,
      z,
    );
    const y = elevationToWorldY(hMeters, terrain.baseElevation, exaggeration);
    const scale = 0.85 + rs * 0.45;

    dummy.position.set(x, y - 1, z);
    dummy.rotation.y = rc * Math.PI * 2;
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();

    trunks.setMatrixAt(i, dummy.matrix);
    crowns.setMatrixAt(i, dummy.matrix);

    // Subtle olive-pine tint variation
    tint.setHSL(0.28 + (rc - 0.5) * 0.05, 0.36 + rs * 0.14, 0.25 + rc * 0.11);
    crowns.setColorAt(i, tint);
  }

  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();

  group.add(trunks, crowns);
  return group;
}
