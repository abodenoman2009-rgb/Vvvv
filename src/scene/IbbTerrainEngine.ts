import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  elevationToWorldY,
  generateProceduralIbbTerrain,
  latLonToWorld,
  sampleElevationGrid,
} from '../geo/projection';
import type {
  BuildingFootprint,
  Landmark,
  RoadSegment,
  SceneSettings,
  TerrainGridInfo,
  TimeOfDayPreset,
} from '../types/ibb';
import {
  buildHeroMosqueMonuments,
  buildInstancedHighlandTrees,
  buildLandmarkMonument,
  createSharedLandmarkResources,
  type LandmarkVisualEntry,
} from './landmarks3d';
import {
  createContactShadowTexture,
  createHighlandReliefTexture,
  createSatelliteTexture,
  createStoneBumpTexture,
} from './textures';

export interface EngineCallbacks {
  onSelectLandmark: (landmark: Landmark) => void;
  onHoverLandmark: (landmark: Landmark | null) => void;
  onContextStatusChange?: (lost: boolean) => void;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(1050, 1450, 2550);
const DEFAULT_TARGET = new THREE.Vector3(0, 60, 0);

// Module-scope scratch math objects (zero allocation in render loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _pointer = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeObject3DTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

export class IbbTerrainEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envTexture: THREE.Texture;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  private terrainData: TerrainGridInfo;
  private buildingsData: BuildingFootprint[] = [];
  private roadsData: RoadSegment[] = [];
  private landmarksData: Landmark[] = [];
  private settings: SceneSettings;

  private terrainMesh: THREE.Mesh | null = null;
  private reliefTexture: THREE.CanvasTexture | null = null;
  private satelliteTexture: THREE.CanvasTexture | null = null;
  private stoneBumpTexture: THREE.CanvasTexture;
  private shadowTexture: THREE.CanvasTexture;

  private buildingsGroup = new THREE.Group();
  private roadsGroup = new THREE.Group();
  private foliageGroup = new THREE.Group();
  private landmarksGroup = new THREE.Group();
  private heroGroup = new THREE.Group();

  private landmarkEntries: LandmarkVisualEntry[] = [];
  private hitProxies: THREE.Object3D[] = [];
  private selectedLandmarkId: string | null = null;
  private hoveredLandmarkId: string | null = null;

  private raycaster = new THREE.Raycaster();
  private pointerDownPos: [number, number] | null = null;
  private lastHoverRaycast = 0;

  // Camera flight & keyboard state
  private flightActive = false;
  private flightCamGoal = new THREE.Vector3();
  private flightTargetGoal = new THREE.Vector3();
  private pressedKeys = new Set<string>();

  // Render pacing state
  private disposed = false;
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private loopRunning = false;
  private lastTime = performance.now();

  constructor(
    container: HTMLElement,
    initialSettings: SceneSettings,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    this.terrainData = generateProceduralIbbTerrain(192);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(50, width / height, 8, 65000);
    this.camera.position.copy(DEFAULT_CAMERA_POS);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    container.appendChild(this.renderer.domElement);

    // Studio procedural environment reflections on all devices
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    // Orbit controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(DEFAULT_TARGET);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.475;
    this.controls.minDistance = 120;
    this.controls.maxDistance = 15500;
    this.controls.autoRotate = this.settings.autoRotate && !this.isSoftwareGl;
    this.controls.autoRotateSpeed = 0.6;

    // 3-point atmospheric outdoor lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xd9e8f5, 0x45563b, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d4, 1.4);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 500;
    this.sunLight.shadow.camera.far = 16000;
    const d = 4200;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xa7cbe6, 0.42);
    this.rimLight.position.set(3500, 2200, -4000);
    this.scene.add(this.rimLight);

    this.stoneBumpTexture = createStoneBumpTexture();
    this.shadowTexture = createContactShadowTexture();

    this.scene.add(
      this.buildingsGroup,
      this.roadsGroup,
      this.foliageGroup,
      this.heroGroup,
      this.landmarksGroup,
    );

