import * as Location from 'expo-location';
import { Place } from './stayzTypes';
import { hasCoordinates } from './stayzCoordinates';

export type LocationResult = { status: 'granted'; place: Place } | { status: 'denied' } | { status: 'unavailable' };

const within = async <T,>(operation: Promise<T>, milliseconds: number): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([operation, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Location lookup timed out')), milliseconds);
    })]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export const getCurrentPlace = async (): Promise<LocationResult> => {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') return { status: 'denied' };

    // Prefer a fresh GPS fix, but fall back to the device's last known fix if GPS is slow/unavailable.
    let position: Location.LocationObject | null = null;
    try {
      position = await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 10000);
    } catch {
      position = await within(Location.getLastKnownPositionAsync({ maxAge: 300000, requiredAccuracy: 2000 }), 3000);
    }
    if (!position?.coords || !hasCoordinates({ lat: position.coords.latitude, lng: position.coords.longitude })) {
      return { status: 'unavailable' };
    }

    const { latitude, longitude } = position.coords;
    let label = 'Current location';
    let sub: string | undefined;
    try {
      const [geocoded] = await within(Location.reverseGeocodeAsync({ latitude, longitude }), 3000);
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

export const geocodePlace = async (query: string): Promise<Place[]> => {
  const cleanQuery = query.trim();
  if (cleanQuery.length < 3) return [];

  // Photon provides live place suggestions while the user types, without requiring an API key.
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(cleanQuery)}&limit=5`,
      { headers: { Accept: 'application/json' }, signal: controller.signal },
    );
    if (response.ok) {
      const data = (await response.json()) as {
        features?: {
          geometry?: { coordinates?: [number, number] };
          properties?: { name?: string; city?: string; district?: string; state?: string; country?: string; postcode?: string };
        }[];
      };
      const suggestions = (data.features ?? []).flatMap(feature => {
        const coordinates = feature.geometry?.coordinates;
        const properties = feature.properties;
        if (!coordinates || !properties || !hasCoordinates({ lat: coordinates[1], lng: coordinates[0] })) return [];
        const label = properties.name || properties.city || properties.district || cleanQuery;
        const sub = [properties.city && properties.city !== label ? properties.city : undefined, properties.state, properties.country]
          .filter(Boolean)
          .filter((value, index, all) => all.indexOf(value) === index)
          .join(', ');
        return [{ label, sub: sub || properties.country, lat: coordinates[1], lng: coordinates[0] }];
      });
      if (suggestions.length) return suggestions;
    }
  } catch {
    // Fall through to the device geocoder if the online suggestion service is unavailable.
  } finally {
    clearTimeout(deadline);
  }

  try {
    const results = await within(Location.geocodeAsync(cleanQuery), 8000);
    const out: Place[] = [];
    for (const result of results.slice(0, 5)) {
      if (!hasCoordinates({ lat: result.latitude, lng: result.longitude })) continue;
      let sub: string | undefined;
      try {
        const [g] = await within(Location.reverseGeocodeAsync({ latitude: result.latitude, longitude: result.longitude }), 2000);
        sub = g ? [g.city || g.subregion || g.region, g.country].filter(Boolean).join(', ') : undefined;
      } catch {
        sub = undefined;
      }
      out.push({ label: cleanQuery, sub, lat: result.latitude, lng: result.longitude });
    }
    return out;
  } catch {
    return [];
  }
};
