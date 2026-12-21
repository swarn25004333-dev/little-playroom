"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { Body } = require("matter-js");
const { Match } = require("../game");
function play(m) {
  m.phase = "playing";
  return m;
}
test("sumo movement is driven by physics and a ring-out ends the game", () => {
  let m = play(new Match("sumo"));
  let before = m.players[0].position.x;
  m.setInput(0, { x: 1, y: 0, action: false });
  for (let i = 0; i < 25; i++) m.step();
  assert.ok(m.players[0].position.x > before);
  Body.setPosition(m.players[0], { x: 720, y: 300 });
  m.step();
  assert.equal(m.phase, "result");
  assert.equal(m.result.winner, 1);
});
test("tongue sensor collision catches a fly and updates the score", () => {
  let m = play(new Match("tongues"));
  for (let f of [...m.objects]) m.remove(f);
  m.addFly();
  let fly = m.objects[0];
  Body.setPosition(fly, { x: 350, y: 300 });
  Body.setVelocity(fly, { x: 0, y: 0 });
  m.setInput(0, { x: 1, y: 0, action: true });
  for (let i = 0; i < 5; i++) m.step();
  assert.equal(m.scores[0], 1);
  assert.equal(m.objects.filter((x) => x.label === "fly").length, 1);
});
test("hot potato transfers on contact and the holder loses at zero", () => {
  let m = play(new Match("potato"));
  m.holder = 0;
  Body.setPosition(m.players[0], { x: 450, y: 300 });
  Body.setPosition(m.players[1], { x: 490, y: 300 });
  m.step();
  assert.equal(m.holder, 1);
  assert.ok(m.invulnerable > 0);
  m.time = 1;
  m.step();
  assert.equal(m.result.winner, 0);
  assert.equal(m.result.reason, "potato-exploded");
});
test("countdown blocks play until synchronized start", () => {
  let m = new Match("sumo");
  for (let i = 0; i < 179; i++) m.step();
  assert.equal(m.phase, "countdown");
  m.step();
  assert.equal(m.phase, "playing");
});

test("bots can play all three games to a result with finite physical state", () => {
  for (const game of ["sumo", "tongues", "potato"]) {
    let m = new Match(game, "hard");
    m.setBot(true);
    for (let i = 0; i < 4500 && m.phase !== "result"; i++) m.step();
    assert.equal(m.phase, "result", game);
    for (const p of m.players) {
      assert.ok(Number.isFinite(p.position.x));
      assert.ok(Number.isFinite(p.position.y));
    }
  }
});
test("invalid movement inputs are ignored and finite input is normalized", () => {
  let m = new Match("sumo");
  m.setInput(0, { x: NaN, y: 2 });
  assert.deepEqual(m.input[0], { x: 0, y: 0, action: false });
  m.setInput(0, { x: 8, y: 8, action: true });
  assert.ok(Math.hypot(m.input[0].x, m.input[0].y) <= 1.00001);
  assert.equal(m.input[0].action, true);
});
