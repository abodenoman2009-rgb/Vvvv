import {
  Building2,
  ChevronDown,
  ChevronUp,
  Layers,
  Map as MapIcon,
  Mountain,
  RefreshCw,
  Route,
  Search,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  Landmark,
  LandmarkCategory,
  SceneSettings,
  TimeOfDayPreset,
} from '../types/ibb';

interface ControlDockProps {
  landmarks: Landmark[];
  selectedLandmarkId: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  categoryFilter: LandmarkCategory | 'all';
  onCategoryChange: (cat: LandmarkCategory | 'all') => void;
  onSelectLandmark: (landmark: Landmark) => void;
  settings: SceneSettings;
  onUpdateSettings: (partial: Partial<SceneSettings>) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

const CATEGORIES: Array<{ id: LandmarkCategory | 'all'; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'historic', label: 'تاريخية' },
  { id: 'nature', label: 'جبال وطبيعة' },
  { id: 'urban', label: 'حضرية' },
];

const TIME_PRESETS: Array<{ id: TimeOfDayPreset; label: string }> = [
  { id: 'morning', label: 'الصباح' },
  { id: 'noon', label: 'الظهيرة' },
  { id: 'golden', label: 'الغروب' },
];

export function ControlDock({
  landmarks,
  selectedLandmarkId,
  searchQuery,
  onSearchChange,
  categoryFilter,
  onCategoryChange,
  onSelectLandmark,
  settings,
  onUpdateSettings,
  onZoomIn,
  onZoomOut,
  collapsed,
  onToggleCollapsed,
}: ControlDockProps) {
  return (
    <div className="pointer-events-auto flex w-full flex-col items-center">
      {/* Collapse / Expand Handle */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'إظهار لوحة التحكم' : 'إخفاء لوحة التحكم'}
        className="mb-1.5 inline-flex min-h-8 items-center gap-1.5 rounded-t-lg border border-b-0 border-[#3d4e34] bg-[#141d12]/95 px-4 py-1 text-xs font-medium text-[#d6decb] transition-colors hover:text-[#e8b84a] focus-visible:outline-2 focus-visible:outline-[#e8b84a] whitespace-nowrap cursor-pointer"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5 text-[#e8b84a]" aria-hidden="true" />
            <span>إظهار الأدوات</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5 text-[#e8b84a]" aria-hidden="true" />
            <span>إخفاء الأدوات</span>
          </>
        )}
      </button>

      {!collapsed ? (
        <div
          data-testid="control-dock"
          className="w-full rounded-xl border border-[#3d4e34] bg-[#141d12]/95 p-3 shadow-2xl"
        >
          {/* Row 1: Category Filter + Search */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#2c3925]">
            <div
              className="flex items-center gap-1 rounded-lg bg-[#10170f] p-1"
              role="tablist"
              aria-label="تصنيف المعالم"
            >
              {CATEGORIES.map((cat) => {
                const active = categoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onCategoryChange(cat.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e8b84a] ${
                      active
                        ? 'bg-[#e8b84a] text-[#10170f]'
                        : 'text-[#a9b79b] hover:text-[#eef2e6]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <div className="relative flex-1 min-w-[160px] max-w-xs">
              <label htmlFor="landmark-search" className="sr-only">
                ابحث عن معلم في إب أو جبلة
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8fa080]"
                aria-hidden="true"
              />
              <input
                id="landmark-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="ابحث عن معلم…"
                className="h-9 w-full rounded-lg border border-[#35442d] bg-[#10170f] pr-8 pl-3 text-xs text-[#eef2e6] placeholder-[#7f8f72] focus:border-[#e8b84a] focus:outline-none"
              />
            </div>
          </div>

          {/* Row 2: Landmark Quick-Fly Buttons */}
          <div
            className="ibb-scroll flex items-center gap-2 overflow-x-auto py-2.5"
            aria-label="قائمة المعالم"
          >
            {landmarks.length > 0 ? (
              landmarks.map((lm) => {
                const isSelected = lm.id === selectedLandmarkId;
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => onSelectLandmark(lm)}
                    className={`min-h-9 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e8b84a] ${
                      isSelected
                        ? 'border-[#e8b84a] bg-[#e8b84a]/18 text-[#ffd978]'
                        : 'border-[#35442d] bg-[#192416] text-[#e5ebd9] hover:border-[#6a8158] hover:bg-[#202d1c]'
                    }`}
                  >
                    {lm.name}
                  </button>
                );
              })
            ) : (
              <span className="py-1 text-xs text-[#8fa080]">
                لا توجد معالم مطابقة لبحثك.
              </span>
            )}
          </div>

          {/* Row 3: Layers, Lighting, Exaggeration, Zoom */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#2c3925]">
            {/* Layer Toggles */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={settings.showBuildings}
                onClick={() =>
                  onUpdateSettings({ showBuildings: !settings.showBuildings })
                }
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e8b84a] ${
                  settings.showBuildings
                    ? 'border-[#7a9666] bg-[#24341e] text-[#eef2e6]'
                    : 'border-[#303d29] bg-[#10170f] text-[#8fa080]'
                }`}
              >
                <Building2 className="h-3.5 w-3.5 text-[#e8b84a]" aria-hidden="true" />
                <span>المباني</span>
              </button>

              <button
                type="button"
                aria-pressed={settings.showRoads}
                onClick={() =>
                  onUpdateSettings({ showRoads: !settings.showRoads })
                }
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e8b84a] ${
                  settings.showRoads
                    ? 'border-[#7a9666] bg-[#24341e] text-[#eef2e6]'
                    : 'border-[#303d29] bg-[#10170f] text-[#8fa080]'
                }`}
              >
                <Route className="h-3.5 w-3.5 text-[#e8b84a]" aria-hidden="true" />
                <span>الطرق</span>
              </button>

              <button
                type="button"
                aria-pressed={settings.showLandmarks}
                onClick={() =>
                  onUpdateSettings({ showLandmarks: !settings.showLandmarks })
                }
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e8b84a] ${
                  settings.showLandmarks
                    ? 'border-[#7a9666] bg-[#24341e] text-[#eef2e6]'
                    : 'border-[#303d29] bg-[#10170f] text-[#8fa080]'
                }`}
              >
                <Layers className="h-3.5 w-3.5 text-[#e8b84a]" aria-hidden="true" />
                <span>المعالم</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    terrainStyle:
                      settings.terrainStyle === 'satellite'
                        ? 'relief'
                        : 'satellite',
                  })
                }
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#3d4e34] bg-[#192416] px-2.5 py-1 text-xs font-medium text-[#eef2e6] transition-colors hover:border-[#e8b84a]/60 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e8b84a]"
              >
                <MapIcon className="h-3.5 w-3.5 text-[#e8b84a]" aria-hidden="true" />
                <span>
                  {settings.terrainStyle === 'satellite'
                    ? 'تصوير فضائي'
                    : 'تضاريس كونتورية'}
                </span>
              </button>
            </div>

            {/* Sun & Exaggeration & Camera Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex items-center gap-1 rounded-lg bg-[#10170f] p-1"
                role="group"
                aria-label="إضاءة الشمس"
              >
                <Sun
                  className="mx-1 h-3.5 w-3.5 text-[#e8b84a]"
                  aria-hidden="true"
                />
                {TIME_PRESETS.map((preset) => {
                  const active = settings.timeOfDay === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ timeOfDay: preset.id })}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e8b84a] ${
                        active
                          ? 'bg-[#2a3b24] text-[#ffd978]'
                          : 'text-[#a9b79b] hover:text-[#eef2e6]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <label className="hidden sm:flex items-center gap-2 rounded-lg border border-[#303d29] bg-[#10170f] px-2.5 py-1 text-[11px] text-[#a9b79b]">
                <Mountain className="h-3.5 w-3.5 text-[#e8b84a]" aria-hidden="true" />
                <span className="whitespace-nowrap">ارتفاع التضاريس</span>
                <input
                  type="range"
                  min={1}
                  max={2.4}
                  step={0.1}
                  value={settings.exaggeration}
                  onChange={(e) =>
                    onUpdateSettings({
                      exaggeration: parseFloat(e.target.value),
                    })
                  }
                  aria-label="مضاعفة ارتفاع التضاريس"
                  className="w-16 accent-[#e8b84a] cursor-pointer"
                />
                <span className="font-mono-tabular w-7 text-center text-[#eef2e6]">
                  {settings.exaggeration.toFixed(1)}×
                </span>
              </label>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-pressed={settings.autoRotate}
                  onClick={() =>
                    onUpdateSettings({ autoRotate: !settings.autoRotate })
                  }
                  aria-label="تدوير المشهد تلقائياً"
                  className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e8b84a] ${
                    settings.autoRotate
                      ? 'border-[#e8b84a] bg-[#e8b84a]/20 text-[#ffd978]'
                      : 'border-[#35442d] bg-[#192416] text-[#a9b79b] hover:text-[#eef2e6]'
                  }`}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">تدوير</span>
                </button>
                <button
                  type="button"
                  onClick={onZoomIn}
                  aria-label="تقريب الكاميرا"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#35442d] bg-[#192416] text-[#eef2e6] transition-colors hover:border-[#e8b84a]/60 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e8b84a]"
                >
                  <ZoomIn className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onZoomOut}
                  aria-label="إبعاد الكاميرا"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#35442d] bg-[#192416] text-[#eef2e6] transition-colors hover:border-[#e8b84a]/60 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e8b84a]"
                >
                  <ZoomOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
