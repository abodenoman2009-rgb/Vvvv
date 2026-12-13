import { Compass, RotateCcw } from 'lucide-react';
import type { LoadingStage, SceneStats } from '../types/ibb';

interface TopBarProps {
  loadingStage: LoadingStage;
  stats: SceneStats;
  onResetCamera: () => void;
  hoveredLandmarkName: string | null;
}

function formatCount(count: number, singular: string, pluralFew: string): string {
  const mod100 = count % 100;
  const label = mod100 >= 3 && mod100 <= 10 ? pluralFew : singular;
  return `${count.toLocaleString('ar-EG')} ${label}`;
}

export function TopBar({
  loadingStage,
  stats,
  onResetCamera,
  hoveredLandmarkName,
}: TopBarProps) {
  const statusLabel =
    loadingStage === 'terrain'
      ? 'جارٍ تحميل بيانات الارتفاع والأقمار الصناعية…'
      : loadingStage === 'osm'
        ? 'جارٍ جلب المباني والطرق من خريطة الشارع المفتوحة…'
        : `${formatCount(stats.totalBuildings, 'مبنى', 'مبانٍ')} · ${formatCount(stats.landmarkCount, 'معلماً', 'معالم')}`;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 bg-gradient-to-b from-[#10170f]/95 via-[#10170f]/75 to-transparent px-4 py-3 sm:px-6">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-3 min-w-0">
          <Compass className="h-5 w-5 shrink-0 text-[#e8b84a]" aria-hidden="true" />
          <h1 className="font-display text-lg font-bold tracking-tight text-[#eef2e6] whitespace-nowrap shrink-0 sm:text-xl">
            إب ثلاثية الأبعاد
          </h1>
        </div>

        <p
          className="hidden md:block text-xs text-[#a9b79b] truncate max-w-md"
          aria-live="polite"
        >
          {hoveredLandmarkName ? `المعلم: ${hoveredLandmarkName}` : statusLabel}
        </p>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onResetCamera}
            aria-label="إعادة توسيط الكاميرا على مدينة إب"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#3f4f35] bg-[#162014] px-3.5 py-2 text-xs font-medium text-[#eef2e6] transition-colors hover:border-[#e8b84a]/70 hover:bg-[#1e2c1b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8b84a] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#e8b84a]" aria-hidden="true" />
            <span>إعادة التمركز</span>
          </button>
        </div>
      </div>
    </header>
  );
}
