import React, {useState} from 'react';
import {
  Bell,
  BellRing,
  Clock,
  MapPin,
  Music,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {Offer, Store} from '../types/deals';
import {
  formatCountdownCatalan,
  formatDistanceCatalan,
  formatExpiryDeadlineCatalan,
  getUrgencyLabel,
  getUrgencyTier,
} from '../utils/geoAndTime';

interface DealCardProps {
  offer: Offer;
  store: Store;
  distanceKm: number;
  nowMs: number;
  isSaved: boolean;
  isPlayingMusic: boolean;
  onToggleSave: (offerId: string) => void;
  onToggleMusic: (store: Store) => void;
  onSelectStore: (storeId: string) => void;
}

export const DealCard: React.FC<DealCardProps> = ({
  offer,
  store,
  distanceKm,
  nowMs,
  isSaved,
  isPlayingMusic,
  onToggleSave,
  onToggleMusic,
  onSelectStore,
}) => {
  const [imgError, setImgError] = useState(false);
  const tier = getUrgencyTier(offer.expiresAtMs, nowMs);
  const countdown = formatCountdownCatalan(offer.expiresAtMs, nowMs);
  const deadline = formatExpiryDeadlineCatalan(offer.expiresAtMs);

  const urgencyStyles =
    tier === 'urgent'
      ? 'text-red-700 bg-red-50/70'
      : tier === 'soon'
      ? 'text-amber-800 bg-amber-50/70'
      : 'text-emerald-800 bg-emerald-50/70';

  return (
    <article className="group rounded-2xl border border-slate-200 bg-white overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md flex flex-col">
      {/* Visual container: 4:3 */}
      <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
        {offer.imageUrl && !imgError ? (
          <img
            src={offer.imageUrl}
            alt={`${offer.brand} — ${offer.title}`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200 p-6 text-center">
            <span className="font-display text-3xl font-bold tracking-tight text-slate-800">
              {offer.brand}
            </span>
            <span className="mt-1 text-xs font-medium text-slate-500">
              {offer.category}
            </span>
            <span className="mt-4 font-mono-num text-2xl font-bold text-[#2563EB]">
              -{offer.discountPercent}%
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => onToggleSave(offer.id)}
          aria-label={
            isSaved
              ? `Treure avís de ${offer.title}`
              : `Activar avís per a ${offer.title}`
          }
          className={`absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
            isSaved
              ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-sm'
              : 'bg-white/95 border-slate-200 text-slate-700 hover:bg-white hover:text-slate-900'
          }`}
        >
          {isSaved ? (
            <BellRing className="h-4 w-4" />
          ) : (
            <Bell className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Content */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Clean unboxed metadata row */}
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="truncate">
              <strong className="font-semibold text-slate-900">
                {offer.brand}
              </strong>{' '}
              <span aria-hidden="true">·</span> {offer.category}
            </span>
            <span className="font-mono-num font-semibold text-slate-800 shrink-0">
              {formatDistanceCatalan(distanceKm)}
            </span>
          </div>

          <h3 className="mt-1.5 text-base font-bold text-slate-900 leading-snug">
            {offer.title}
          </h3>
          <p className="mt-1 text-sm text-slate-600 line-clamp-2">
            {offer.subtitle}
          </p>

          {/* Urgency & Expiry bar */}
          <div
            className={`mt-4 rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs ${urgencyStyles}`}
          >
            <div className="flex items-center gap-1.5 font-semibold min-w-0">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{getUrgencyLabel(tier)}</span>
            </div>
            <span className="font-mono-num font-bold shrink-0">
              {countdown}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {deadline} · {offer.sizesSummary}
          </p>
        </div>

        {/* Store, Music & Price footer */}
        <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold text-slate-900 font-mono-num">
                {offer.offerPrice} €
              </span>
              <span className="text-xs text-slate-400 line-through font-mono-num">
                {offer.originalPrice} €
              </span>
            </div>
            <span className="text-xs font-bold text-[#2563EB] font-mono-num">
              -{offer.discountPercent}% dte.
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
            <button
              type="button"
              onClick={() => onSelectStore(store.id)}
              title={store.address}
              className="inline-flex items-start gap-1.5 text-left font-medium text-slate-700 hover:text-[#2563EB] transition-colors min-w-0"
            >
              <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
              <span className="min-w-0">
                <span className="block font-semibold text-slate-800 truncate underline-offset-2 hover:underline">
                  {store.name}
                </span>
                <span className="block text-[11px] text-slate-500 truncate">
                  {store.address}
                </span>
              </span>
            </button>

            {store.hasBackgroundMusic ? (
              <button
                type="button"
                onClick={() => onToggleMusic(store)}
                title={store.musicGenre}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                  isPlayingMusic
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {isPlayingMusic ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <Music className="h-3.5 w-3.5 text-[#2563EB]" />
                )}
                <span>{isPlayingMusic ? 'Sonant' : 'Música'}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs text-slate-400 shrink-0">
                <VolumeX className="h-3.5 w-3.5" />
                <span>Sense música</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
