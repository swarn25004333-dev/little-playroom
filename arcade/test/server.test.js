"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { io: client } = require("socket.io-client");
const { createServer } = require("../server");
const event = (socket, name) =>
  new Promise((resolve, reject) => {
    let timer = setTimeout(() => reject(new Error("Timed out: " + name)), 5000);
    socket.once(name, (x) => {
      clearTimeout(timer);
      resolve(x);
    });
  });
const ack = (socket, name, data) =>
  new Promise((resolve, reject) =>
    socket
      .timeout(4000)
      .emit(name, data, (err, res) => (err ? reject(err) : resolve(res))),
  );
test("private room starts only after both players ready and reconnects by token", async () => {
  const host = createServer();
  await new Promise((r) => host.server.listen(0, "127.0.0.1", r));
  let url = "http://127.0.0.1:" + host.server.address().port;
  let a = client(url, { transports: ["websocket"] }),
    b = client(url, { transports: ["websocket"] }),
    c;
  try {
    await Promise.all([event(a, "connect"), event(b, "connect")]);
    let aj = event(a, "joined");
    assert.equal(
      (await ack(a, "create", { game: "sumo", mode: "online", name: "Alex" }))
        .ok,
      true,
    );
    let aa = await aj;
    let bj = event(b, "joined");
    assert.equal(
      (await ack(b, "join", { code: aa.code, name: "Sam" })).ok,
      true,
    );
    let bb = await bj;
    assert.equal(bb.slot, 1);
    a.emit("ready");
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(host.rooms.get(aa.code).match, null);
    b.emit("ready");
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(host.rooms.get(aa.code).match.phase, "countdown");
    b.disconnect();
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(host.rooms.get(aa.code).paused, true);
    c = client(url, { transports: ["websocket"] });
    await event(c, "connect");
    let cj = event(c, "joined");
    assert.equal(
      (await ack(c, "join", { code: aa.code, token: bb.token })).ok,
      true,
    );
    assert.equal((await cj).slot, 1);
    assert.equal(host.rooms.get(aa.code).paused, false);
    let taken = client(url, { transports: ["websocket"] });
    await event(taken, "connect");
    assert.match(
      (await ack(taken, "join", { code: aa.code, name: "Third" })).error,
      /full/,
    );
    taken.disconnect();
  } finally {
    a.disconnect();
    b.disconnect();
    if (c) c.disconnect();
    await host.close();
  }
});

test("serves the existing site and the new arcade separately", async () => {
  const http = require("node:http");
  const host = createServer();
  await new Promise((r) => host.server.listen(0, "127.0.0.1", r));
  let port = host.server.address().port;
  const get = (p) =>
    new Promise((resolve, reject) =>
      http
        .get({ host: "127.0.0.1", port, path: p }, (r) => {
          let data = "";
          r.on("data", (c) => (data += c));
          r.on("end", () => resolve({ status: r.statusCode, data }));
        })
        .on("error", reject),
    );
  try {
    let home = await get("/"),
      arcade = await get("/arcade/");
    assert.equal(home.status, 200);
    assert.match(home.data, /little space for two|Same game/i);
    assert.equal(arcade.status, 200);
    assert.match(arcade.data, /Sticky Tongues/);
    assert.equal((await get("/health")).status, 200);
  } finally {
    await host.close();
  }
});

test("online room relays chat and records a server-decided result", async () => {
  const { Body } = require("matter-js");
  const host = createServer();
  await new Promise((r) => host.server.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + host.server.address().port;
  const a = client(url, { transports: ["websocket"] }),
    b = client(url, { transports: ["websocket"] });
  try {
    await Promise.all([event(a, "connect"), event(b, "connect")]);
    let joined = event(a, "joined");
    await ack(a, "create", { game: "sumo", name: "Alex" });
    let room = await joined;
    await ack(b, "join", { code: room.code, name: "Sam" });
    a.emit("ready");
    b.emit("ready");
    await new Promise((r) => setTimeout(r, 100));
    let r = host.rooms.get(room.code);
    assert.ok(r.match);
    let chat = event(b, "chat");
    a.emit("chat", "good game");
    assert.deepEqual(await chat, { name: "Alex", text: "good game" });
    r.match.phase = "playing";
    Body.setPosition(r.match.players[0], { x: 720, y: 300 });
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(r.match.phase, "result");
    assert.equal(r.match.result.winner, 1);
    assert.equal(r.history.length, 1);
  } finally {
    a.disconnect();
    b.disconnect();
    await host.close();
  }
});

test("malformed room requests fail without stopping the server", async () => {
  const h = createServer();
  await new Promise((r) => h.server.listen(0, "127.0.0.1", r));
  const c = client("http://127.0.0.1:" + h.server.address().port, {
    transports: ["websocket"],
  });
  try {
    await event(c, "connect");
    assert.match((await ack(c, "create", null)).error, /invalid/i);
    assert.match((await ack(c, "join", null)).error, /invalid/i);
    assert.equal(
      (await ack(c, "create", { game: "sumo", mode: "bot" })).ok,
      true,
    );
  } finally {
    c.disconnect();
    await h.close();
  }
});
