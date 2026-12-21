"use strict";
const Matter = require("matter-js");
const { Engine, Bodies, Body, Composite, Events, Vector } = Matter;
const TICK = 1000 / 60;
const W = 960,
  H = 600;
const GAMES = new Set(["sumo", "tongues", "potato"]);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const rand = (min, max) => min + Math.random() * (max - min);
function unit(x, y) {
  const l = Math.hypot(x, y);
  return l > 1 ? { x: x / l, y: y / l } : { x, y };
}
class Match {
  constructor(game, difficulty = "medium") {
    if (!GAMES.has(game)) throw new Error("Unknown game");
    this.game = game;
    this.difficulty = ["easy", "medium", "hard"].includes(difficulty)
      ? difficulty
      : "medium";
    this.engine = Engine.create({ gravity: { x: 0, y: 0 } });
    this.phase = "countdown";
    this.remaining = 180;
    this.tick = 0;
    this.round = 1;
    this.scores = [0, 0];
    this.result = null;
    this.bot = false;
    this.players = [];
    this.input = [
      { x: 0, y: 0, action: false },
      { x: 0, y: 0, action: false },
    ];
    this.actionLatch = [false, false];
    this.objects = [];
    this.cooldowns = [0, 0];
    this.invulnerable = 0;
    this.lastTag = -1;
    this.aiNext = 0;
    if (game !== "sumo") this.walls();
    this.setupRound();
    Events.on(this.engine, "collisionStart", (event) => this.collisions(event));
  }
  walls() {
    const o = { isStatic: true, restitution: 0.7, label: "wall" };
    Composite.add(this.engine.world, [
      Bodies.rectangle(W / 2, -16, W, 32, o),
      Bodies.rectangle(W / 2, H + 16, W, 32, o),
      Bodies.rectangle(-16, H / 2, 32, H, o),
      Bodies.rectangle(W + 16, H / 2, 32, H, o),
    ]);
  }
  clearDynamic() {
    for (const b of Composite.allBodies(this.engine.world))
      if (!b.isStatic) Composite.remove(this.engine.world, b);
    this.objects = [];
  }
  addPlayer(id, x, y) {
    let b = Bodies.circle(x, y, this.game === "sumo" ? 32 : 26, {
      label: "player:" + id,
      frictionAir: this.game === "sumo" ? 0.045 : 0.09,
      restitution: this.game === "sumo" ? 0.8 : 0.5,
      density: 0.004,
    });
    Composite.add(this.engine.world, b);
    return b;
  }
  setupRound() {
    this.clearDynamic();
    this.players = [this.addPlayer(0, 300, 300), this.addPlayer(1, 660, 300)];
    this.cooldowns = [0, 0];
    this.input = [
      { x: 0, y: 0, action: false },
      { x: 0, y: 0, action: false },
    ];
    this.actionLatch = [false, false];
    this.invulnerable = 0;
    this.lastTag = -1;
    if (this.game === "tongues") {
      this.time = 60 * 45;
      for (let i = 0; i < 7; i++) this.addFly();
    }
    if (this.game === "potato") {
      this.holder = Math.random() < 0.5 ? 0 : 1;
      this.time = Math.floor(rand(12, 21) * 60);
    }
    if (this.game === "sumo") this.time = 60 * 60;
  }
  addFly() {
    let b = Bodies.circle(rand(235, 725), rand(90, 510), 11, {
      label: "fly",
      frictionAir: 0.001,
      restitution: 1,
      isSensor: true,
    });
    Body.setVelocity(b, { x: rand(-1.4, 1.4), y: rand(-1.4, 1.4) });
    Composite.add(this.engine.world, b);
    this.objects.push(b);
  }
  setInput(id, value) {
    if (id !== 0 && id !== 1) return;
    const x = Number(value?.x),
      y = Number(value?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const u = unit(clamp(x, -1, 1), clamp(y, -1, 1));
    this.input[id] = { ...u, action: value.action === true };
  }
  fire(id) {
    let p = this.players[id],
      target = this.input[id];
    let aim =
      Math.hypot(target.x, target.y) > 0.1
        ? target
        : id === 0
          ? { x: 1, y: 0 }
          : { x: -1, y: 0 };
    if (this.game === "sumo" && this.cooldowns[id] === 0) {
      Body.applyForce(p, p.position, { x: aim.x * 0.055, y: aim.y * 0.055 });
      this.cooldowns[id] = 70;
    }
    if (this.game === "tongues" && this.cooldowns[id] === 0) {
      let b = Bodies.circle(
        p.position.x + aim.x * 35,
        p.position.y + aim.y * 35,
        9,
        { label: "tongue:" + id, isSensor: true, frictionAir: 0 },
      );
      b.plugin = { life: 22, owner: id };
      Body.setVelocity(b, { x: aim.x * 15, y: aim.y * 15 });
      Composite.add(this.engine.world, b);
      this.objects.push(b);
      this.cooldowns[id] = 35;
    }
  }
  collisions(event) {
    if (this.phase !== "playing") return;
    for (const pair of event.pairs) {
      const a = pair.bodyA,
        b = pair.bodyB;
      let tongue = a.label.startsWith("tongue:")
          ? a
          : b.label.startsWith("tongue:")
            ? b
            : null,
        fly = a.label === "fly" ? a : b.label === "fly" ? b : null;
      if (
        this.game === "tongues" &&
        tongue &&
        fly &&
        this.objects.includes(tongue) &&
        this.objects.includes(fly)
      ) {
        this.scores[tongue.plugin.owner]++;
        this.remove(tongue);
        this.remove(fly);
        this.addFly();
      }
      if (
        this.game === "potato" &&
        a.label.startsWith("player:") &&
        b.label.startsWith("player:") &&
        this.invulnerable === 0
      ) {
        this.holder = 1 - this.holder;
        this.lastTag = this.tick;
        this.invulnerable = 90;
      }
    }
  }
  remove(b) {
    Composite.remove(this.engine.world, b);
    const i = this.objects.indexOf(b);
    if (i >= 0) this.objects.splice(i, 1);
  }
  setBot(enabled) {
    this.bot = enabled;
  }
  updateBot() {
    if (!this.bot || this.tick < this.aiNext) return;
    const me = this.players[1],
      opp = this.players[0];
    let target = opp.position;
    if (this.game === "tongues") {
      const flies = this.objects.filter((x) => x.label === "fly");
      if (flies.length)
        target = flies.reduce((a, b) =>
          Vector.magnitude(Vector.sub(a.position, me.position)) <
          Vector.magnitude(Vector.sub(b.position, me.position))
            ? a
            : b,
        ).position;
    }
    let dx = target.x - me.position.x,
      dy = target.y - me.position.y;
    if (this.game === "potato" && this.holder !== 1) {
      dx = -dx;
      dy = -dy;
      const cx = W / 2 - me.position.x,
        cy = H / 2 - me.position.y;
      if (me.position.x < 90 || me.position.x > 870) dx += cx * 3;
      if (me.position.y < 90 || me.position.y > 510) dy += cy * 3;
    }
    let error =
      this.difficulty === "easy"
        ? 0.65
        : this.difficulty === "medium"
          ? 0.3
          : 0.08;
    dx += rand(-80, 80) * error;
    dy += rand(-80, 80) * error;
    let d = Math.hypot(dx, dy) || 1;
    this.setInput(1, {
      x: dx / d,
      y: dy / d,
      action: this.game === "tongues" || (this.game === "sumo" && d < 150),
    });
    this.aiNext =
      this.tick +
      (this.difficulty === "easy" ? 26 : this.difficulty === "medium" ? 13 : 6);
  }
  end(winner, reason) {
    this.phase = "result";
    this.result = { winner, reason, scores: [...this.scores] };
  }
  step() {
    this.tick++;
    if (this.phase === "countdown") {
      if (--this.remaining <= 0) this.phase = "playing";
      return;
    }
    if (this.phase !== "playing") return;
    this.updateBot();
    this.time--;
    if (this.invulnerable > 0) this.invulnerable--;
    for (let id = 0; id < 2; id++) {
      if (this.cooldowns[id] > 0) this.cooldowns[id]--;
      let u = this.input[id],
        p = this.players[id];
      let strength = this.game === "sumo" ? 0.0022 : 0.0015;
      Body.applyForce(p, p.position, { x: u.x * strength, y: u.y * strength });
      if (u.action && !this.actionLatch[id]) this.fire(id);
      this.actionLatch[id] = u.action;
    }
    if (
      this.bot &&
      (this.game === "tongues" || this.game === "sumo") &&
      this.cooldowns[1] === 0
    )
      this.actionLatch[1] = false;
    for (const o of [...this.objects]) {
      if (o.label.startsWith("tongue:") && --o.plugin.life <= 0) this.remove(o);
      if (o.label === "fly") {
        if (o.position.x < 120 || o.position.x > 840)
          Body.setVelocity(o, { x: -o.velocity.x, y: o.velocity.y });
        if (o.position.y < 60 || o.position.y > 540)
          Body.setVelocity(o, { x: o.velocity.x, y: -o.velocity.y });
      }
    }
    Engine.update(this.engine, TICK);
    if (this.game === "sumo") {
      const out = this.players.map(
        (p) => Math.hypot(p.position.x - W / 2, p.position.y - H / 2) > 230,
      );
      if (out[0] || out[1]) {
        this.end(out[0] && out[1] ? null : out[0] ? 1 : 0, "ring-out");
        return;
      }
    }
    if (this.time <= 0) {
      if (this.game === "potato") this.end(1 - this.holder, "potato-exploded");
      else if (this.game === "tongues")
        this.end(
          this.scores[0] === this.scores[1]
            ? null
            : this.scores[0] > this.scores[1]
              ? 0
              : 1,
          "time",
        );
      else this.end(null, "time");
    }
  }
  snapshot() {
    return {
      game: this.game,
      phase: this.phase,
      tick: this.tick,
      countdown: Math.max(0, Math.ceil(this.remaining / 60)),
      seconds: Math.max(0, Math.ceil(this.time / 60)),
      players: this.players.map((p, id) => ({
        id,
        x: p.position.x,
        y: p.position.y,
        vx: p.velocity.x,
        vy: p.velocity.y,
        angle: p.angle,
        cooldown: this.cooldowns[id],
      })),
      objects: this.objects.map((b) => ({
        type: b.label,
        x: b.position.x,
        y: b.position.y,
      })),
      scores: this.scores,
      holder: this.holder,
      invulnerable: this.invulnerable,
      result: this.result,
    };
  }
}
module.exports = { Match, GAMES, TICK, W, H };
