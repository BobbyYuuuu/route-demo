import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

import { makeOpenAI, routeSummaryWithGPT } from "./openai.js";
import { fakeOptimizeStops, buildRouteSvg, buildFakeDirections } from "./demoRoute.js";


const app = express();
app.use(cors());
app.use(express.json());
// Serve the React build in production
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const clientDistPath = path.join(__dirname, "..", "client", "dist");
app.use(express.static(clientDistPath));

const openai = makeOpenAI();

function fakeDistanceAndTime(stops) {
  // Fake numbers for demo (based on stop count)
  const legs = Math.max(1, stops.length - 1);
  const distanceMeters = legs * 4200 + stops.join("").length * 12; // nonsense but stable-ish
  const durationSeconds = legs * 600 + stops.join("").length * 2;
  return { distanceMeters, durationSeconds };
}

async function buildDemoRoute({ start, waypoints, end }) {
  const orderedStops = fakeOptimizeStops(start, waypoints, end);

  // generate fake turn-by-turn directions
  const directions = buildFakeDirections(orderedStops);

  // SVG “route image”
  const mapImageUrl = buildRouteSvg(orderedStops);

  // GPT summary (optional)
  const routeData = {
    distanceMeters: directions.totalDistanceMeters,
    durationSeconds: directions.totalDurationSeconds,
    orderedStops
  };
  const gptText = await routeSummaryWithGPT(openai, {
    ...routeData,
    directions // give GPT the steps too
  });

  return {
    routeData,
    directions,
    mapImageUrl,
    gptText
  };
}


/** TAB 1 */
app.post("/api/route", async (req, res) => {
  try {
    const { start, waypoints = [], end } = req.body;
    if (!start || !end) return res.status(400).json({ error: "start and end are required" });

    const result = await buildDemoRoute({ start, waypoints, end });
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** TAB 2 */
app.post("/api/routes/multi", async (req, res) => {
  try {
    const { starts = [], waypoints = [], end } = req.body;
    if (!Array.isArray(starts) || starts.length === 0) return res.status(400).json({ error: "starts required" });
    if (!end) return res.status(400).json({ error: "end required" });

    const routes = [];
    for (const s of starts) {
      routes.push(await buildDemoRoute({ start: s, waypoints, end }));
    }
    res.json({ routes });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** TAB 3 */
app.post("/api/routes/assign", async (req, res) => {
  try {
    const { n, candidateStarts = [], waypoints = [], end } = req.body;
    if (!n || n <= 0) return res.status(400).json({ error: "n must be > 0" });
    if (candidateStarts.length < n) return res.status(400).json({ error: "candidateStarts must be >= n" });
    if (!end) return res.status(400).json({ error: "end required" });

    // Demo heuristic: pick first n alphabetically (simple + deterministic)
    const chosenStarts = [...candidateStarts].sort((a, b) => a.localeCompare(b)).slice(0, n);

    const routes = [];
    for (const s of chosenStarts) {
      routes.push(await buildDemoRoute({ start: s, waypoints, end }));
    }

    res.json({ chosenStarts, routes });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
// SPA fallback: serve React's index.html for any non-API route
app.get("*", (req, res) => {
  res.sendFile(path.join(clientDistPath, "index.html"));
});

app.listen(process.env.PORT || 3000, () => {
  console.log("Demo server running on port", process.env.PORT || 3000);
});
