import type { FireHotspot } from '../types/incident';
import { haversineDistanceKm } from './geo';

interface HotspotSnapshot {
  fetchedAt?: string;
  source?: string;
  count?: number;
  hotspots?: FireHotspot[];
}

export async function fetchThailandHotspots(): Promise<{
  hotspots: FireHotspot[];
  fetchedAt: string | null;
}> {
  try {
    const res = await fetch('./data/hotspots-th.json', { cache: 'no-cache' });
    if (!res.ok) return { hotspots: [], fetchedAt: null };
    const data = (await res.json()) as HotspotSnapshot;
    return {
      hotspots: Array.isArray(data.hotspots) ? data.hotspots : [],
      fetchedAt: data.fetchedAt || null,
    };
  } catch {
    return { hotspots: [], fetchedAt: null };
  }
}

export function getNearbyHotspots(
  hotspots: FireHotspot[],
  lat: number,
  lng: number,
  radiusKm = 50
): FireHotspot[] {
  return hotspots.filter((h) => haversineDistanceKm(lat, lng, h.lat, h.lng) <= radiusKm);
}
