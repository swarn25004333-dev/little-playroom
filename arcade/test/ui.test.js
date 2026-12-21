"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM, VirtualConsole } = require("jsdom");
const { createServer } = require("../server");
async function until(fn, ms = 5000) {
  const start = Date.now();
  while (!fn()) {
    if (Date.now() - start > ms) throw Error("Timed out waiting for UI");
    await new Promise((r) => setTimeout(r, 30));
  }
}
test("solo lobby creates a bot room and starts a match", async () => {
  const h = createServer();
  await new Promise((r) => h.server.listen(0, "127.0.0.1", r));
  const errors = [],
    vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(e));
  let dom;
  try {
    dom = await JSDOM.fromURL(
      `http://127.0.0.1:${h.server.address().port}/arcade/`,
      {
        resources: "usable",
        runScripts: "dangerously",
        pretendToBeVisual: true,
        virtualConsole: vc,
        beforeParse(w) {
          w.HTMLCanvasElement.prototype.getContext = () =>
            new Proxy(
              {},
              {
                get: (t, p) => t[p] || (t[p] = () => {}),
                set: (t, p, v) => ((t[p] = v), true),
              },
            );
        },
      },
    );
    let d = dom.window.document;
    await until(() =>
      d.querySelector("#network").textContent.includes("Connected"),
    );
    d.querySelector("#name").value = "Tester";
    d.querySelector("#bot").click();
    await until(() => !d.querySelector("#room").classList.contains("hidden"));
    assert.match(d.querySelector("#players").textContent, /Bot/);
    d.querySelector("#ready").click();
    await until(() => !d.querySelector("#play").classList.contains("hidden"));
    await until(() =>
      d.querySelector("#matchStatus").textContent.includes("Starting"),
    );
    assert.equal(d.querySelector("#gameName").textContent, "Sumo");
    assert.equal(errors.length, 0);
  } finally {
    if (dom) dom.window.close();
    await h.close();
  }
});
