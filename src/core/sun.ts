/** Sun position from date and place (NOAA method). Angles in degrees; azimuth clockwise from north. */
export function sunPosition(date: Date, lat: number, lon: number): { azimuth: number; altitude: number } {
  const rad = Math.PI / 180, d = date.getTime() / 86400000 + 2440587.5 - 2451545, T = d / 36525;
  const L0 = 280.46646 + 36000.76983 * T, M = (357.52911 + 35999.05029 * T) * rad;
  const C = (1.914602 - 0.004817 * T) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const lam = (L0 + C - 0.00569) * rad, eps = (23.439291 - 0.0130042 * T) * rad;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = (280.46061837 + 360.98564736629 * d) * rad, h = gmst + lon * rad - ra, p = lat * rad;
  const alt = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(h));
  const az = Math.atan2(-Math.sin(h), Math.tan(dec) * Math.cos(p) - Math.sin(p) * Math.cos(h));
  const a = alt / rad;
  const refraction = a > -1 ? 1.02 / Math.tan((a + 10.3 / (a + 5.11)) * rad) / 60 : 0;
  return { azimuth: ((az / rad) % 360 + 360) % 360, altitude: a + refraction };
}
