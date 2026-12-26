// Turns map coordinates into a written address with OpenStreetMap's free Nominatim service.
// Called from our server (never the browser) so we can identify the app as their usage policy asks,
// and so customers' coordinates are only sent when they tap "Use my current location".
const ENDPOINT = "https://nominatim.openstreetmap.org/reverse";

export async function reverseGeocode(lat, lng) {
  const url = `${ENDPOINT}?format=jsonv2&addressdetails=1&zoom=18&lat=${lat}&lon=${lng}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "MaharajaFoodOrdering/1.0 (restaurant ordering app)", "Accept-Language": "en" },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Address lookup failed (${res.status})`);
  const j = await res.json();
  const a = j.address || {};
  // Most specific first: building / house, road, locality, area, city
  const parts = [
    [a.house_number, a.building || a.amenity].filter(Boolean).join(", "),
    a.road || a.pedestrian || a.residential,
    a.neighbourhood || a.quarter,
    a.suburb || a.village || a.hamlet,
    a.city || a.town || a.county,
  ].filter(Boolean);
  const unique = parts.filter((p, i) => parts.indexOf(p) === i);
  const pincode = /^\d{6}$/.test(a.postcode || "") ? a.postcode : "";
  return {
    line: unique.join(", ").slice(0, 240),
    area: a.suburb || a.neighbourhood || a.village || a.city || "",
    pincode,
    display: j.display_name || "",
  };
}
