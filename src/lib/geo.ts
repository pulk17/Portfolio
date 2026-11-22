/** Sphere vs WGS84-spheroid distance — the same two models ClickHouse#127764 exposes. */

const RAD = Math.PI / 180;
export const R_MEAN = 6371008.8; // IUGG mean Earth radius, m

/** great-circle distance on a sphere (haversine), metres */
export function sphereDist(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dφ = (lat2 - lat1) * RAD;
  const dλ = (lon2 - lon1) * RAD;
  const h = Math.sin(dφ / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dλ / 2) ** 2;
  return 2 * R_MEAN * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Geodesic distance on the WGS84 ellipsoid (Vincenty inverse), metres.
 * ponytail: Vincenty fails to converge for nearly-antipodal points (returns NaN);
 * Karney's method fixes that — swap it in if anyone picks antipodes.
 */
export function spheroidDist(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const a = 6378137;
  const f = 1 / 298.257223563;
  const b = (1 - f) * a;
  const L = (lon2 - lon1) * RAD;
  const U1 = Math.atan((1 - f) * Math.tan(lat1 * RAD));
  const U2 = Math.atan((1 - f) * Math.tan(lat2 * RAD));
  const sU1 = Math.sin(U1), cU1 = Math.cos(U1), sU2 = Math.sin(U2), cU2 = Math.cos(U2);

  let λ = L;
  for (let iter = 0; iter < 200; iter++) {
    const sλ = Math.sin(λ), cλ = Math.cos(λ);
    const sσ = Math.hypot(cU2 * sλ, cU1 * sU2 - sU1 * cU2 * cλ);
    if (sσ === 0) return 0; // coincident points
    const cσ = sU1 * sU2 + cU1 * cU2 * cλ;
    const σ = Math.atan2(sσ, cσ);
    const sα = (cU1 * cU2 * sλ) / sσ;
    const c2α = 1 - sα * sα;
    const c2σm = c2α === 0 ? 0 : cσ - (2 * sU1 * sU2) / c2α; // equatorial line
    const C = (f / 16) * c2α * (4 + f * (4 - 3 * c2α));
    const λPrev = λ;
    λ = L + (1 - C) * f * sα * (σ + C * sσ * (c2σm + C * cσ * (-1 + 2 * c2σm * c2σm)));
    if (Math.abs(λ - λPrev) < 1e-12) {
      const u2 = (c2α * (a * a - b * b)) / (b * b);
      const A = 1 + (u2 / 16384) * (4096 + u2 * (-768 + u2 * (320 - 175 * u2)));
      const B = (u2 / 1024) * (256 + u2 * (-128 + u2 * (74 - 47 * u2)));
      const dσ =
        B * sσ * (c2σm + (B / 4) * (cσ * (-1 + 2 * c2σm * c2σm) - (B / 6) * c2σm * (-3 + 4 * sσ * sσ) * (-3 + 4 * c2σm * c2σm)));
      return b * A * (σ - dσ);
    }
  }
  return NaN;
}
