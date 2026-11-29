import { Filters, Listing, Place, SearchState } from './stayzTypes';
import { distKm } from './stayzDistance';
import { startingPrice } from './stayzPricing';
import { hasCoordinates } from './stayzCoordinates';

export const AMENITIES = ['WiFi', 'Air conditioning', 'Kitchen', 'Parking', 'Pool', 'Washer', 'TV', 'Workspace', 'Gym', 'Elevator', 'Balcony', 'Pet friendly', 'Security', 'Beach access', 'Breakfast available'];

export const PROPERTY_TYPES = ['Hotel', 'Resort', 'Apartment', 'Guesthouse', 'Villa'] as const;

export const HOURLY_OPTIONS = [1, 2, 3, 6, 8];

export const defaultFilters = (): Filters => ({ types: [], minPrice: 0, maxPrice: Number.POSITIVE_INFINITY, amenities: [], freeCancel: false, sort: 'recommended' });

export const isInspected = (l: Listing) => l.inspected === true;

export const distanceFrom = (l: Listing, place: Place | null) => (place && hasCoordinates(l) && hasCoordinates(place) ? distKm(place.lat, place.lng, l.lat, l.lng) : null);

export const applyFilters = (list: Listing[], f: Filters, s: SearchState) =>
  list.filter(l => {
    if (s.adults + s.children > l.guests) return false;
    if (s.place && hasCoordinates(s.place)) {
      const distance = distanceFrom(l, s.place);
      if (distance === null || distance > 50) return false;
    }
    const p = startingPrice(l, s.mode, s.hours, s.windowIndex).amount;
    if (f.types.length && !f.types.includes(l.type)) return false;
    if (p < f.minPrice || p > f.maxPrice) return false;
    if (f.amenities.some(a => !l.amenities.includes(a))) return false;
    if (f.freeCancel && !l.cxAllowed) return false;
    return true;
  });

export const sortListings = (list: Listing[], f: Filters, s: SearchState) => {
  const out = [...list];
  if (f.sort === 'price') out.sort((a, b) => startingPrice(a, s.mode, s.hours, s.windowIndex).amount - startingPrice(b, s.mode, s.hours, s.windowIndex).amount);
  else if (f.sort === 'rating') out.sort((a, b) => b.rating - a.rating);
  else if (f.sort === 'distance') out.sort((a, b) => (distanceFrom(a, s.place) ?? Infinity) - (distanceFrom(b, s.place) ?? Infinity));
  else out.sort((a, b) => Number(isInspected(b)) - Number(isInspected(a)) || b.rating - a.rating);
  return out;
};

export const filterCount = (f: Filters) => f.types.length + f.amenities.length + (f.freeCancel ? 1 : 0) + (f.minPrice > 0 || Number.isFinite(f.maxPrice) ? 1 : 0);
