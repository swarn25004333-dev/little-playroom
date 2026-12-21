"use strict";
(() => {
  const $ = (s) => document.querySelector(s),
    socket = io({ reconnection: true }),
    canvas = $("#canvas"),
    ctx = canvas.getContext("2d");
  const meta = {
    sumo: {
      title: "Sumo",
      action: "BOOST",
      help: "Move into your opponent. Tap BOOST to dash; push them beyond the ring.",
    },
    tongues: {
      title: "Sticky Tongues",
      action: "TONGUE",
      help: "Move toward a fly and tap TONGUE. Catch more flies before the clock runs out.",
    },
    potato: {
      title: "Hot Potato",
      action: "MOVE",
      help: "Pass the potato by bumping your friend. Avoid holding it when time runs out.",
    },
  };
  let selected = "sumo",
    room = null,
    slot = null,
    token = null,
    code = null,
    snapshot = null,
    previous = null,
    received = 0,
    inGame = false;
  let controls = { x: 0, y: 0, action: false },
    keys = new Set(),
    lastInput = "";
  try {
    const saved = JSON.parse(
      sessionStorage.getItem("arcade-session") || "null",
    );
    if (saved) {
      code = saved.code;
      token = saved.token;
    }
  } catch (_) {}
  const query = new URL(location.href).searchParams.get("room");
  if (query) $("#code").value = query.toUpperCase().slice(0, 6);
  function emitAck(event, data) {
    socket.timeout(6000).emit(event, data, (err, response) => {
      if (err || response?.error)
        $("#notice").textContent =
          response?.error || "Could not reach the server. Please try again.";
    });
  }
  function save() {
    try {
      sessionStorage.setItem("arcade-session", JSON.stringify({ code, token }));
    } catch (_) {}
  }
  function clearSession() {
    try {
      sessionStorage.removeItem("arcade-session");
    } catch (_) {}
    code = token = null;
    slot = null;
    room = null;
    snapshot = null;
    inGame = false;
    $("#room").classList.add("hidden");
    $("#play").classList.add("hidden");
    $("#lobby").classList.remove("hidden");
    $("#notice").textContent = "Room closed. Choose a game to play again.";
  }
  socket.on("connect", () => {
    $("#network").textContent = "● Connected";
    if (code && token) emitAck("join", { code, token, name: $("#name").value });
  });
  socket.on("disconnect", () => {
    $("#network").textContent = "● Reconnecting…";
    $("#matchStatus").textContent = "Reconnecting…";
  });
  socket.on("connect_error", () => {
    $("#network").textContent = "● Server unavailable";
  });
  socket.on("joined", (data) => {
    code = data.code;
    token = data.token;
    slot = data.slot;
    save();
    $("#room").classList.remove("hidden");
    $("#roomCode").textContent = code;
    $("#notice").textContent = "Room joined.";
  });
  socket.on("room", (data) => {
    room = data;
    $("#room").classList.remove("hidden");
    $("#roomCode").textContent = data.code;
    $("#roomTitle").textContent = meta[data.game]?.title || "Ready to play?";
    $("#players").replaceChildren();
    data.players.forEach((p, i) => {
      let e = document.createElement("div");
      e.className = "player";
      let name = document.createElement("b"),
        detail = document.createElement("small");
      name.textContent = p
        ? p.name + (i === slot ? " (you)" : "")
        : "Waiting for a friend…";
      detail.textContent = p
        ? p.connected
          ? p.ready
            ? "Ready"
            : "Not ready"
          : "Reconnecting…"
        : "Share your invite";
      e.append(name, detail);
      $("#players").append(e);
    });
    $("#resume").classList.toggle(
      "hidden",
      !(data.phase === "playing" || data.phase === "countdown"),
    );
    $("#ready").disabled =
      !data.players[1] ||
      !!data.players[slot]?.ready ||
      data.phase === "playing" ||
      data.phase === "countdown";
    $("#ready").textContent = data.players[slot]?.ready
      ? "Waiting for friend…"
      : "I’m ready";
    if (data.paused) {
      $("#matchStatus").textContent = "Player reconnecting…";
    }
    if (data.phase === "countdown" || data.phase === "playing") {
      inGame = true;
      $("#lobby").classList.add("hidden");
      $("#play").classList.remove("hidden");
      $("#gameName").textContent = meta[data.game].title;
      $("#action").textContent = meta[data.game].action;
      $("#instructions").textContent = meta[data.game].help;
      $("#action").disabled = data.game === "potato";
    }
  });
  socket.on("snapshot", (s) => {
    if (snapshot && s.tick >= snapshot.tick) previous = snapshot;
    else previous = null;
    snapshot = s;
    received = performance.now();
    if (!inGame) return;
    $("#matchStatus").textContent = room?.paused
      ? "Player reconnecting…"
      : s.phase === "countdown"
        ? `Starting in ${s.countdown}`
        : s.phase === "playing"
          ? `${s.seconds}s remaining`
          : "Match complete";
    if (s.phase === "result" && s.result) {
      $("#overlay").classList.remove("hidden");
      $("#outcome").textContent =
        s.result.winner === null
          ? "It’s a tie!"
          : s.result.winner === slot
            ? "You won!"
            : "Nice game!";
      $("#outcomeDetail").textContent =
        s.game === "tongues"
          ? `Flies caught: ${s.scores[0]} – ${s.scores[1]}`
          : s.result.reason === "ring-out"
            ? "Ring out!"
            : s.result.reason === "potato-exploded"
              ? "The potato exploded!"
              : "Time is up.";
    } else $("#overlay").classList.add("hidden");
  });
  socket.on("chat", (data) => {
    for (const id of ["#messages", "#gameMessages"]) {
      let p = document.createElement("p");
      p.textContent = data.name + ": " + data.text;
      const box = $(id);
      box.append(p);
      while (box.children.length > 50) box.firstChild.remove();
      box.scrollTop = box.scrollHeight;
    }
  });
  socket.on("reaction", (data) => {
    const values = { heart: "♥", wow: "✦", gg: "GG", laugh: "☺" };
    let el = $("#reactionBurst");
    el.textContent = values[data.reaction] || "";
    el.classList.remove("active");
    void el.offsetWidth;
    el.classList.add("active");
    clearTimeout(el.hideTimer);
    el.hideTimer = setTimeout(() => {
      el.textContent = "";
      el.classList.remove("active");
    }, 1500);
  });
  document.querySelectorAll(".game").forEach(
    (b) =>
      (b.onclick = () => {
        selected = b.dataset.game;
        document.querySelectorAll(".game").forEach((x) => {
          const yes = x === b;
          x.classList.toggle("selected", yes);
          x.setAttribute("aria-pressed", String(yes));
        });
      }),
  );
  function create(mode) {
    if (!socket.connected) {
      $("#notice").textContent = "Server is not connected yet.";
      return;
    }
    emitAck("create", {
      game: selected,
      mode,
      name: $("#name").value,
      difficulty: $("#difficulty").value,
    });
  }
  $("#resume").onclick = () => {
    if (!room || !(room.phase === "playing" || room.phase === "countdown"))
      return;
    inGame = true;
    $("#lobby").classList.add("hidden");
    $("#play").classList.remove("hidden");
  };
  $("#create").onclick = () => create("online");
  $("#bot").onclick = () => create("bot");
  $("#join").onclick = () =>
    emitAck("join", { code: $("#code").value, name: $("#name").value });
  $("#leave").onclick = () => {
    socket.emit("leave");
    clearSession();
  };
  $("#ready").onclick = () => socket.emit("ready");
  $("#rematch").onclick = () => {
    $("#overlay").classList.add("hidden");
    inGame = false;
    $("#play").classList.add("hidden");
    $("#lobby").classList.remove("hidden");
    socket.emit("ready");
  };
  $("#exitGame").onclick = () => {
    inGame = false;
    $("#play").classList.add("hidden");
    $("#lobby").classList.remove("hidden");
    controls = { x: 0, y: 0, action: false };
    sendInput(true);
  };
  $("#copy").onclick = async () => {
    let url = new URL("/arcade/", location.origin);
    url.searchParams.set("room", code);
    try {
      await navigator.clipboard.writeText(url.href);
      $("#notice").textContent = "Invite link copied!";
    } catch (_) {
      $("#notice").textContent = "Room code: " + code;
    }
  };
  for (const [form, field] of [
    ["#chatForm", "#chatInput"],
    ["#gameChatForm", "#gameChatInput"],
  ])
    $(form).onsubmit = (e) => {
      e.preventDefault();
      let input = $(field),
        text = input.value.trim();
      if (text) {
        socket.emit("chat", text);
        input.value = "";
      }
    };
  document
    .querySelectorAll("[data-reaction]")
    .forEach(
      (b) => (b.onclick = () => socket.emit("reaction", b.dataset.reaction)),
    );
  $("#fullscreen").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (_) {
      $("#instructions").textContent =
        "Fullscreen is not available in this browser.";
    }
  };
  let soundOn = false,
    audio;
  $("#sound").onclick = () => {
    soundOn = !soundOn;
    $("#sound").textContent = soundOn ? "Sound on" : "Sound off";
    $("#sound").setAttribute("aria-pressed", String(soundOn));
  };
  function sound(freq) {
    if (!soundOn) return;
    try {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      audio = audio || new A();
      if (audio.state === "suspended") audio.resume().catch(() => {});
      const osc = audio.createOscillator(),
        gain = audio.createGain(),
        t = audio.currentTime;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.025, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    } catch (_) {}
  }
  function sendInput(force = false) {
    if (!inGame || !socket.connected) return;
    const value = JSON.stringify(controls);
    if (force || value !== lastInput) {
      socket.emit("input", controls);
      lastInput = value;
    }
  }
  const joy = $("#joystick"),
    stick = $("#stick");
  let pointer = null;
  function moveJoy(e) {
    let r = joy.getBoundingClientRect(),
      dx = e.clientX - (r.left + r.width / 2),
      dy = e.clientY - (r.top + r.height / 2),
      limit = r.width * 0.32,
      l = Math.hypot(dx, dy) || 1;
    if (l > limit) {
      dx = (dx / l) * limit;
      dy = (dy / l) * limit;
    }
    controls.x = dx / limit;
    controls.y = dy / limit;
    stick.style.transform = `translate(${dx}px,${dy}px)`;
    sendInput();
  }
  joy.onpointerdown = (e) => {
    e.preventDefault();
    pointer = e.pointerId;
    joy.setPointerCapture(pointer);
    moveJoy(e);
  };
  joy.onpointermove = (e) => {
    if (pointer === e.pointerId) moveJoy(e);
  };
  function stopJoy() {
    pointer = null;
    controls.x = controls.y = 0;
    stick.style.transform = "";
    sendInput();
  }
  joy.onpointerup = stopJoy;
  joy.onpointercancel = stopJoy;
  const action = $("#action");
  action.onpointerdown = (e) => {
    e.preventDefault();
    action.setPointerCapture(e.pointerId);
    controls.action = true;
    sound(snapshot?.game === "tongues" ? 620 : 280);
    sendInput();
  };
  function stopAction() {
    controls.action = false;
    sendInput();
  }
  action.onpointerup = stopAction;
  action.onpointercancel = stopAction;
  function updateKeys() {
    let x =
        (keys.has("d") || keys.has("arrowright") ? 1 : 0) -
        (keys.has("a") || keys.has("arrowleft") ? 1 : 0),
      y =
        (keys.has("s") || keys.has("arrowdown") ? 1 : 0) -
        (keys.has("w") || keys.has("arrowup") ? 1 : 0);
    controls.x = x;
    controls.y = y;
    controls.action = keys.has(" ");
    sendInput();
  }
  document.addEventListener("keydown", (e) => {
    if (
      !inGame ||
      ![
        "w",
        "a",
        "s",
        "d",
        "arrowup",
        "arrowdown",
        "arrowleft",
        "arrowright",
        " ",
      ].includes(e.key.toLowerCase())
    )
      return;
    e.preventDefault();
    keys.add(e.key.toLowerCase());
    updateKeys();
  });
  document.addEventListener("keyup", (e) => {
    keys.delete(e.key.toLowerCase());
    if (inGame) updateKeys();
  });
  window.addEventListener("blur", () => {
    keys.clear();
    controls = { x: 0, y: 0, action: false };
    sendInput(true);
  });
  function circle(x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function character(x, y, id, game, holding) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#0003";
    ctx.beginPath();
    ctx.ellipse(0, 26, 34, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    let color = id === 0 ? "#a8eb94" : "#b6a0f4";
    if (game === "sumo") color = id === 0 ? "#a76bee" : "#f2a2c3";
    if (game === "potato") color = id === 0 ? "#edb571" : "#d98d78";
    circle(0, 0, 29, color);
    ctx.strokeStyle = "#34253e";
    ctx.lineWidth = 3;
    ctx.stroke();
    if (game === "tongues") {
      circle(-19, -21, 12, color);
      circle(19, -21, 12, color);
      ctx.strokeStyle = "#34253e";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    circle(-10, -4, 4, "#34253e");
    circle(10, -4, 4, "#34253e");
    ctx.strokeStyle = "#34253e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 5, 9, 0, Math.PI);
    ctx.stroke();
    if (holding) {
      circle(0, -38, 13, "#ffbe61");
      ctx.strokeStyle = "#743d32";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }
  function render() {
    requestAnimationFrame(render);
    if (!inGame || !snapshot) return;
    const s = snapshot;
    ctx.clearRect(0, 0, 960, 600);
    if (s.game === "sumo") {
      ctx.fillStyle = "#c89969";
      ctx.fillRect(0, 0, 960, 600);
      circle(480, 300, 244, "#684251");
      circle(480, 300, 225, "#f1c993");
      ctx.strokeStyle = "#fff0c6";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(480, 300, 218, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = s.game === "tongues" ? "#396c69" : "#594477";
      ctx.fillRect(0, 0, 960, 600);
      ctx.fillStyle = s.game === "tongues" ? "#5b9183" : "#755e99";
      for (let i = 0; i < 12; i++) {
        ctx.beginPath();
        ctx.ellipse((i * 193) % 960, (i * 131) % 600, 40, 17, 0, 0, 7);
        ctx.fill();
      }
    }
    const ratio = previous
      ? Math.max(0, Math.min(1, (performance.now() - received) / 50))
      : 1;
    for (const p of s.players) {
      const old = previous?.players?.[p.id],
        x = old ? old.x + (p.x - old.x) * ratio : p.x,
        y = old ? old.y + (p.y - old.y) * ratio : p.y;
      character(x, y, p.id, s.game, s.game === "potato" && s.holder === p.id);
      ctx.fillStyle = "white";
      ctx.font = "bold 15px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(
        p.id === slot ? "YOU" : room?.players[p.id]?.name || "FRIEND",
        x,
        y - 49,
      );
    }
    for (const o of s.objects) {
      if (o.type === "fly") {
        circle(o.x, o.y, 9, "#ffdd76");
        circle(o.x - 4, o.y - 8, 5, "#f4f1ed");
        circle(o.x + 4, o.y - 8, 5, "#f4f1ed");
      } else if (o.type.startsWith("tongue")) circle(o.x, o.y, 9, "#ff97aa");
    }
    if (s.game === "tongues") {
      ctx.fillStyle = "white";
      ctx.font = "bold 25px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(`${s.scores[0]}   :   ${s.scores[1]}`, 480, 45);
    }
    if (s.phase === "countdown") {
      ctx.fillStyle = "#160e28aa";
      ctx.fillRect(0, 0, 960, 600);
      ctx.fillStyle = "white";
      ctx.font = "bold 100px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(String(s.countdown || "GO!"), 480, 330);
    }
  }
  requestAnimationFrame(render);
})();
