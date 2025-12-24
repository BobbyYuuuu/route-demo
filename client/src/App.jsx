import React, { useState } from "react";
import { postJSON } from "./api";

function linesToArray(text) {
  return text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

function Card({ title, children }) {
  return (
    <div style={{ border: "1px solid #ddd", borderRadius: 10, padding: 12, marginTop: 12 }}>
      <h3 style={{ margin: "0 0 8px 0" }}>{title}</h3>
      {children}
    </div>
  );
}

function RouteResult({ result }) {
  if (!result) return null;

  return (
    <Card title="Result">
      <div style={{ marginBottom: 10 }}>
        <img
          src={result.mapImageUrl}
          alt="route"
          style={{ width: "100%", maxWidth: 900, borderRadius: 10 }}
        />
      </div>

      <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
        <div>
          <h4 style={{ margin: "8px 0" }}>Ordered stops</h4>
          <ol>
            {result.routeData.orderedStops.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>

        <div>
          <h4 style={{ margin: "8px 0" }}>Fake metrics</h4>
          <div>Distance (m): {result.routeData.distanceMeters}</div>
          <div>Duration (sec): {result.routeData.durationSeconds}</div>
        </div>
      </div>
        {result.directions?.legs?.length > 0 && (
  <div style={{ marginTop: 12 }}>
    <h4 style={{ margin: "8px 0" }}>Turn-by-turn directions (demo)</h4>

    {result.directions.legs.map((leg, idx) => (
      <div key={idx} style={{ padding: "8px 0", borderTop: "1px solid #eee" }}>
        <div style={{ fontWeight: "bold" }}>
          Leg {idx + 1}: {leg.from} → {leg.to}
        </div>
        <div style={{ fontSize: 13, color: "#555" }}>
          {Math.round(leg.distanceMeters)} m • {Math.round(leg.durationSeconds)} sec
        </div>

        <ol>
          {leg.steps.map((st, i) => (
            <li key={i}>
              {st.instruction}{" "}
              <span style={{ color: "#777" }}>({Math.round(st.distanceMeters)} m)</span>
            </li>
          ))}
        </ol>
      </div>
    ))}
  </div>
)}
    
      <h4 style={{ margin: "12px 0 6px 0" }}>GPT summary</h4>
      <pre style={{ whiteSpace: "pre-wrap", background: "#f6f6f6", padding: 10, borderRadius: 8 }}>
        {result.gptText}
      </pre>
    </Card>
  );
}

function Tab1() {
  const [start, setStart] = useState("");
  const [waypointsText, setWaypointsText] = useState("");
  const [end, setEnd] = useState("");

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState(null);

  async function run() {
    setErr("");
    setResult(null);
    setLoading(true);
    try {
      const waypoints = linesToArray(waypointsText);
      const data = await postJSON("/api/route", { start, waypoints, end });
      setResult(data);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Card title="Tab 1 — Single car (start → waypoints → end)">
        <div style={{ display: "grid", gap: 8 }}>
          <input value={start} onChange={(e) => setStart(e.target.value)} placeholder="Start (ex: Home)" />
          <textarea
            rows={4}
            value={waypointsText}
            onChange={(e) => setWaypointsText(e.target.value)}
            placeholder="Waypoints (one per line)\nShop\nPark"
          />
          <input value={end} onChange={(e) => setEnd(e.target.value)} placeholder="End (ex: Office)" />

          <button onClick={run} disabled={loading || !start || !end}>
            {loading ? "Planning..." : "Generate Demo Route"}
          </button>

          {err && <div style={{ color: "red" }}>{err}</div>}
        </div>
      </Card>

      <RouteResult result={result} />
    </div>
  );
}

function Tab2() {
  const [startsText, setStartsText] = useState("");
  const [waypointsText, setWaypointsText] = useState("");
  const [end, setEnd] = useState("");

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [routes, setRoutes] = useState(null);

  async function run() {
    setErr("");
    setRoutes(null);
    setLoading(true);
    try {
      const starts = linesToArray(startsText);
      const waypoints = linesToArray(waypointsText);
      const data = await postJSON("/api/routes/multi", { starts, waypoints, end });
      setRoutes(data.routes);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Card title="Tab 2 — Multiple starts (n cars) → one end + pass all waypoints">
        <div style={{ display: "grid", gap: 8 }}>
          <textarea
            rows={4}
            value={startsText}
            onChange={(e) => setStartsText(e.target.value)}
            placeholder="Starts (one per line)\nCar1 start\nCar2 start"
          />
          <textarea
            rows={4}
            value={waypointsText}
            onChange={(e) => setWaypointsText(e.target.value)}
            placeholder="Waypoints (one per line)\nStop A\nStop B"
          />
          <input value={end} onChange={(e) => setEnd(e.target.value)} placeholder="End (ex: Office)" />

          <button onClick={run} disabled={loading || !end}>
            {loading ? "Planning..." : "Generate n Demo Routes"}
          </button>

          {err && <div style={{ color: "red" }}>{err}</div>}
        </div>
      </Card>

      {routes?.map((r, i) => (
        <div key={i}>
          <RouteResult result={r} />
        </div>
      ))}
    </div>
  );
}

function Tab3() {
  const [n, setN] = useState(2);
  const [candidatesText, setCandidatesText] = useState("");
  const [waypointsText, setWaypointsText] = useState("");
  const [end, setEnd] = useState("");

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState(null);

  async function run() {
    setErr("");
    setResult(null);
    setLoading(true);
    try {
      const candidateStarts = linesToArray(candidatesText);
      const waypoints = linesToArray(waypointsText);
      const data = await postJSON("/api/routes/assign", {
        n: Number(n),
        candidateStarts,
        waypoints,
        end,
      });
      setResult(data);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Card title="Tab 3 — choose n cars from m candidate starts → one end + pass all waypoints">
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <label>n (cars):</label>
            <input
              type="number"
              min="1"
              value={n}
              onChange={(e) => setN(e.target.value)}
              style={{ width: 80 }}
            />
          </div>

          <textarea
            rows={4}
            value={candidatesText}
            onChange={(e) => setCandidatesText(e.target.value)}
            placeholder="Candidate starts (m lines, m > n)\nA\nB\nC\nD"
          />

          <textarea
            rows={4}
            value={waypointsText}
            onChange={(e) => setWaypointsText(e.target.value)}
            placeholder="Waypoints (one per line)\nStop A\nStop B"
          />

          <input value={end} onChange={(e) => setEnd(e.target.value)} placeholder="End (ex: Office)" />

          <button onClick={run} disabled={loading || !end}>
            {loading ? "Planning..." : "Pick n + Generate Routes"}
          </button>

          {err && <div style={{ color: "red" }}>{err}</div>}
        </div>
      </Card>

      {result?.chosenStarts && (
        <Card title="Chosen starts">
          <ol>
            {result.chosenStarts.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </Card>
      )}

      {result?.routes?.map((r, i) => (
        <div key={i}>
          <RouteResult result={r} />
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState(1);

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: 16, fontFamily: "Arial" }}>
      <h2 style={{ marginTop: 0 }}>Route Demo (No Mapbox)</h2>

      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        <button onClick={() => setTab(1)} style={{ fontWeight: tab === 1 ? "bold" : "normal" }}>
          Tab 1
        </button>
        <button onClick={() => setTab(2)} style={{ fontWeight: tab === 2 ? "bold" : "normal" }}>
          Tab 2
        </button>
        <button onClick={() => setTab(3)} style={{ fontWeight: tab === 3 ? "bold" : "normal" }}>
          Tab 3
        </button>
      </div>

      {tab === 1 && <Tab1 />}
      {tab === 2 && <Tab2 />}
      {tab === 3 && <Tab3 />}
    </div>
  );
}
