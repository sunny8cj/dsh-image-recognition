import assert from "node:assert/strict";
import { detect, apply } from "./lib/index.js";
let output = { summary: "示例", boxes: [[1, 1, 5, 6, "帽", "green"]] };
const payload = { image: "data:image/jpeg;base64,/9j/2Q==", task: "安全帽" };
const deps = {
  agentDefaultModel: {
    currentSelection: () => ({ provider: "test", model: "vision" }),
  },
  attachments: { saveImage: async (x) => x },
  llm: {
    prepareCall: async (route) => ({
      async *stream(o) {
        assert.equal(route.model, "vision");
        assert.equal(
          o.messages[0].content[1].attachment.mediaType,
          "image/jpeg",
        );
        assert.match(o.system, /防护帽壳/);
        yield { type: "text-delta", text: JSON.stringify(output) };
      },
    }),
  },
};
const ctx = { get: (k) => deps[k] };
assert.deepEqual((await detect(ctx, payload)).boxes, output.boxes);
output.boxes[0][3] = 1001;
await assert.rejects(detect(ctx, payload), /坐标/);
await assert.rejects(detect(ctx, {}), /图片/);
await assert.rejects(detect({ get: () => null }, payload), /登录/);
let handler;
apply({
  ...ctx,
  effect: (f) => f(),
  webServer: {
    register: (r) => {
      assert.equal(r.auth, "required");
      handler = r.handler;
    },
  },
});
await handler({}, { writeHead: (n) => assert.equal(n, 403), end() {} });
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
const { window: w } = new JSDOM('<div id="app"></div>');
const calls = [],
  drawn = [],
  slots = {};
Object.assign(globalThis, {
  window: w,
  document: w.document,
  Image: w.Image,
  AbortController: w.AbortController,
  IS_REACT_ACT_ENVIRONMENT: true,
  createImageBitmap: async () => ({ width: 800, height: 400, close() {} }),
  fetch: async (url, opts) => {
    assert.equal(url, "image-recognition/detect");
    calls.push(JSON.parse(opts.body).task);
    return {
      ok: true,
      json: async () => ({
        summary: "图" + calls.length,
        boxes: [[10, 20, 200, 400, "已戴", "green"]],
      }),
    };
  },
});
w.HTMLImageElement.prototype.decode = async function () {
  assert.match(this.src, /^data:image\/jpeg;base64,/);
};
w.HTMLCanvasElement.prototype.getContext = () => ({
  drawImage() {},
  strokeRect(...a) {
    drawn.push(a);
  },
  measureText() {
    return { width: 50 };
  },
  fillRect() {},
  fillText() {},
});
w.HTMLCanvasElement.prototype.toDataURL = () => payload.image;
w.__ModuleLoader__ = {
  load: (m) =>
    m
      .factory((name) => {
        assert.equal(name, "react");
        return React;
      })
      .apply({
        slots: {
          inject: (n, f) => f(),
          register: (m, c) => (slots[m.name] = c),
        },
      }),
};
await import("./lib/client.js");
assert.ok(slots["sidebar.panellist"]);
const q = (s) => document.querySelector(s),
  root = createRoot(q("#app"));
await act(async () => root.render(React.createElement(slots.main)));
assert.ok(q("canvas") && !q("iframe"));
const change = (el) =>
  act(async () => {
    el.dispatchEvent(new w.Event("change", { bubbles: true }));
  });
const presets = q('[aria-label="常用要求"]');
presets.selectedIndex = 1;
await change(presets);
assert.equal(q("select").value, "安全帽和安全带");
const file = q("[type=file]");
Object.defineProperty(file, "files", {
  value: [{ name: "first" }, { name: "second" }],
});
await change(file);
assert.equal(q("#queue").children.length, 2);
await act(async () => q("#run").click());
assert.equal(calls.length, 2);
const prev = q('[aria-label="上一张"]');
const next = q('[aria-label="下一张"]');
assert.ok(next.disabled && !prev.disabled);
next.click();
assert.equal(q(".note").textContent, "图2");
assert.match(calls[0], /绿色框/);
assert.deepEqual(drawn.at(-1), [8, 8, 152, 152]);
await act(async () => q('[aria-label="上一张"]').click());
assert.ok(prev.disabled && !next.disabled);
prev.click();
assert.equal(q(".note").textContent, "图1");
await act(async () => q('[aria-label="移除 first"]').click());
assert.equal(q("#queue").children.length, 1);
await act(async () => root.unmount());
console.log(
  "PASS React host, settings, batch, coordinates, navigation, removal, cleanup",
);
