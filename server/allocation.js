import { CITY_COORDS, haversineKm } from '../src/data/indiaData.js';

/**
 * Automated driver allocation engine.
 * Ranks eligible drivers by:
 * 1. Exact city / nearest hub distance to pickup city
 * 2. Car type preference match
 * 3. Verified status & rating
 * 4. Seat availability
 */
export function allocateBestDriver({
  drivers,
  fromCity,
  toCity,
  mode = 'shared',
  passengers = 1,
  preferredCarType = 'Sabhi',
}) {
  const fromCoord = CITY_COORDS[fromCity];
  const seatsNeeded = mode === 'private' ? null : Math.max(1, Number(passengers) || 1);

  const candidates = (drivers || []).filter((d) => {
    if (mode === 'private') {
      return d.seatsLeft >= d.totalSeats;
    }
    return d.seatsLeft >= seatsNeeded;
  });

  if (candidates.length === 0) {
    return null;
  }

  const scored = candidates.map((d) => {
    const dCoord = CITY_COORDS[d.city];
    const distKm =
      fromCoord && dCoord ? Math.round(haversineKm(fromCoord, dCoord)) : 9999;
    const isExactFrom = d.city === fromCity;
    const isExactTo = d.city === toCity;
    const matchesCar =
      preferredCarType === 'Sabhi' || d.type === preferredCarType;

    // Higher score = better match
    let score = 0;
    if (isExactFrom) score += 500;
    else if (isExactTo) score += 260;
    else score += Math.max(0, 220 - distKm / 8);

    if (matchesCar) score += 140;
    if (d.verified) score += 60;
    if (d.allIndia) score += 25;
    score += (Number(d.rating) || 4.5) * 15;

    const reasons = [];
    if (isExactFrom) reasons.push(`Same city (${d.city})`);
    else if (isExactTo) reasons.push(`Destination hub (${d.city})`);
    else if (distKm < 9999) reasons.push(`${distKm} km away (${d.city})`);
    if (matchesCar && preferredCarType !== 'Sabhi') reasons.push(d.type);
    if (d.verified) reasons.push('Verified');
    reasons.push(`★${(Number(d.rating) || 4.8).toFixed(1)}`);
    reasons.push(`${d.seatsLeft} seats free`);

    return {
      driver: d,
      score,
      distanceFromPickupKm: distKm,
      reason: reasons.join(' • '),
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0];
}
