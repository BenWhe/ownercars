// How far a car is from a buyer, without giving away where the seller lives.
//
// Browse answers this for any point it's asked about, so an exact answer would
// let someone ask from several places and work back to the seller's postcode.
// Distances are therefore measured from the middle of a square about two miles
// across. However many times anyone asks, the square is all they can learn.

const CELL_LAT = 0.03; // about 2.1 miles
const CELL_LNG = 0.05; // about 2.1 miles in the middle of England

const middle = (value: number, cell: number) => (Math.floor(value / cell) + 0.5) * cell;

function milesBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

type Point = { latitude: number | null | undefined; longitude: number | null | undefined };

/** Whole miles from the buyer to roughly where the car is, or null if either isn't known. */
export function roughMiles(buyer: Point, car: Point): number | null {
  const parts = [buyer.latitude, buyer.longitude, car.latitude, car.longitude];
  if (parts.some((n) => n === null || n === undefined)) return null;
  const [bLat, bLng, cLat, cLng] = parts.map(Number);
  if (![bLat, bLng, cLat, cLng].every(Number.isFinite)) return null;
  return Math.round(milesBetween(bLat, bLng, middle(cLat, CELL_LAT), middle(cLng, CELL_LNG)));
}
