import { useEffect, useState } from 'react';
import { ArrowLeft, MapPin, Navigation, X } from 'lucide-react';
import { fetchLandmarkPhoto } from '../services/dataLoader';
import type { Landmark } from '../types/ibb';

interface LandmarkCardProps {
  landmark: Landmark;
  onClose: () => void;
  onFlyTo: (landmark: Landmark) => void;
  onNext: () => void;
}

function HeritageIllustration({ title }: { title: string }) {
  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-lg border border-[#34422c] bg-[#1b2718]"
      aria-label={`رسم توضيحي لمعمار ${title}`}
    >
      <svg
        viewBox="0 0 240 160"
        className="h-full w-full object-cover"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ibb-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#263829" />
            <stop offset="100%" stopColor="#141e13" />
          </linearGradient>
        </defs>
        <rect width="240" height="160" fill="url(#ibb-sky)" />
        {/* Distant Jabal Ba'dan terraced mountains */}
        <path
          d="M0 112 L48 76 L96 96 L152 60 L204 88 L240 72 L240 160 L0 160 Z"
          fill="#22331f"
        />
        <path
          d="M0 128 L65 104 L125 118 L185 95 L240 114 L240 160 L0 160 Z"
          fill="#192616"
        />
        {/* Yemeni stone tower house & dome silhouette */}
        <rect x="66" y="72" width="44" height="68" fill="#5b5344" rx="1" />
        <rect x="64" y="68" width="48" height="6" fill="#e9dcc3" />
        <rect x="114" y="84" width="36" height="56" fill="#4f483b" rx="1" />
        <path d="M132 62 C118 62 114 78 114 84 L150 84 C150 78 146 62 132 62 Z" fill="#efe6d2" />
        <rect x="158" y="54" width="12" height="86" fill="#e9dcc3" />
        <circle cx="164" cy="48" r="7" fill="#efe6d2" />
        <line x1="164" y1="36" x2="164" y2="42" stroke="#e8b84a" strokeWidth="2" />
        {/* Qamariya arched windows */}
        <path d="M77 92 A5 5 0 0 1 87 92 L87 99 L77 99 Z" fill="#e8b84a" fillOpacity="0.85" />
        <path d="M93 92 A5 5 0 0 1 103 92 L103 99 L93 99 Z" fill="#e8b84a" fillOpacity="0.85" />
        <path d="M77 112 A5 5 0 0 1 87 112 L87 119 L77 119 Z" fill="#e8b84a" fillOpacity="0.6" />
        <path d="M93 112 A5 5 0 0 1 103 112 L103 119 L93 119 Z" fill="#e8b84a" fillOpacity="0.6" />
      </svg>
    </div>
  );
}

export function LandmarkCard({
  landmark,
  onClose,
  onFlyTo,
  onNext,
}: LandmarkCardProps) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [loadingPhoto, setLoadingPhoto] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setPhotoUrl(null);
    setPhotoFailed(false);
    setLoadingPhoto(true);

    fetchLandmarkPhoto(landmark, controller.signal)
      .then((url) => {
        if (!controller.signal.aborted) {
          setPhotoUrl(url);
          setLoadingPhoto(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLoadingPhoto(false);
        }
      });

    return () => controller.abort();
  }, [landmark]);

  return (
    <section
      aria-label={`تفاصيل ${landmark.name}`}
      data-testid="landmark-detail-card"
      className="pointer-events-auto w-full rounded-xl border border-[#3e5034] bg-[#141d12]/96 p-3 shadow-2xl sm:p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch sm:gap-4">
        {/* Media Frame */}
        <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-lg sm:h-auto sm:w-44">
          {photoUrl && !photoFailed ? (
            <img
              src={photoUrl}
              alt={landmark.name}
              referrerPolicy="no-referrer"
              onError={() => setPhotoFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <HeritageIllustration title={landmark.name} />
          )}
        </div>

        {/* Editorial Details */}
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-[#eef2e6] sm:text-lg truncate">
                {landmark.name}
              </h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#a9b79b]">
                <span>{landmark.kindLabel}</span>
                {landmark.elevationM ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      ارتفاع {landmark.elevationM} م
                    </span>
                  </>
                ) : null}
                {landmark.era ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{landmark.era}</span>
                  </>
                ) : null}
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular" dir="ltr">
                  {landmark.lat.toFixed(4)}°N, {landmark.lon.toFixed(4)}°E
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={`إغلاق تفاصيل ${landmark.name}`}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#3a4a31] bg-[#1a2517] text-[#eef2e6] transition-colors hover:border-[#e8b84a]/70 hover:text-[#e8b84a] focus-visible:outline-2 focus-visible:outline-[#e8b84a] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs leading-relaxed text-[#d9e0ce] sm:text-sm line-clamp-3">
            {landmark.summary}
          </p>

          {landmark.architecturalNotes ? (
            <p className="text-xs text-[#a9b79b] line-clamp-1">
              الطراز: {landmark.architecturalNotes}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8fa080]">
              <MapPin className="h-3.5 w-3.5 text-[#e8b84a]" aria-hidden="true" />
              {loadingPhoto
                ? 'جارٍ التحقق من أرشيف ويكيميديا…'
                : photoUrl && !photoFailed
                  ? 'صورة أرشيفية من ويكيميديا كومنز'
                  : 'تمثيل تراثي ثلاثي الأبعاد'}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onFlyTo(landmark)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#e8b84a] px-3 py-1.5 text-xs font-semibold text-[#10170f] transition-colors hover:bg-[#f0c663] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8b84a] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تحليق للمعلم</span>
              </button>
              <button
                type="button"
                onClick={onNext}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#3a4a31] bg-[#1b2718] px-3 py-1.5 text-xs font-medium text-[#eef2e6] transition-colors hover:border-[#e8b84a]/60 focus-visible:outline-2 focus-visible:outline-[#e8b84a] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>التالي</span>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
