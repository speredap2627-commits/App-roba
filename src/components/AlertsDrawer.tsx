import React, {useState} from 'react';
import {Bell, BellRing, Check, MapPin, Music, Send, X} from 'lucide-react';
import {ALL_BRANDS} from '../data/storesAndOffers';
import {AlertPreferences, BrandName, Offer, Store} from '../types/deals';
import {
  formatCountdownCatalan,
  formatDistanceCatalan,
  getUrgencyTier,
} from '../utils/geoAndTime';

interface AlertsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  preferences: AlertPreferences;
  onUpdatePreferences: (next: AlertPreferences) => void;
  matchingOffers: Array<{offer: Offer; store: Store; distanceKm: number}>;
  nowMs: number;
  onSelectStore: (storeId: string) => void;
}

export const AlertsDrawer: React.FC<AlertsDrawerProps> = ({
  isOpen,
  onClose,
  preferences,
  onUpdatePreferences,
  matchingOffers,
  nowMs,
  onSelectStore,
}) => {
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const toggleBrand = (brand: BrandName) => {
    const exists = preferences.favoriteBrands.includes(brand);
    const nextBrands = exists
      ? preferences.favoriteBrands.filter((b) => b !== brand)
      : [...preferences.favoriteBrands, brand];
    onUpdatePreferences({...preferences, favoriteBrands: nextBrands});
  };

  const triggerSystemNotification = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifFeedback(
        'El teu navegador no admet notificacions del sistema; rebràs els avisos aquí dins.'
      );
      return;
    }

    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }

    if (permission === 'granted') {
      onUpdatePreferences({...preferences, browserNotificationsEnabled: true});
      const topOffer = matchingOffers[0];
      const title = topOffer
        ? `Oferta urgent: -${topOffer.offer.discountPercent}% a ${topOffer.store.name}`
        : 'Avisos de RitmeSport activats';
      const body = topOffer
        ? `${topOffer.offer.title} (${topOffer.offer.offerPrice} €) · Caduca en ${formatCountdownCatalan(
            topOffer.offer.expiresAtMs,
            nowMs
          )} · A ${formatDistanceCatalan(topOffer.distanceKm)}`
        : 'T’avisarem quan una oferta esportiva propera estigui a punt de caducar.';

      try {
        new Notification(title, {
          body,
          icon: '/pwa-192x192.png',
        });
        setNotifFeedback('Avís enviat correctament al dispositiu.');
      } catch {
        setNotifFeedback('Avisos activats a l’aplicació.');
      }
    } else {
      setNotifFeedback(
        'Permís denegat al navegador. Pots consultar totes les alertes actives en aquesta pantalla.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alerts-drawer-title"
    >
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl border-l border-slate-200 flex flex-col">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BellRing className="h-5 w-5 text-[#2563EB]" />
            <h2
              id="alerts-drawer-title"
              className="text-lg font-bold text-slate-900"
            >
              Centre d’avisos d’ofertes
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Tancar avisos"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-7 flex-1">
          {/* Notification permission & test */}
          <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Notificacions push al dispositiu
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Rep una alerta immediata quan una oferta de les teves marques
                  estigui a punt de caducar o passis a prop d’una botiga.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void triggerSystemNotification()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Activar / Provar</span>
              </button>
            </div>
            {notifFeedback && (
              <p className="mt-2.5 text-xs font-medium text-[#2563EB]">
                {notifFeedback}
              </p>
            )}
          </section>

          {/* Preferences */}
          <section className="space-y-5">
            <div>
              <h3 className="text-xs font-semibold text-slate-500">
                Finestra d’urgència per avisar
              </h3>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {[
                  {hours: 6, label: 'Menys de 6 h'},
                  {hours: 24, label: 'Menys de 24 h'},
                  {hours: 72, label: 'Fins a 3 dies'},
                ].map((opt) => (
                  <button
                    key={opt.hours}
                    type="button"
                    onClick={() =>
                      onUpdatePreferences({
                        ...preferences,
                        onlyUrgentUnderHours: opt.hours,
                      })
                    }
                    className={`rounded-lg py-2 px-3 text-xs font-semibold border transition-colors min-h-[40px] ${
                      preferences.onlyUrgentUnderHours === opt.hours
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-500">
                Radi màxim de proximitat
              </h3>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {[
                  {km: 1.5, label: '1,5 km'},
                  {km: 3, label: '3 km'},
                  {km: 6, label: '6 km'},
                  {km: 50, label: 'Totes'},
                ].map((opt) => (
                  <button
                    key={opt.km}
                    type="button"
                    onClick={() =>
                      onUpdatePreferences({...preferences, maxDistanceKm: opt.km})
                    }
                    className={`rounded-lg py-2 px-2.5 text-xs font-semibold border transition-colors min-h-[40px] ${
                      preferences.maxDistanceKm === opt.km
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-500">
                  Marques esportives preferides
                </h3>
                {preferences.favoriteBrands.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePreferences({...preferences, favoriteBrands: []})
                    }
                    className="text-xs font-medium text-[#2563EB] hover:underline"
                  >
                    Mostrar totes
                  </button>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {ALL_BRANDS.map((brand) => {
                  const active = preferences.favoriteBrands.includes(brand);
                  return (
                    <button
                      key={brand}
                      type="button"
                      onClick={() => toggleBrand(brand)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors min-h-[36px] ${
                        active
                          ? 'bg-[#2563EB] border-[#2563EB] text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                      <span>{brand}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5">
              <div className="flex items-center gap-2.5">
                <Music className="h-4 w-4 text-[#2563EB] shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Preferència per música de fons
                  </p>
                  <p className="text-xs text-slate-500">
                    Avisa només de botigues amb ambient musical
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.preferMusicStores}
                onClick={() =>
                  onUpdatePreferences({
                    ...preferences,
                    preferMusicStores: !preferences.preferMusicStores,
                  })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  preferences.preferMusicStores
                    ? 'bg-[#2563EB]'
                    : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    preferences.preferMusicStores
                      ? 'translate-x-5'
                      : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* Live matched alerts */}
          <section>
            <h3 className="text-xs font-semibold text-slate-500">
              Alertes coincidents ara mateix ({matchingOffers.length})
            </h3>
            {matchingOffers.length === 0 ? (
              <div className="mt-3 rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                Cap oferta compleix tots els filtres d’alerta actuals. Amplia la
                finestra d’hores o la distància.
              </div>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {matchingOffers.map(({offer, store, distanceKm}) => {
                  const tier = getUrgencyTier(offer.expiresAtMs, nowMs);
                  return (
                    <div
                      key={offer.id}
                      className="p-3.5 bg-white hover:bg-slate-50 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-slate-900">
                            {offer.brand}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">
                            {formatDistanceCatalan(distanceKm)}
                          </span>
                          {store.hasBackgroundMusic && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#2563EB] font-medium">
                                ♪ Música
                              </span>
                            </>
                          )}
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
                          {offer.title}
                        </p>
                        <p
                          className={`mt-0.5 text-xs font-semibold tabular-nums ${
                            tier === 'urgent'
                              ? 'text-red-600'
                              : 'text-amber-700'
                          }`}
                        >
                          Caduca en{' '}
                          {formatCountdownCatalan(offer.expiresAtMs, nowMs)} ·{' '}
                          {offer.offerPrice} € (-{offer.discountPercent}%)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectStore(store.id);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 shrink-0 min-h-[36px]"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        <span>Botiga</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="sticky bottom-0 bg-white border-t border-slate-200 px-6 py-3.5 flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Bell className="h-3.5 w-3.5" />
            Preferències desades al dispositiu
          </span>
          <button
            type="button"
            onClick={onClose}
            className="font-semibold text-slate-900 hover:text-[#2563EB]"
          >
            Fet
          </button>
        </div>
      </div>
    </div>
  );
};
