"use strict";
const express = require("express");
const http = require("node:http");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const { Server } = require("socket.io");
const { Match, GAMES, TICK } = require("./game");
const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function code() {
  return Array.from(randomBytes(6), (x) => chars[x % chars.length]).join("");
}
function cleanName(x) {
  return (
    String(x || "Player")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 20) || "Player"
  );
}
function createServer() {
  const app = express(),
    server = http.createServer(app),
    io = new Server(server, { maxHttpBufferSize: 10000, pingTimeout: 20000 });
  const rooms = new Map();
  app.disable("x-powered-by");
  app.use("/arcade", express.static(path.join(__dirname, "public")));
  app.get("/", (req, res) =>
    res.sendFile(path.join(__dirname, "..", "index.html")),
  );
  app.get("/dictionary.js", (req, res) =>
    res.sendFile(path.join(__dirname, "..", "dictionary.js")),
  );
  app.get("/health", (req, res) => res.json({ ok: true }));
  function roomInfo(r) {
    return {
      code: r.code,
      game: r.game,
      difficulty: r.difficulty,
      players: r.players.map((p) =>
        p
          ? {
              name: p.name,
              ready: p.ready,
              connected: p.connected,
              bot: !!p.bot,
            }
          : null,
      ),
      phase: r.match?.phase || "lobby",
      paused: r.paused,
      history: r.history.slice(-10),
    };
  }
  function sendRoom(r) {
    io.to(r.code).emit("room", roomInfo(r));
  }
  function bind(socket, r, i) {
    socket.join(r.code);
    socket.data.room = r.code;
    socket.data.slot = i;
    const p = r.players[i];
    p.socket = socket.id;
    p.connected = true;
    clearTimeout(p.expiry);
    p.expiry = null;
    r.paused = r.players.some((v) => v && !v.bot && !v.connected);
    socket.emit("joined", { code: r.code, slot: i, token: p.token });
    sendRoom(r);
  }
  function createPlayer(name) {
    return {
      name: cleanName(name),
      token: randomBytes(24).toString("base64url"),
      connected: true,
      ready: false,
      socket: null,
      bot: false,
    };
  }
  function leave(socket) {
    const r = rooms.get(socket.data.room),
      i = socket.data.slot;
    if (!r || !r.players[i] || r.players[i].socket !== socket.id) return;
    socket.leave(r.code);
    r.players[i] = null;
    if (r.players.every((p) => !p || p.bot)) {
      rooms.delete(r.code);
    } else {
      r.match = null;
      r.paused = false;
      r.players.forEach((p) => {
        if (p) p.ready = !!p.bot;
      });
      sendRoom(r);
    }
    socket.data.room = null;
    socket.data.slot = null;
  }
  io.on("connection", (socket) => {
    socket.on("create", (data = {}, ack = () => {}) => {
      if (typeof ack !== "function") return;
      if (!data || typeof data !== "object" || Array.isArray(data))
        return ack({ error: "Invalid request." });
      if (socket.data.room) return ack({ error: "Already in a room." });
      if (rooms.size >= 1000) return ack({ error: "Server is full." });
      if (!GAMES.has(data.game)) return ack({ error: "Choose a game." });
      let c;
      do {
        c = code();
      } while (rooms.has(c));
      const bot = data.mode === "bot",
        r = {
          code: c,
          game: data.game,
          difficulty: data.difficulty,
          players: [
            createPlayer(data.name),
            bot
              ? { name: "Bot", bot: true, connected: true, ready: true }
              : null,
          ],
          match: null,
          paused: false,
          history: [],
        };
      rooms.set(c, r);
      bind(socket, r, 0);
      ack({ ok: true });
    });
    socket.on("join", (data = {}, ack = () => {}) => {
      if (typeof ack !== "function") return;
      if (!data || typeof data !== "object" || Array.isArray(data))
        return ack({ error: "Invalid request." });
      if (socket.data.room) return ack({ error: "Already in a room." });
      const r = rooms.get(
        String(data.code || "")
          .toUpperCase()
          .trim(),
      );
      if (!r) return ack({ error: "Room not found." });
      if (data.token) {
        let i = r.players.findIndex(
          (p) => p && !p.bot && p.token === data.token,
        );
        if (i >= 0) {
          if (r.players[i].connected)
            return ack({ error: "Player already connected." });
          bind(socket, r, i);
          return ack({ ok: true });
        }
      }
      if (r.players[1]) return ack({ error: "Room is full." });
      r.players[1] = createPlayer(data.name);
      bind(socket, r, 1);
      ack({ ok: true });
    });
    socket.on("ready", () => {
      const r = rooms.get(socket.data.room),
        i = socket.data.slot;
      if (
        !r ||
        !r.players[i] ||
        r.match?.phase === "playing" ||
        r.match?.phase === "countdown"
      )
        return;
      r.players[i].ready = true;
      if (
        r.players[0] &&
        r.players[1] &&
        r.players.every((p) => p.ready && p.connected)
      ) {
        r.match = new Match(r.game, r.difficulty);
        r.match.setBot(!!r.players[1].bot);
        r.paused = false;
        r.players.forEach((p) => {
          p.ready = !!p.bot;
        });
      }
      sendRoom(r);
    });
    socket.on("input", (data) => {
      const r = rooms.get(socket.data.room),
        i = socket.data.slot;
      if (
        !r?.match ||
        r.paused ||
        !r.players[i] ||
        r.players[i].socket !== socket.id
      )
        return;
      r.match.setInput(i, data);
    });
    socket.on("chat", (text) => {
      const r = rooms.get(socket.data.room),
        p = r?.players[socket.data.slot];
      if (!p) return;
      const message = String(text || "")
        .trim()
        .slice(0, 200);
      if (message) io.to(r.code).emit("chat", { name: p.name, text: message });
    });
    socket.on("reaction", (reaction) => {
      const r = rooms.get(socket.data.room);
      if (r && ["heart", "wow", "gg", "laugh"].includes(reaction))
        io.to(r.code).emit("reaction", { slot: socket.data.slot, reaction });
    });
    socket.on("leave", () => leave(socket));
    socket.on("disconnect", () => {
      const r = rooms.get(socket.data.room),
        i = socket.data.slot,
        p = r?.players[i];
      if (!p || p.socket !== socket.id) return;
      p.connected = false;
      if (r.match) {
        r.match.setInput(i, { x: 0, y: 0, action: false });
        r.paused = true;
      }
      sendRoom(r);
      p.expiry = setTimeout(() => {
        if (!p.connected && rooms.get(r.code) === r) {
          r.players[i] = null;
          r.match = null;
          r.paused = false;
          if (r.players.every((x) => !x || x.bot)) rooms.delete(r.code);
          else {
            r.players.forEach((x) => {
              if (x) x.ready = !!x.bot;
            });
            sendRoom(r);
          }
        }
      }, 60000);
      p.expiry.unref();
    });
  });
  let last = process.hrtime.bigint(),
    accumulator = 0,
    frame = 0;
  const loop = setInterval(() => {
    const now = process.hrtime.bigint();
    accumulator += Math.min(100, Number(now - last) / 1e6);
    last = now;
    let steps = 0;
    while (accumulator >= TICK && steps++ < 6) {
      for (const r of rooms.values())
        if (r.match && !r.paused) {
          const before = r.match.phase;
          r.match.step();
          if (before !== "result" && r.match.phase === "result") {
            r.history.push({
              game: r.game,
              result: r.match.result,
              at: Date.now(),
            });
            if (r.history.length > 10) r.history.shift();
            sendRoom(r);
          }
        }
      accumulator -= TICK;
      frame++;
      if (frame % 3 === 0)
        for (const r of rooms.values())
          if (r.match)
            io.to(r.code).volatile.emit("snapshot", r.match.snapshot());
    }
  }, 8);
  loop.unref();
  return {
    app,
    server,
    io,
    rooms,
    close: () =>
      new Promise((resolve) => {
        clearInterval(loop);
        io.close(() => server.close(() => resolve()));
      }),
  };
}
if (require.main === module) {
  const { server } = createServer();
  const port = Number(process.env.PORT) || 3000;
  server.listen(port, "0.0.0.0", () =>
    console.log(`Playroom arcade listening on ${port}`),
  );
}
module.exports = { createServer };
