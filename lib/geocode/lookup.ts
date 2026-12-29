import { placeName, type PostcodePlace } from "@/lib/geocode/placeName";

export interface GeocodeResult {
  postcode: string;
  latitude: number;
  longitude: number;
  nearest_town: string | null;
}

/**
 * Geocode a UK postcode via postcodes.io.
 * Returns null if the postcode is invalid or the service is unreachable.
 */
export async function geocodePostcode(postcode: string): Promise<GeocodeResult | null> {
  const encoded = encodeURIComponent(postcode.trim().toUpperCase());
  let data: {
    status?: number;
    result?: (PostcodePlace & { postcode: string; latitude: number; longitude: number }) | null;
  };
  try {
    const res = await fetch(`https://api.postcodes.io/postcodes/${encoded}`);
    data = await res.json();
  } catch {
    return null;
  }
  if (data.status !== 200 || !data.result) return null;
  const r = data.result;
  return {
    postcode: r.postcode,
    latitude: r.latitude,
    longitude: r.longitude,
    nearest_town: placeName(r),
  };
}
