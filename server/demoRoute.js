import crypto from "crypto";

/**
 * Turn a stop name into a deterministic (x,y) point on a 800x500 canvas.
 * This makes the same input always produce the same “map”.
 */
export function stopToPoint(name, width = 800, height = 500, pad = 60) {
  const hash = crypto.createHash("sha256").update(name).digest();
  // Convert a few bytes to numbers
  const a = hash[0] / 255;
  const b = hash[1] / 255;
  const c = hash[2] / 255;
  const d = hash[3] / 255;

  const x = pad + (width - 2 * pad) * ((a * 0.6 + c * 0.4) % 1);
  const y = pad + (height - 2 * pad) * ((b * 0.6 + d * 0.4) % 1);
  return { x, y };
}

/**
 * Simple “fake optimization” option:
 * - keep start first, end last
 * - sort waypoints alphabetically to look “planned”
 * You can swap this with GPT-based sorting if you want.
 */
export function fakeOptimizeStops(start, waypoints, end) {
  const sorted = [...waypoints].sort((a, b) => a.localeCompare(b));
  return [start, ...sorted, end];
}

/**
 * Build an SVG “route image” (no Mapbox).
 * Returns a data URL usable directly as <img src="...">
 */
export function buildRouteSvg(stops, width = 800, height = 500) {
  const points = stops.map(s => ({ name: s, ...stopToPoint(s, width, height) }));

  // polyline points string
  const poly = points.map(p => `${p.x},${p.y}`).join(" ");

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <defs>
    <style>
      .bg { fill: #0b1220; }
      .grid { stroke: rgba(255,255,255,0.08); stroke-width: 1; }
      .route { fill: none; stroke: #ff3b30; stroke-width: 6; stroke-linecap: round; stroke-linejoin: round; }
      .node { fill: #ffffff; stroke: #111827; stroke-width: 2; }
      .label { fill: #e5e7eb; font-family: Arial, sans-serif; font-size: 14px; }
      .small { fill: #9ca3af; font-size: 12px; }
    </style>
  </defs>

  <rect class="bg" x="0" y="0" width="100%" height="100%"/>

  <!-- light grid -->
  ${Array.from({ length: 9 }).map((_, i) => {
    const x = (i + 1) * (width / 10);
    return `<line class="grid" x1="${x}" y1="0" x2="${x}" y2="${height}"/>`;
  }).join("")}
  ${Array.from({ length: 5 }).map((_, i) => {
    const y = (i + 1) * (height / 6);
    return `<line class="grid" x1="0" y1="${y}" x2="${width}" y2="${y}"/>`;
  }).join("")}

  <!-- route line -->
  <polyline class="route" points="${poly}" />

  <!-- nodes + labels -->
  ${points.map((p, idx) => {
    const tag = idx === 0 ? "START" : (idx === points.length - 1 ? "END" : `STOP ${idx}`);
    return `
      <circle class="node" cx="${p.x}" cy="${p.y}" r="10" />
      <text class="label" x="${p.x + 14}" y="${p.y - 8}">${escapeXml(p.name).slice(0, 24)}</text>
      <text class="small" x="${p.x + 14}" y="${p.y + 10}">${tag}</text>
    `;
  }).join("")}
</svg>
`.trim();

  // Encode as data URL
  const encoded = encodeURIComponent(svg)
    .replace(/'/g, "%27")
    .replace(/"/g, "%22");

  return `data:image/svg+xml;charset=utf-8,${encoded}`;
}

function escapeXml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function pick(arr, seed) {
  return arr[seed % arr.length];
}

function seededInt(str, mod) {
  // deterministic number from string
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h % mod;
}

export function buildFakeDirections(orderedStops) {
  const streetNames = ["Main St", "Pine Ave", "Market St", "1st St", "Oak Rd", "Cedar Blvd", "Sunset Dr"];
  const actions = ["Head", "Continue", "Slight right", "Slight left", "Turn right", "Turn left"];
  const bearings = ["north", "south", "east", "west", "northeast", "northwest", "southeast", "southwest"];

  const legs = [];
  let totalMeters = 0;
  let totalSeconds = 0;

  for (let i = 0; i < orderedStops.length - 1; i++) {
    const from = orderedStops[i];
    const to = orderedStops[i + 1];
    const legKey = `${from}__${to}`;

    // Fake distance: 1km–12km
    const meters = 1000 + seededInt(legKey, 11000);
    // Fake speed ~ 10–18 m/s => 22–40 mph
    const speed = 10 + (seededInt(legKey + "speed", 9)); 
    const seconds = Math.round(meters / speed);

    totalMeters += meters;
    totalSeconds += seconds;

    // Create 3–6 steps for this leg
    const stepCount = 3 + seededInt(legKey + "steps", 4);
    let remaining = meters;

    const steps = [];
    for (let s = 0; s < stepCount; s++) {
      // chunk distance
      const chunk = s === stepCount - 1 ? remaining : Math.max(200, Math.floor(remaining / (stepCount - s) * (0.6 + (seededInt(legKey + s, 40) / 100))));
      remaining = Math.max(0, remaining - chunk);

      const street = pick(streetNames, seededInt(legKey + "street" + s, 1000));
      const act = pick(actions, seededInt(legKey + "act" + s, 1000));
      const bearing = pick(bearings, seededInt(legKey + "bear" + s, 1000));

      let instruction;
      if (s === 0) {
        instruction = `${act} ${bearing} on ${street}`;
      } else if (s === stepCount - 1) {
        instruction = `Arrive near ${to}`;
      } else {
        // pick left/right sometimes
        const turn = (seededInt(legKey + "turn" + s, 10) < 5) ? "Turn left" : "Turn right";
        instruction = `In ${formatDistance(chunk)}, ${turn} onto ${street}`;
      }

      steps.push({
        instruction,
        distanceMeters: chunk,
        durationSeconds: Math.round(chunk / speed),
      });
    }

    legs.push({
      from,
      to,
      distanceMeters: meters,
      durationSeconds: seconds,
      steps
    });
  }

  return {
    totalDistanceMeters: totalMeters,
    totalDurationSeconds: totalSeconds,
    legs
  };
}

export function formatDistance(meters) {
  // US-style miles if larger, otherwise feet
  const miles = meters / 1609.34;
  if (miles >= 0.2) return `${miles.toFixed(1)} mi`;
  const feet = meters * 3.28084;
  return `${Math.round(feet)} ft`;
}
