function createEditor(c, options, setState) {
  const g = c.getContext("2d"),
    src = document.createElement("canvas"),
    a = src.getContext("2d");
  const ui = { show: true, large: false, erase: false };
  const controller = new AbortController();
  function refresh() {
    if (!controller.signal.aborted)
      setState({ ...ui, items: items.slice(), active, locked });
  }
  const palette = {
    green: "#008842",
    red: "#d52c26",
    yellow: "#b47900",
    blue: "#1664cc",
    orange: "#db5900",
    purple: "#7548cd",
  };
  let boxes = [],
    history = [],
    start = null,
    version = 0;
  const example = new Image();
  example.src = __PHOTO__;
  async function sample() {
    lock(true);
    const id = ++version;
    try {
      await example.decode();
      if (id !== version || active >= 0) return;
      src.width = example.naturalWidth;
      src.height = example.naturalHeight;
      a.drawImage(example, 0, 0);
      load("配电箱巡检 · 现场示例");
    } catch {
      ui.info = "无法加载示例，请选择本地图片。";
    } finally {
      if (id === version) lock(false);
    }
  }
  function load(name) {
    c.width = src.width;
    c.height = src.height;
    if (ui.large) zoom(true);
    ui.name = name + "　" + c.width + " × " + c.height;
    boxes = [];
    history = [];
    paint();
    ui.info = "图片已就绪，请在左侧发送识别要求。";
    ui.reply = "";
    refresh();
  }
  function paint(force = false) {
    g.drawImage(src, 0, 0);
    ui.url = null;
    ui.count =
      "AI 标注 " +
      boxes.filter((b) => b[4] !== "人工").length +
      "　人工 " +
      boxes.filter((b) => b[4] === "人工").length;
    refresh();
    if (!ui.show && !force) return;
    let f = Math.max(1, Math.round(c.width / 42));
    g.font = "bold " + f + "px sans-serif";
    g.lineWidth = Math.max(1, f / 7);
    boxes.forEach(([x, y, w, h, k, arrow, category, tone], i) => {
      g.strokeStyle = g.fillStyle =
        palette[tone] ||
        (arrow ? "#bd2c19" : k === "人工" ? "#7548cd" : "#006b57");
      let label = arrow ? k : (category || k) + " " + (i + 1),
        W = Math.min(c.width, g.measureText(label).width + 0.65 * f),
        H = f * 1.5;
      let Y = y >= H ? y - H : y,
        X = Math.max(0, Math.min(x, c.width - W));
      if (arrow) {
        const above = y >= H + 2 * f || c.height - y - h < 2 * f + H,
          sign = above ? 1 : -1;
        const tx = x + w / 2,
          ty = above ? y : y + h;
        X = Math.max(0, Math.min(tx - W / 2, c.width - W));
        Y = Math.max(
          0,
          Math.min(c.height - H, above ? ty - H - 2.4 * f : ty + 2.4 * f),
        );
        g.beginPath();
        g.moveTo(tx, above ? Y + H : Y);
        g.lineTo(tx, ty - sign * 0.5 * f);
        g.stroke();
        g.beginPath();
        g.moveTo(tx, ty);
        g.lineTo(tx - 0.42 * f, ty - sign * 0.8 * f);
        g.lineTo(tx + 0.42 * f, ty - sign * 0.8 * f);
        g.fill();
      } else g.strokeRect(x, y, w, h);
      g.fillRect(X, Y, W, H);
      g.fillStyle = "white";
      g.fillText(label, X + 0.3 * f, Y + f * 1.1, W - 0.55 * f);
    });
  }
  let items = [],
    active = -1,
    locked = false;
  async function removeItem(i) {
    if (locked) return;
    stash();
    items.splice(i, 1);
    ui.reply = "";
    if (i < active) active--;
    else if (i === active) {
      active = -1;
      if (!items.length) sample();
      else {
        lock(true);
        try {
          for (let j = 0; j < items.length; j++)
            if (await view((i + j) % items.length)) break;
          if (active < 0) {
            sample();
            ui.reply = "剩余图片无法读取，请重新选择";
          }
        } finally {
          lock(false);
        }
      }
    }
    refresh();
  }

  function lock(on) {
    locked = on;
    c.style.pointerEvents = on ? "none" : "";
    if (!on) ui.progress = "";
    refresh();
  }
  function stash() {
    if (active >= 0)
      Object.assign(items[active], { boxes, history, summary: ui.info });
  }
  async function view(i) {
    if (active === i) return true;
    stash();
    const item = items[i];
    try {
      const im = await createImageBitmap(item.file),
        s = Math.min(1, 3200 / Math.max(im.width, im.height));
      src.width = Math.max(1, Math.round(im.width * s));
      src.height = Math.max(1, Math.round(im.height * s));
      a.drawImage(im, 0, 0, src.width, src.height);
      im.close();
      active = i;
      load(item.file.name);
      boxes = item.boxes || [];
      history = item.history || [];
      if (item.summary) ui.info = item.summary;
      paint();
      return true;
    } catch {
      item.status = "读取失败";
      return false;
    }
  }
  async function navigate(i) {
    if (locked || !items[i]) return;
    const note = ui.reply;
    lock(true);
    try {
      ui.reply = (await view(i))
        ? note
        : "无法读取 " + items[i].file.name + "，保留上一张图。";
    } finally {
      lock(false);
    }
  }
  async function run(all = true) {
    if (locked) return;
    if (!options.current.target.trim()) {
      ui.info = "请填写识别目标";
      refresh();
      return;
    }
    let task =
      "目标：" +
      options.current.target +
      "，装备本身的颜色筛选：" +
      options.current.color +
      "，判断严格度 " +
      options.current.level +
      "/100。" +
      strategy(options.current.level)[2] +
      "。补充要求：" +
      options.current.msg;
    const ids = all && items.length ? items.map((_, i) => i) : [active];
    let done = 0;
    lock(true);
    try {
      for (const [n, i] of ids.entries()) {
        if (controller.signal.aborted) break;
        if (i >= 0 && !(await view(i))) continue;
        refresh();
        ui.url = null;
        ui.progress = "正在识别 " + (n + 1) + " / " + ids.length + "…";
        ui.info = "AI 正在分析当前图片，请稍候…";
        ui.reply = "";
        refresh();
        try {
          let response = await fetch("image-recognition/detect", {
            method: "POST",
            signal: controller.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              task,
              image: src.toDataURL("image/jpeg", 0.94),
            }),
          });
          let data = await response.json();
          if (!response.ok) throw Error(data.error);

          boxes = data.boxes.map(([x, y, r, b, k, tone]) => [
            (x * c.width) / 1000,
            (y * c.height) / 1000,
            ((r - x) * c.width) / 1000,
            ((b - y) * c.height) / 1000,
            k.replace(/^箭头[：:]/, "").slice(0, 16),
            /^箭头[：:]/.test(k),
            null,
            tone,
          ]);
          history = [];
          ui.show = true;
          paint();
          ui.info = data.summary;
          done++;
          if (items[i]) items[i].status = "已完成";
        } catch (e) {
          if (items[i]) items[i].status = "失败";
          ui.info = "识别未更新，保留原图及已有标注。" + e.message;
          if (e.message === "已取消") {
            stash();
            break;
          }
        }
        stash();
      }
    } finally {
      lock(false);
      ui.reply =
        "成功 " +
        done +
        " / " +
        ids.length +
        " 张" +
        (done < ids.length ? " · 失败 " + (ids.length - done) + " 张" : "");
      refresh();
    }
  }

  function demo() {
    items = [];
    active = -1;
    sample();
  }
  async function add(file) {
    if (!file.files.length) return;
    const old = items,
      idx = active;
    items = old.concat(
      Array.from(file.files, (f) => ({ file: f, status: "待识别" })),
    );
    file.value = "";
    lock(true);
    try {
      for (let i = old.length; i < items.length; i++) if (await view(i)) return;
      items = old;
      active = idx;
      ui.reply = "图片读取失败，保留原来的图片。";
    } finally {
      lock(false);
    }
  }
  function point(e) {
    let r = c.getBoundingClientRect();
    return [
      Math.max(
        0,
        Math.min(c.width, ((e.clientX - r.left) * c.width) / r.width),
      ),
      Math.max(
        0,
        Math.min(c.height, ((e.clientY - r.top) * c.height) / r.height),
      ),
    ];
  }

  let erase = false,
    drag;
  function zoom(on) {
    ui.large = on;
    c.style.width = on
      ? Math.min(innerWidth - 120, (innerHeight * 0.88 * c.width) / c.height) +
        "px"
      : "";
    refresh();
  }
  window.addEventListener(
    "resize",
    () => {
      if (ui.large) zoom(true);
    },
    { signal: controller.signal },
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && ui.large) zoom(false);
    },
    { signal: controller.signal },
  );
  function hit(x, y) {
    let radius = (9 * c.width) / c.getBoundingClientRect().width;
    for (let i = boxes.length - 1; i >= 0; i--) {
      let [l, t, w, h, k] = boxes[i];
      if (k !== "人工" || erase) continue;
      for (let X of [l, l + w])
        for (let Y of [t, t + h])
          if (Math.hypot(X - x, Y - y) < Math.min(radius, w * 0.35, h * 0.35))
            return { i, anchor: [X === l ? l + w : l, Y === t ? t + h : t] };
    }
    return {
      i: boxes.findLastIndex(
        ([l, t, w, h, k]) =>
          (erase || k === "人工") &&
          x >= l &&
          x <= l + w &&
          y >= t &&
          y <= t + h,
      ),
    };
  }
  c.onpointerdown = (e) => {
    if (locked || start) return;
    start = point(e);
    drag = { ...hit(...start), before: boxes.slice(), id: e.pointerId };
    c.setPointerCapture(e.pointerId);
  };
  function update(e) {
    let [x, y] = point(e),
      [u, v] = start,
      dx = x - u,
      dy = y - v;
    if (
      (Math.hypot(dx, dy) * c.getBoundingClientRect().width) / c.width < 4 &&
      !drag.moved
    )
      return;
    drag.moved = true;
    if (erase || !ui.show) return;
    let { i, anchor, before } = drag;
    boxes = before.slice();
    if (i >= 0 && !anchor) {
      let [l, t, w, h, ...rest] = before[i];
      boxes[i] = [
        Math.max(0, Math.min(c.width - w, l + dx)),
        Math.max(0, Math.min(c.height - h, t + dy)),
        w,
        h,
        ...rest,
      ];
    } else {
      let [X, Y] = anchor || start;
      if (Math.min(Math.abs(x - X), Math.abs(y - Y)) > 2)
        boxes[i < 0 ? boxes.length : i] = [
          Math.min(x, X),
          Math.min(y, Y),
          Math.abs(x - X),
          Math.abs(y - Y),
          ...(i < 0
            ? ["人工", false, options.current.target.trim() || "人工"]
            : before[i].slice(4)),
        ];
    }
    paint();
  }
  c.onpointermove = (e) => {
    if (!start) {
      const h = hit(...point(e));
      c.style.cursor = erase
        ? "not-allowed"
        : h.anchor
          ? "nwse-resize"
          : h.i >= 0
            ? "move"
            : "crosshair";
    } else if (e.pointerId === drag.id) update(e);
  };
  c.onpointercancel = () => {
    if (start) boxes = drag.before;
    start = null;
    paint();
  };
  c.onpointerup = (e) => {
    if (!start || drag.id !== e.pointerId) return;
    update(e);
    start = null;
    if (!drag.moved) {
      if (!erase) {
        zoom(!ui.large);
        return;
      }
      if (drag.i < 0 || !ui.show) return;
      boxes.splice(drag.i, 1);
    } else if (erase || !ui.show) return;
    history.push(drag.before);
    paint();
  };
  function save() {
    paint(true);
    let url = c.toDataURL();
    paint();
    ui.url = url;
    refresh();
    let link = document.createElement("a");
    link.href = url;
    link.download = "巡检标注.png";
    link.click();
  }
  function json() {
    const result = {
      image: ui.name,
      width: c.width,
      height: c.height,
      annotations: boxes.map(([x, y, w, h, k, arrow, label, tone]) => ({
        color: tone || (k === "人工" ? "purple" : arrow ? "red" : "green"),
        label: label || k,
        kind: arrow ? "arrow" : "box",
        source: k === "人工" ? "manual" : "ai",
        xywh: [x, y, w, h].map(Math.round),
      })),
    };
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }),
    );
    link.download = "annotations.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }

  sample();
  return {
    demo,
    add,
    navigate,
    run,
    removeItem,
    zoom,
    json,
    save,
    toggle() {
      ui.show = !ui.show;
      paint();
    },
    erase() {
      ui.erase = erase = !erase;
      refresh();
    },
    undo() {
      boxes = history.pop() || boxes;
      paint();
    },
    dispose() {
      controller.abort();
      version++;
      c.onpointerdown =
        c.onpointermove =
        c.onpointercancel =
        c.onpointerup =
          null;
    },
  };
}
