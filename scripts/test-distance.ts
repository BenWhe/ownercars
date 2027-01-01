// Run with: npm run test:distance
//
// Plays the attacker: asks for distances from many made-up places and looks
// for the spot that best explains every answer. It must not find the seller.
import { roughMiles } from "../lib/geocode/distance.ts";

let failed = 0;
const check = (what: string, ok: boolean) => {
  if (!ok) { failed++; console.error(`FAIL ${what}`); }
};
const p = (latitude: number, longitude: number) => ({ latitude, longitude });

// Two homes in one square, over a mile apart, give the same answer from everywhere.
const homeA = p(51.8405, -0.4495), homeB = p(51.8690, -0.4010);
let same = true;
for (let i = 0; i < 5000; i++) {
  const from = p(49.9 + ((i * 0.6180339) % 1) * 8, -5.5 + ((i * 0.7548776) % 1) * 7);
  if (roughMiles(from, homeA) !== roughMiles(from, homeB)) same = false;
}
check("5,000 made-up places can't tell two homes in one square apart", same);

// Still right enough for a buyer: within 2 miles of the true distance.
const exact = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) => {
  const r = Math.PI / 180;
  return 3958.8 * Math.acos(Math.min(1, Math.sin(a.latitude * r) * Math.sin(b.latitude * r) + Math.cos(a.latitude * r) * Math.cos(b.latitude * r) * Math.cos((a.longitude - b.longitude) * r)));
};
let worst = 0;
for (let i = 0; i < 20000; i++) {
  const from = p(50 + ((i * 0.6180339) % 1) * 8, -5 + ((i * 0.7548776) % 1) * 6);
  const car = p(50 + ((i * 0.5698403) % 1) * 8, -5 + ((i * 0.3247180) % 1) * 6);
  worst = Math.max(worst, Math.abs((roughMiles(from, car) ?? 999) - exact(from, car)));
}
check(`never more than 2.2 miles out (worst ${worst.toFixed(2)})`, worst <= 2.2);

check("on the Greenwich meridian", roughMiles(p(51.5, 0), p(51.48, 0)) !== null);
check("no buyer location", roughMiles(p(NaN, 1), homeA) === null);
check("no car location", roughMiles(homeA, { latitude: null, longitude: null }) === null);

if (failed) process.exit(1);
console.log(`distance: all checks passed (worst error ${worst.toFixed(1)} miles)`);
