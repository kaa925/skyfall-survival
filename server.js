const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const path = require("path");

const app = express();
app.use(express.static(path.join(__dirname, "public")));
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const players = new Map();
const ARENA = 46;
let zoneRadius = 42;
let tick = 0;
let holdTicks = 0;

function randomSpot(radius) {
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}
const orbs = Array.from({ length: 6 }, () => randomSpot(30));

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function snapshot() {
  return {
    type: "state",
    players: [...players.values()].map(p => ({
      id: p.id, name: p.name, x: p.x, z: p.z, yaw: p.yaw,
      score: p.score, hp: p.hp, alive: p.alive, char: p.char
    })),
    orbs,
    zoneRadius
  };
}
function broadcast(data) {
  const msg = JSON.stringify(data);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(msg);
  }
}
wss.on("connection", ws => {
  const id = Math.random().toString(36).slice(2, 9);
  const player = {
    id, name: "Pemain-" + id.slice(0, 4),
    x: (Math.random() - .5) * 18, z: (Math.random() - .5) * 18,
    yaw: 0, char: "scout", score: 0, hp: 100, alive: true, lastUpdate: Date.now()
  };
  players.set(id, player);
  send(ws, { type: "welcome", id, name: player.name, arena: ARENA });
  broadcast({ type: "notice", text: player.name + " masuk arena!" });

  ws.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    const p = players.get(id);
    if (!p) return;
    if (msg.type === "char" && ["scout", "ranger", "tech"].includes(msg.char)) p.char = msg.char;
    if (msg.type === "respawn" && !p.alive) {
      Object.assign(p, randomSpot(zoneRadius * 0.7), { hp: 100, score: 0, alive: true });
      send(ws, { type: "spawn", x: p.x, z: p.z });
    }
    if (!p.alive || msg.type !== "move") return;
    // Server clamps movement to the arena so clients cannot leave the map.
    const x = Number(msg.x), z = Number(msg.z), yaw = Number(msg.yaw);
    if (![x, z, yaw].every(Number.isFinite)) return;
    p.x = Math.max(-ARENA, Math.min(ARENA, x));
    p.z = Math.max(-ARENA, Math.min(ARENA, z));
    p.yaw = yaw;
    p.lastUpdate = Date.now();
  });
  ws.on("close", () => {
    const old = players.get(id);
    players.delete(id);
    if (old) broadcast({ type: "notice", text: old.name + " keluar arena." });
  });
});

setInterval(() => {
  tick++;
  // The safe area slowly contracts. Players outside lose health.
  if (tick % 12 === 0 && zoneRadius > 9) zoneRadius -= 1;
  // New round: after 20 seconds at minimum size, or when the arena is empty.
  if (zoneRadius <= 9) holdTicks++;
  if (holdTicks >= 200 || players.size === 0) {
    if (holdTicks >= 200) broadcast({ type: "notice", text: "Ronde baru! Zona aman melebar lagi." });
    zoneRadius = 42; holdTicks = 0;
  }
  for (const p of players.values()) {
    if (!p.alive) continue;
    if (Math.hypot(p.x, p.z) > zoneRadius) {
      p.hp = Math.max(0, p.hp - 2);
      if (p.hp === 0) {
        p.alive = false;
        broadcast({ type: "notice", text: p.name + " tersingkir oleh badai energi." });
      }
    } else {
      p.hp = Math.min(100, p.hp + 0.4);
    }
    for (const orb of orbs) {
      if (p.alive && Math.hypot(p.x - orb.x, p.z - orb.z) < 1.3) {
        p.hp = Math.min(100, p.hp + 25);
        p.score++;
        Object.assign(orb, randomSpot(zoneRadius * 0.9));
      }
    }
  }
  broadcast(snapshot());
}, 100);

const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`Skyfall Survival ready at http://localhost:${port}`));