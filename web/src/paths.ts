/** `/runs` query. The location is rounded to 2 decimals (about 1 km): ranking does not need more, and a precise position in a URL is personal data. */
export function runsPath(from?: { lat: number; lon: number }): string {
  return from ? `/runs?lat=${from.lat.toFixed(2)}&lon=${from.lon.toFixed(2)}` : '/runs';
}
