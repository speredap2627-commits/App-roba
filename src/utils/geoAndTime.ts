import {UrgencyTier} from '../types/deals';

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceCatalan(km: number): string {
  if (km < 1) {
    return `${Math.max(50, Math.round(km * 1000))} m`;
  }
  return `${km.toFixed(1).replace('.', ',')} km`;
}

export function getUrgencyTier(expiresAtMs: number, nowMs: number): UrgencyTier {
  const diffHours = (expiresAtMs - nowMs) / (1000 * 60 * 60);
  if (diffHours <= 6) return 'urgent';
  if (diffHours <= 48) return 'soon';
  return 'plenty';
}

export function formatCountdownCatalan(expiresAtMs: number, nowMs: number): string {
  const diffMs = Math.max(0, expiresAtMs - nowMs);
  const totalMinutes = Math.floor(diffMs / 60000);
  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);

  if (diffMs === 0) return 'Caducada';
  if (totalHours < 1) {
    const secs = Math.floor((diffMs % 60000) / 1000);
    return `${totalMinutes}m ${secs.toString().padStart(2, '0')}s`;
  }
  if (totalHours < 24) {
    const mins = totalMinutes % 60;
    return `${totalHours}h ${mins.toString().padStart(2, '0')}m`;
  }
  if (days < 2) {
    const hrs = totalHours % 24;
    return `${days}d ${hrs}h`;
  }
  return `${days} dies`;
}

export function formatExpiryDeadlineCatalan(expiresAtMs: number): string {
  const date = new Date(expiresAtMs);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow =
    date.getDate() === tomorrow.getDate() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getFullYear() === tomorrow.getFullYear();

  const timeStr = date.toLocaleTimeString('ca-ES', {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (isToday) return `Fins avui a les ${timeStr}`;
  if (isTomorrow) return `Fins demà a les ${timeStr}`;

  const dateStr = date.toLocaleDateString('ca-ES', {
    day: 'numeric',
    month: 'short',
  });
  return `Fins al ${dateStr} · ${timeStr}`;
}

export function getUrgencyLabel(tier: UrgencyTier): string {
  switch (tier) {
    case 'urgent':
      return 'Caduca avui';
    case 'soon':
      return 'Pròxima a caducar';
    case 'plenty':
      return 'Encara tens temps';
  }
}
