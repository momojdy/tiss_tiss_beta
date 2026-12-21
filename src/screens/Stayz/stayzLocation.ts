import * as Location from 'expo-location';
import { Place } from './stayzTypes';

export type LocationResult = { status: 'granted'; place: Place } | { status: 'denied' } | { status: 'unavailable' };

async function deadline<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try { return await Promise.race([work, new Promise<T>((_, reject) => { timer = setTimeout(() => reject(Error('Location timeout')), ms); })]); }
  finally { clearTimeout(timer); }
}

export const getCurrentPlace = async (): Promise<LocationResult> => {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') return { status: 'denied' };

    // Prefer a fresh GPS fix, but fall back to the device's last known fix if GPS is slow/unavailable.
    let position: Location.LocationObject | null = null;
    try {
      position = await deadline(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 8000);
    } catch {
      position = await deadline(Location.getLastKnownPositionAsync({ maxAge: 300000, requiredAccuracy: 1000 }), 2500);
    }
    if (!position?.coords || !Number.isFinite(position.coords.latitude) || !Number.isFinite(position.coords.longitude)) {
      return { status: 'unavailable' };
    }

    const { latitude, longitude } = position.coords;
    let label = 'Current location';
    let sub: string | undefined;
    try {
      const [geocoded] = await deadline(Location.reverseGeocodeAsync({ latitude, longitude }), 2500);
      if (geocoded) {
        const area = geocoded.city || geocoded.subregion || geocoded.district || geocoded.region || geocoded.name;
        const country = geocoded.country;
        const placeName = [area, country].filter(Boolean).filter((value, index, all) => all.indexOf(value) === index).join(', ');
        if (placeName) sub = placeName;
      }
    } catch {
      // GPS coordinates are still useful even when reverse geocoding is unavailable.
    }
    return { status: 'granted', place: { label, sub, lat: latitude, lng: longitude, current: true } };
  } catch {
    return { status: 'unavailable' };
  }
};
