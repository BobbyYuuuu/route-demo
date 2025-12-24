import fetch from "node-fetch";

const BASE = "https://api.mapbox.com";

export async function geocodeOne(q) {
  const url = `${BASE}/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json?limit=1&access_token=${process.env.MAPBOX_TOKEN}`;
  const r = await fetch(url);
  const j = await r.json();
  const f = j.features[0];
  return { name: f.place_name, lng: f.center[0], lat: f.center[1] };
}

export async function optimizeRoute(points) {
  const coords = points.map(p => `${p.lng},${p.lat}`).join(";");
  const url = `${BASE}/optimized-trips/v1/mapbox/driving/${coords}?source=first&destination=last&roundtrip=false&geometries=polyline6&access_token=${process.env.MAPBOX_TOKEN}`;
  const r = await fetch(url);
  return await r.json();
}

export function staticMapUrl({ geometry, centerLngLat }) {
  const enc = encodeURIComponent(geometry);
  return `${BASE}/styles/v1/mapbox/streets-v12/static/path-5+ff0000(${enc})/${centerLngLat[0]},${centerLngLat[1]},10/800x500?access_token=${process.env.MAPBOX_TOKEN}`;
}