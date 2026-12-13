import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CURATED_LANDMARKS } from './data/curatedLandmarks';
import {
  extractBuildingsAndRoads,
  extractLandmarks,
  filterLandmarks,
  generateCuratedUrbanFallback,
} from './geo/osmParser';
import { ControlDock } from './components/ControlDock';
import { LandmarkCard } from './components/LandmarkCard';
import { TopBar } from './components/TopBar';
import { IbbTerrainEngine } from './scene/IbbTerrainEngine';
import { loadLiveOverpass, loadLiveTerrain } from './services/dataLoader';
import type {
  Landmark,
  LandmarkCategory,
  LoadingStage,
  SceneSettings,
  SceneStats,
} from './types/ibb';

const INITIAL_SETTINGS: SceneSettings = {
  showBuildings: true,
  showRoads: true,
  showLandmarks: true,
  terrainStyle: 'satellite',
  timeOfDay: 'noon',
  exaggeration: 1.4,
  autoRotate: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<IbbTerrainEngine | null>(null);

  const [settings, setSettings] = useState<SceneSettings>(INITIAL_SETTINGS);
  const [landmarks, setLandmarks] = useState<Landmark[]>(CURATED_LANDMARKS);
  const [selectedLandmark, setSelectedLandmark] = useState<Landmark | null>(
    null,
  );
  const [hoveredLandmark, setHoveredLandmark] = useState<Landmark | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<
    LandmarkCategory | 'all'
  >('all');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [loadingStage, setLoadingStage] = useState<LoadingStage>('terrain');
  const [contextLost, setContextLost] = useState(false);

  const fallbackUrban = useMemo(() => generateCuratedUrbanFallback(), []);
  const [stats, setStats] = useState<SceneStats>({
    totalBuildings: fallbackUrban.buildings.length,
    realHeightBuildings: 0,
    totalRoads: fallbackUrban.roads.length,
    landmarkCount: CURATED_LANDMARKS.length,
    terrainSource: 'procedural',
    osmSource: 'curated',
  });

  const handleSelectLandmark = useCallback((landmark: Landmark) => {
    setSelectedLandmark(landmark);
    setDockCollapsed(true);
    engineRef.current?.setSelectedLandmark(landmark.id);
    engineRef.current?.flyToLandmark(landmark);
  }, []);

  const handleHoverLandmark = useCallback((landmark: Landmark | null) => {
    setHoveredLandmark(landmark);
  }, []);

  // Store latest callbacks in ref so WebGL scene mounts once and never tears down on UI updates
  const callbacksRef = useRef({
    onSelectLandmark: handleSelectLandmark,
    onHoverLandmark: handleHoverLandmark,
  });
  callbacksRef.current.onSelectLandmark = handleSelectLandmark;
  callbacksRef.current.onHoverLandmark = handleHoverLandmark;

  // Mount Three.js engine once + stream live terrain & OSM data
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new IbbTerrainEngine(mountEl, INITIAL_SETTINGS, {
      onSelectLandmark: (lm) => callbacksRef.current.onSelectLandmark(lm),
      onHoverLandmark: (lm) => callbacksRef.current.onHoverLandmark(lm),
      onContextStatusChange: (lost) => setContextLost(lost),
    });
    engineRef.current = engine;

    // Seed immediate deterministic urban layer + curated landmarks so scene is vibrant right away
    engine.setUrbanData(fallbackUrban.buildings, fallbackUrban.roads);
    engine.setLandmarks(CURATED_LANDMARKS);

    let cancelled = false;

    (async () => {
      setLoadingStage('terrain');
      const liveTerrain = await loadLiveTerrain(7500);
      if (cancelled) return;
      if (liveTerrain) {
        engine.setTerrain(liveTerrain);
        setStats((prev) => ({ ...prev, terrainSource: 'live' }));
      }

      setLoadingStage('osm');
      const osmElements = await loadLiveOverpass(10000);
      if (cancelled) return;

      if (osmElements.length > 0) {
        const parsed = extractBuildingsAndRoads(osmElements);
        const mergedLandmarks = extractLandmarks(osmElements, CURATED_LANDMARKS);

        if (parsed.buildings.length > 0 || parsed.roads.length > 0) {
          engine.setUrbanData(parsed.buildings, parsed.roads);
        }
        engine.setLandmarks(mergedLandmarks);
        setLandmarks(mergedLandmarks);
        setStats((prev) => ({
          ...prev,
          totalBuildings:
            parsed.buildings.length || prev.totalBuildings,
          realHeightBuildings: parsed.realHeightCount,
          totalRoads: parsed.roads.length || prev.totalRoads,
          landmarkCount: mergedLandmarks.length,
          osmSource: 'live',
        }));
      }

      setLoadingStage('ready');
    })();

    return () => {
      cancelled = true;
      engine.dispose();
      engineRef.current = null;
    };
  }, [fallbackUrban]);

  // Sync settings updates to engine without recreating canvas
  useEffect(() => {
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  // Keyboard shortcuts: Escape closes card, H toggles dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        setSelectedLandmark(null);
        engineRef.current?.setSelectedLandmark(null);
      } else if (e.key === 'h' || e.key === 'H' || e.key === 'ا') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredLandmarks = useMemo(
    () => filterLandmarks(landmarks, searchQuery, categoryFilter),
    [landmarks, searchQuery, categoryFilter],
  );

  const handleUpdateSettings = useCallback((partial: Partial<SceneSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleResetCamera = useCallback(() => {
    setSelectedLandmark(null);
    engineRef.current?.setSelectedLandmark(null);
    engineRef.current?.resetCamera();
  }, []);

  const handleCloseCard = useCallback(() => {
    setSelectedLandmark(null);
    setDockCollapsed(false);
    engineRef.current?.setSelectedLandmark(null);
  }, []);

  const handleNextLandmark = useCallback(() => {
    const pool = filteredLandmarks.length > 0 ? filteredLandmarks : landmarks;
    if (pool.length === 0) return;
    if (!selectedLandmark) {
      handleSelectLandmark(pool[0]);
      return;
    }
    const idx = pool.findIndex((l) => l.id === selectedLandmark.id);
    const next = pool[(idx + 1) % pool.length];
    handleSelectLandmark(next);
  }, [filteredLandmarks, landmarks, selectedLandmark, handleSelectLandmark]);

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#10170f] text-[#eef2e6]"
      data-scene-ready={loadingStage === 'ready' ? 'true' : 'false'}
      data-terrain-source={stats.terrainSource}
      data-osm-source={stats.osmSource}
      data-selected-landmark={selectedLandmark?.id ?? ''}
    >
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        data-testid="ibb-webgl-canvas"
        className="absolute inset-0 h-full w-full"
      />

      {contextLost ? (
        <div
          role="alert"
          className="absolute inset-0 z-40 flex items-center justify-center bg-[#10170f]/95 p-6 text-center"
        >
          <div className="max-w-sm rounded-xl border border-[#3e5034] bg-[#141d12] p-6">
            <h2 className="font-display text-lg font-bold text-[#eef2e6]">
              تم إيقاف سياق الرسوميات مؤقتاً
            </h2>
            <p className="mt-2 text-sm text-[#a9b79b]">
              يرجى إعادة تحميل الصفحة لاستعادة العرض ثلاثي الأبعاد.
            </p>
          </div>
        </div>
      ) : null}

      <TopBar
        loadingStage={loadingStage}
        stats={stats}
        onResetCamera={handleResetCamera}
        hoveredLandmarkName={hoveredLandmark?.name ?? null}
      />

      {/* Unified Bottom Stack: Dossier Card (when selected) + Collapsible Control Dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 mx-auto flex w-full max-w-[820px] flex-col items-center gap-2.5 px-3 sm:bottom-4 sm:px-4">
        {selectedLandmark ? (
          <LandmarkCard
            landmark={selectedLandmark}
            onClose={handleCloseCard}
            onFlyTo={(lm) => engineRef.current?.flyToLandmark(lm)}
            onNext={handleNextLandmark}
          />
        ) : null}

        <ControlDock
          landmarks={filteredLandmarks}
          selectedLandmarkId={selectedLandmark?.id ?? null}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          categoryFilter={categoryFilter}
          onCategoryChange={setCategoryFilter}
          onSelectLandmark={handleSelectLandmark}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onZoomIn={() => engineRef.current?.zoomBy(0.75)}
          onZoomOut={() => engineRef.current?.zoomBy(1.3)}
          collapsed={dockCollapsed}
          onToggleCollapsed={() => setDockCollapsed((prev) => !prev)}
        />
      </div>
    </div>
  );
}
