/** Decodes Google's encoded polyline format, which Strava uses for route maps. */
export function decodePolyline(encoded: string): [number, number][] {
  const points: [number, number][] = [];
  let index = 0, lat = 0, lng = 0;
  const next = () => {
    let shift = 0, result = 0, byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    lat += next();
    lng += next();
    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

/** Reduces a GPS track to a small shape centered in a 0-100 box, dropping the real location. */
export function routeShape(track: [number, number][], maxPoints = 80): [number, number][] | null {
  if (track.length < 2) return null;
  const step = Math.max(1, (track.length - 1) / (maxPoints - 1));
  const count = Math.min(track.length, maxPoints);
  const squash = Math.cos(((track[0]?.[0] ?? 0) * Math.PI) / 180);
  const flat = Array.from({ length: count }, (_, i) => track[Math.min(track.length - 1, Math.round(i * step))]!).map(([lat, lng]) => [lng * squash, -lat] as const);
  const xs = flat.map((p) => p[0]), ys = flat.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const span = Math.max(x1 - x0, y1 - y0);
  if (!span) return null;
  const place = (v: number, low: number, high: number) => Math.round((50 + ((v - (low + high) / 2) / span) * 100) * 10) / 10;
  return flat.map(([x, y]) => [place(x, x0, x1), place(y, y0, y1)]);
}