    this.applyTimeOfDay(this.settings.timeOfDay);
    this.rebuildTerrainMesh();
    this.rebuildFoliage();
    this.rebuildHeroMosques();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.requestRender();
  }

  private bindEvents(): void {
    this.controls.addEventListener('start', this.onControlsStart);
    this.controls.addEventListener('change', this.onControlsChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);

    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private onControlsStart = (): void => {
    this.flightActive = false;
  };

  private onControlsChange = (): void => {
    this.requestRender();
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = [e.clientX, e.clientY];
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.pointerDownPos) return;
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos[0],
      e.clientY - this.pointerDownPos[1],
    );
    this.pointerDownPos = null;
    if (dist > 6 || !this.settings.showLandmarks) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitProxies, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.landmarkId as string | undefined;
      const found = this.landmarksData.find((l) => l.id === id);
      if (found) {
        this.callbacks.onSelectLandmark(found);
      }
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.settings.showLandmarks || this.hitProxies.length === 0) return;
    const now = performance.now();
    if (now - this.lastHoverRaycast < 65) return;
    this.lastHoverRaycast = now;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitProxies, false);
    const nextId =
      hits.length > 0
        ? (hits[0].object.userData.landmarkId as string | undefined) ?? null
        : null;

    if (nextId !== this.hoveredLandmarkId) {
      this.hoveredLandmarkId = nextId;
      this.renderer.domElement.style.cursor = nextId ? 'pointer' : 'grab';
      const found = nextId
        ? this.landmarksData.find((l) => l.id === nextId) ?? null
        : null;
      this.callbacks.onHoverLandmark(found);
      this.updateLandmarkHighlights();
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextStatusChange?.(true);
  };

  private onContextRestored = (): void => {
    this.callbacks.onContextStatusChange?.(false);
    this.requestRender();
  };

  private onResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.requestRender();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const code = e.code;
    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      this.flightActive = false;
      this.pressedKeys.add(code);
      this.ensureLoopRunning();
    } else if (code === 'KeyR') {
      this.resetCamera();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.pressedKeys.delete(e.code);
  };

  public setTerrain(terrain: TerrainGridInfo): void {
    this.terrainData = terrain;
    this.reliefTexture?.dispose();
    this.reliefTexture = null;
    this.satelliteTexture?.dispose();
    this.satelliteTexture = null;

    this.rebuildTerrainMesh();
    this.rebuildUrbanMeshes();
    this.rebuildFoliage();
    this.rebuildHeroMosques();
    this.syncLandmarkElevations();
    this.requestRender();
  }

  public setUrbanData(
    buildings: BuildingFootprint[],
    roads: RoadSegment[],
  ): void {
    this.buildingsData = buildings;
    this.roadsData = roads;
    this.rebuildUrbanMeshes();
    this.requestRender();
  }

  public setLandmarks(landmarks: Landmark[]): void {
    this.landmarksData = landmarks;
    this.rebuildLandmarks();
    this.requestRender();
  }

  public setSelectedLandmark(landmarkId: string | null): void {
    this.selectedLandmarkId = landmarkId;
    this.updateLandmarkHighlights();
    this.requestRender();
  }

  public updateSettings(next: SceneSettings): void {
    const prev = this.settings;
    this.settings = { ...next };

    if (prev.timeOfDay !== next.timeOfDay) {
      this.applyTimeOfDay(next.timeOfDay);
    }

    if (prev.terrainStyle !== next.terrainStyle) {
      this.applyTerrainMaterialTexture();
    }

    if (Math.abs(prev.exaggeration - next.exaggeration) > 0.001) {
      this.updateTerrainPositions();
      this.rebuildUrbanMeshes();
      this.rebuildFoliage();
      this.rebuildHeroMosques();
      this.syncLandmarkElevations();
    }

    this.buildingsGroup.visible = next.showBuildings;
    this.roadsGroup.visible = next.showRoads;
    this.landmarksGroup.visible = next.showLandmarks;
    this.controls.autoRotate = next.autoRotate && !this.isSoftwareGl;

    if (this.controls.autoRotate) {
      this.ensureLoopRunning();
    }
    this.requestRender();
  }

  public flyToLandmark(landmark: Landmark): void {
    const [x, z] = latLonToWorld(landmark.lat, landmark.lon);
    const y = this.elevAt(x, z);

    // Target slightly below landmark base so monument sits cleanly in the upper-center viewport
    this.flightTargetGoal.set(x, y - 55, z);
    this.flightCamGoal.set(x + 520, y + 400, z + 670);
    this.flightActive = true;
    this.ensureLoopRunning();
  }

  public resetCamera(): void {
    this.flightTargetGoal.copy(DEFAULT_TARGET);
    this.flightCamGoal.copy(DEFAULT_CAMERA_POS);
    this.flightActive = true;
    this.ensureLoopRunning();
  }

  public zoomBy(factor: number): void {
    this.flightActive = false;
    _vecA.subVectors(this.camera.position, this.controls.target);
    const dist = _vecA.length();
    const nextDist = THREE.MathUtils.clamp(
      dist * factor,
      this.controls.minDistance,
      this.controls.maxDistance,
    );
    _vecA.setLength(nextDist);
    this.camera.position.copy(this.controls.target).add(_vecA);
    this.controls.update();
    this.requestRender();
  }

  private elevAt(x: number, z: number): number {
    const h = sampleElevationGrid(
      this.terrainData.heights,
      this.terrainData.size,
      this.terrainData.xMin,
      this.terrainData.xMax,
      this.terrainData.zNorth,
      this.terrainData.zSouth,
      x,
      z,
    );
    return elevationToWorldY(
      h,
      this.terrainData.baseElevation,
      this.settings.exaggeration,
    );
  }

  private applyTimeOfDay(preset: TimeOfDayPreset): void {
    if (preset === 'morning') {
      this.scene.background = new THREE.Color(0x9fbccc);
      this.scene.fog = new THREE.FogExp2(0x9fbccc, 0.000058);
      this.hemiLight.color.setHex(0xdef0ff);
      this.hemiLight.groundColor.setHex(0x46593e);
      this.hemiLight.intensity = 0.88;
      this.sunLight.color.setHex(0xfff4dd);
      this.sunLight.intensity = 1.35;
      this.sunLight.position.set(4200, 4200, 2400);
      this.rimLight.color.setHex(0x9fc2dc);
      this.rimLight.intensity = 0.42;
    } else if (preset === 'golden') {
      this.scene.background = new THREE.Color(0x8b7e74);
      this.scene.fog = new THREE.FogExp2(0x8b7e74, 0.000068);
      this.hemiLight.color.setHex(0xffd7b0);
      this.hemiLight.groundColor.setHex(0x2d3826);
      this.hemiLight.intensity = 0.72;
      this.sunLight.color.setHex(0xffb45c);
      this.sunLight.intensity = 1.65;
      this.sunLight.position.set(-5400, 2100, 2800);
      this.rimLight.color.setHex(0x6c8bb5);
      this.rimLight.intensity = 0.55;
    } else {
      // Noon highland clarity
      this.scene.background = new THREE.Color(0x9ab6c5);
      this.scene.fog = new THREE.FogExp2(0x9ab6c5, 0.00005);
      this.hemiLight.color.setHex(0xe8f3fa);
      this.hemiLight.groundColor.setHex(0x4b5c40);
      this.hemiLight.intensity = 0.92;
      this.sunLight.color.setHex(0xfff6e5);
      this.sunLight.intensity = 1.45;
      this.sunLight.position.set(-2200, 6200, 2200);
      this.rimLight.color.setHex(0x9dc2df);
      this.rimLight.intensity = 0.36;
    }
  }

  private rebuildTerrainMesh(): void {
    if (this.terrainMesh) {
      this.scene.remove(this.terrainMesh);
      this.terrainMesh.geometry.dispose();
      (this.terrainMesh.material as THREE.Material).dispose();
      this.terrainMesh = null;
    }

    const seg = 220;
    const width = this.terrainData.xMax - this.terrainData.xMin;
    const depth = this.terrainData.zSouth - this.terrainData.zNorth;

    const geo = new THREE.PlaneGeometry(width, depth, seg, seg);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.02,
    });

    this.terrainMesh = new THREE.Mesh(geo, mat);
    this.terrainMesh.position.set(
      (this.terrainData.xMin + this.terrainData.xMax) / 2,
      0,
      (this.terrainData.zNorth + this.terrainData.zSouth) / 2,
    );
    this.terrainMesh.receiveShadow = !this.isSoftwareGl;

    this.scene.add(this.terrainMesh);
    this.updateTerrainPositions();
    this.applyTerrainMaterialTexture();
  }

  private updateTerrainPositions(): void {
    if (!this.terrainMesh) return;
    const geo = this.terrainMesh.geometry;
    const pos = geo.attributes.position;
    const cx = this.terrainMesh.position.x;
    const cz = this.terrainMesh.position.z;

    for (let k = 0; k < pos.count; k++) {
      const wx = pos.getX(k) + cx;
      const wz = pos.getZ(k) + cz;
      pos.setY(k, this.elevAt(wx, wz));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  private applyTerrainMaterialTexture(): void {
    if (!this.terrainMesh) return;
    const mat = this.terrainMesh.material as THREE.MeshStandardMaterial;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    if (
      this.settings.terrainStyle === 'satellite' &&
      this.terrainData.satelliteCanvas
    ) {
      if (!this.satelliteTexture) {
        this.satelliteTexture = createSatelliteTexture(
          this.terrainData.satelliteCanvas,
          maxAniso,
        );
      }
      mat.map = this.satelliteTexture;
      mat.color.setHex(0xd6dec8);
    } else {
      if (!this.reliefTexture) {
        this.reliefTexture = createHighlandReliefTexture(
          this.terrainData,
          maxAniso,
        );
      }
      mat.map = this.reliefTexture;
      mat.color.setHex(0xffffff);
    }
    mat.needsUpdate = true;
  }

  private rebuildUrbanMeshes(): void {
    // Clear existing buildings & roads
    while (this.buildingsGroup.children.length > 0) {
      const child = this.buildingsGroup.children[0];
      this.buildingsGroup.remove(child);
      disposeObject3DTree(child);
    }
    while (this.roadsGroup.children.length > 0) {
      const child = this.roadsGroup.children[0];
      this.roadsGroup.remove(child);
      disposeObject3DTree(child);
    }

    // 1. Buildings merged with Yemeni stone palette vertex colors
    const geos: THREE.BufferGeometry[] = [];
    const toneColor = new THREE.Color();

    for (const b of this.buildingsData) {
      if (b.points.length < 4) continue;
      const shape = new THREE.Shape(
        b.points.map((pt) => new THREE.Vector2(pt[0], -pt[1])),
      );

      // Sample minimum ground elevation across footprint corners so buildings sit firmly in steep slopes
      let minGroundY = Infinity;
      let maxGroundY = -Infinity;
      for (const [px, pz] of b.points) {
        const y = this.elevAt(px, pz);
        if (y < minGroundY) minGroundY = y;
        if (y > maxGroundY) maxGroundY = y;
      }

      const foundationEmbed = 12;
      const extrudeDepth = b.height + (maxGroundY - minGroundY) + foundationEmbed;
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: extrudeDepth,
        bevelEnabled: false,
      });
      g.rotateX(-Math.PI / 2);
      g.translate(0, minGroundY - foundationEmbed, 0);

      // Assign Yemeni stone / ochre / basaltic vertex colors
      if (b.toneSeed < 0.34) {
        toneColor.setHex(0xe9dcc3); // Warm dressed limestone
      } else if (b.toneSeed < 0.68) {
        toneColor.setHex(0xd6c099); // Ochre highland stone
      } else if (b.toneSeed < 0.88) {
        toneColor.setHex(0xb4a48d); // Weathered basalt
      } else {
        toneColor.setHex(0xd39c7b); // Terracotta accent facade
      }

      const posAttr = g.attributes.position;
      const normAttr = g.attributes.normal;
      const count = posAttr.count;
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const ny = normAttr ? normAttr.getY(i) : 0;
        // Brighten limestone roofs slightly vs vertical stone facades for crisp depth
        const shade = ny > 0.7 ? 1.07 : 0.87;
        colors[i * 3] = Math.min(1, toneColor.r * shade);
        colors[i * 3 + 1] = Math.min(1, toneColor.g * shade);
        colors[i * 3 + 2] = Math.min(1, toneColor.b * shade);
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geos.push(g);
    }

    if (geos.length > 0) {
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (merged) {
        const buildingMat = new THREE.MeshStandardMaterial({
          vertexColors: true,
          bumpMap: this.stoneBumpTexture,
          bumpScale: 0.45,
          roughness: 0.86,
          metalness: 0.04,
        });
        const buildingMesh = new THREE.Mesh(merged, buildingMat);
        buildingMesh.castShadow = !this.isSoftwareGl;
        buildingMesh.receiveShadow = !this.isSoftwareGl;
        this.buildingsGroup.add(buildingMesh);
      }
    }

    // 2. Roads subdivided along terrain contour (Y offset >= 2.8m to avoid Z-fighting)
    const majorVerts: number[] = [];
    const minorVerts: number[] = [];

    for (const road of this.roadsData) {
      const target = road.isMajor ? majorVerts : minorVerts;
      for (let i = 0; i < road.points.length - 1; i++) {
        const [ax, az] = road.points[i];
        const [bx, bz] = road.points[i + 1];
        const segLen = Math.hypot(bx - ax, bz - az);
        const steps = Math.max(1, Math.min(8, Math.ceil(segLen / 75)));
        for (let s = 0; s < steps; s++) {
          const t0 = s / steps;
          const t1 = (s + 1) / steps;
          const x0 = ax + (bx - ax) * t0;
          const z0 = az + (bz - az) * t0;
          const x1 = ax + (bx - ax) * t1;
          const z1 = az + (bz - az) * t1;
          target.push(
            x0,
            this.elevAt(x0, z0) + (road.isMajor ? 3.4 : 2.6),
            z0,
            x1,
            this.elevAt(x1, z1) + (road.isMajor ? 3.4 : 2.6),
            z1,
          );
        }
      }
    }

    if (minorVerts.length > 0) {
      const gMinor = new THREE.BufferGeometry();
      gMinor.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(minorVerts, 3),
      );
      this.roadsGroup.add(
        new THREE.LineSegments(
          gMinor,
          new THREE.LineBasicMaterial({
            color: 0xd8dfd0,
            transparent: true,
            opacity: 0.55,
          }),
        ),
      );
    }

    if (majorVerts.length > 0) {
      const gMajor = new THREE.BufferGeometry();
      gMajor.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(majorVerts, 3),
      );
      this.roadsGroup.add(
        new THREE.LineSegments(
          gMajor,
          new THREE.LineBasicMaterial({
            color: 0xf0ba4b,
          }),
        ),
      );
    }

    this.buildingsGroup.visible = this.settings.showBuildings;
    this.roadsGroup.visible = this.settings.showRoads;
  }

  private rebuildFoliage(): void {
    while (this.foliageGroup.children.length > 0) {
      const child = this.foliageGroup.children[0];
      this.foliageGroup.remove(child);
      disposeObject3DTree(child);
    }
    const trees = buildInstancedHighlandTrees(
      this.terrainData,
      this.settings.exaggeration,
      240,
    );
    this.foliageGroup.add(trees);
  }

  private rebuildHeroMosques(): void {
    while (this.heroGroup.children.length > 0) {
      const child = this.heroGroup.children[0];
      this.heroGroup.remove(child);
      disposeObject3DTree(child);
    }
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x776d5c,
      roughness: 0.88,
      metalness: 0.05,
    });
    const limeMat = new THREE.MeshStandardMaterial({
      color: 0xf4eee0,
      roughness: 0.55,
      metalness: 0.03,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe8b84a,
      roughness: 0.22,
      metalness: 0.88,
    });

    const mosques = buildHeroMosqueMonuments(
      this.terrainData,
      this.settings.exaggeration,
      stoneMat,
      limeMat,
      brassMat,
    );
    this.heroGroup.add(mosques);
  }

  private rebuildLandmarks(): void {
    while (this.landmarksGroup.children.length > 0) {
      const child = this.landmarksGroup.children[0];
      this.landmarksGroup.remove(child);
      disposeObject3DTree(child);
    }
    this.landmarkEntries = [];
    this.hitProxies = [];

    const shared = createSharedLandmarkResources(this.shadowTexture);

    for (const landmark of this.landmarksData) {
      const [wx, wz] = latLonToWorld(landmark.lat, landmark.lon);
      const entry = buildLandmarkMonument(landmark, shared, wx, wz);
      entry.group.position.y = this.elevAt(wx, wz);
      this.landmarksGroup.add(entry.group);
      this.landmarkEntries.push(entry);
      this.hitProxies.push(entry.hitProxy);
    }

    this.landmarksGroup.visible = this.settings.showLandmarks;
    this.updateLandmarkHighlights();
  }

  private syncLandmarkElevations(): void {
    for (const entry of this.landmarkEntries) {
      entry.group.position.y = this.elevAt(entry.worldX, entry.worldZ);
    }
  }

  private updateLandmarkHighlights(): void {
    for (const entry of this.landmarkEntries) {
      const isSelected = entry.landmark.id === this.selectedLandmarkId;
      const isHovered = entry.landmark.id === this.hoveredLandmarkId;

      const scale = isSelected ? 1.38 : isHovered ? 1.18 : 1.0;
      entry.group.scale.setScalar(scale);

      const ringMat = entry.ringMesh.material as THREE.MeshBasicMaterial;
      ringMat.opacity = isSelected ? 1.0 : isHovered ? 0.9 : 0.45;
      ringMat.color.setHex(isSelected ? 0xffd775 : 0xe8b84a);

      const beaconMat = entry.beaconMesh.material as THREE.MeshStandardMaterial;
      beaconMat.emissiveIntensity = isSelected ? 1.0 : isHovered ? 0.7 : 0.4;
    }
  }

  private ensureLoopRunning(): void {
    if (this.loopRunning || this.disposed) return;
    this.loopRunning = true;
    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    let needsMoreFrames = false;

    // 1. Handle smooth damped camera flight
    if (this.flightActive) {
      const lambda = 4.2;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.flightCamGoal.x,
        lambda,
        dt,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.flightCamGoal.y,
        lambda,
        dt,
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.flightCamGoal.z,
        lambda,
        dt,
      );

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.flightTargetGoal.x,
        lambda,
        dt,
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.flightTargetGoal.y,
        lambda,
        dt,
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.flightTargetGoal.z,
        lambda,
        dt,
      );

      const remaining =
        this.camera.position.distanceTo(this.flightCamGoal) +
        this.controls.target.distanceTo(this.flightTargetGoal);
      if (remaining < 4) {
        this.camera.position.copy(this.flightCamGoal);
        this.controls.target.copy(this.flightTargetGoal);
        this.flightActive = false;
      } else {
        needsMoreFrames = true;
      }
    }

    // 2. Handle keyboard panning (WASD / Arrow keys)
    if (this.pressedKeys.size > 0) {
      const panSpeed = 1400 * dt;
      this.camera.getWorldDirection(_vecA);
      _vecA.y = 0;
      if (_vecA.lengthSq() > 1e-6) _vecA.normalize();
      _vecB.set(-_vecA.z, 0, _vecA.x); // right vector

      let moveFwd = 0;
      let moveRight = 0;
      if (this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp')) {
        moveFwd += 1;
      }
      if (this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown')) {
        moveFwd -= 1;
      }
      if (this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight')) {
        moveRight += 1;
      }
      if (this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft')) {
        moveRight -= 1;
      }

      if (moveFwd !== 0 || moveRight !== 0) {
        const dx = (_vecA.x * moveFwd + _vecB.x * moveRight) * panSpeed;
        const dz = (_vecA.z * moveFwd + _vecB.z * moveRight) * panSpeed;
        this.camera.position.x += dx;
        this.camera.position.z += dz;
        this.controls.target.x += dx;
        this.controls.target.z += dz;
        needsMoreFrames = true;
      }
    }

    if (this.controls.autoRotate) {
      needsMoreFrames = true;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (needsMoreFrames) {
      this.scheduleNextTick();
    } else {
      this.loopRunning = false;
    }
  };

  public requestRender(): void {
    if (this.disposed || this.loopRunning) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = window.requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      const done = () => {
        this.renderBusy = false;
        if (this.renderDirty && !this.disposed) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    this.controls.removeEventListener('start', this.onControlsStart);
    this.controls.removeEventListener('change', this.onControlsChange);
    this.controls.dispose();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);

    this.reliefTexture?.dispose();
    this.satelliteTexture?.dispose();
    this.stoneBumpTexture.dispose();
    this.shadowTexture.dispose();
    this.envTexture.dispose();

    disposeObject3DTree(this.scene);
    this.renderer.dispose();

    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
