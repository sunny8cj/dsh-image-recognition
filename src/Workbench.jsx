const templates = [
  [
    "双色检查",
    "安全帽和安全带",
    "逐人框出全身。两项都戴用绿色框，只戴一项用红色框，两项都没戴用红色框。遮挡无法判断用橙色框。",
  ],
  [
    "只标异常",
    "安全帽",
    "仅对明确未戴安全帽的人，用红色箭头指向头部，写“未戴安全帽”。",
  ],
  [
    "安全带挂点",
    "安全带",
    "检查安全带和挂钩连接。明确未挂用红框，挂点不可见用橙框标注待复核。",
  ],
  ["按区域检查", null, "只检查画面左半边的人，忽略背景和地面放置的装备。"],
  [
    "汇总人数",
    null,
    "在摘要分别统计已佩戴、未佩戴、无法判断的人数，并说明遮挡位置。",
  ],
];
function strategy(value) {
  if (value < 35)
    return [
      "宽松",
      "0–34 适合初筛。尽量找出疑似目标，可能多报。",
      "优先减少漏检，有可见线索但证据不足的目标标为待复核，不作确定判断",
    ];
  if (value < 70)
    return [
      "均衡",
      "35–69 适合日常巡检，建议先用 45。遮挡不清的单独说明。",
      "根据清晰可见的特征判断，遮挡或证据不足时在摘要中列为待复核",
    ];
  return [
    "严格",
    "70–100 适合减少误报。只确认特征清晰的目标，可能漏掉远处或模糊的目标。",
    "仅对证据清晰完整的目标作出判断，模糊或局部遮挡导致证据不足时只在摘要说明，不计入确认数",
  ];
}

function Page() {
  const [goal, setGoal] = React.useState("安全帽"),
    [custom, setCustom] = React.useState(""),
    [color, setColor] = React.useState("不限"),
    [level, setLevel] = React.useState(45),
    [msg, setMsg] = React.useState("");
  const [state, setState] = React.useState({
    items: [],
    active: -1,
    locked: true,
    show: true,
  });
  const { items, active, locked, large, erase, show } = state;
  const canvas = React.useRef(null),
    editor = React.useRef(null),
    input = React.useRef(null);
  const options = React.useRef({});
  React.useLayoutEffect(() => {
    options.current = {
      target: goal === "自定义" ? custom : goal,
      color,
      level,
      msg,
    };
  });
  React.useLayoutEffect(() => {
    const app = createEditor(canvas.current, options, setState);
    editor.current = app;
    return () => app.dispose();
  }, []);
  function choose(e) {
    const entry = templates[e.target.value];
    if (!entry) return;
    if (entry[1]) setGoal(entry[1]);
    setMsg(entry[2]);
  }
  function run(all = true) {
    editor.current.run(all);
  }
  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        height: "100%",
        overflow: "auto",
        width: "100%",
      }}
    >
      <style>{__CSS__}</style>
      <div id="dsh-inspect">
        <header>
          <b>图像识别</b>
          <span className="tag">DSH 默认模型</span>
        </header>
        <div className="layout">
          <section>
            <b>识别设置</b>
            <div className="bar">
              <button disabled={locked} onClick={() => input.current.click()}>
                ＋ 选择图片
              </button>
              <button disabled={locked} onClick={() => editor.current.demo()}>
                示例图
              </button>
            </div>
            <input
              ref={input}
              hidden
              multiple
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-label="选择现场图片"
              onChange={(e) => editor.current.add(e.target)}
            />
            <small>可多次追加图片，点击 × 移除单张。</small>
            <div id="queue">
              {items.map(({ file, status }, i) => (
                <div key={i}>
                  <button
                    className="item"
                    disabled={locked}
                    aria-current={i === active}
                    title={file.name}
                    onClick={() => editor.current.navigate(i)}
                  >
                    {i + 1} · {status} · {file.name}
                  </button>
                  <button
                    disabled={locked}
                    aria-label={"移除 " + file.name}
                    onClick={() => editor.current.removeItem(i)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <label>
              识别目标
              <select
                disabled={locked}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
              >
                <option>安全帽</option>
                <option>安全带</option>
                <option>安全帽和安全带</option>
                <option>自定义</option>
              </select>
            </label>
            {goal === "自定义" && (
              <input
                disabled={locked}
                type="text"
                aria-label="自定义目标"
                placeholder="输入目标名称"
                maxLength={40}
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
              />
            )}
            <label>
              物体颜色
              <select
                disabled={locked}
                value={color}
                onChange={(e) => setColor(e.target.value)}
              >
                <option>不限</option>
                <option>黄色</option>
                <option>红色</option>
                <option>蓝色</option>
              </select>
            </label>
            <div className="strict">
              <label htmlFor="strictness">判断严格度</label>
              <button
                id="help"
                aria-label="查看严格度说明"
                aria-describedby="guidance"
              >
                ?
              </button>
              <small role="tooltip" id="guidance">
                {[0, 35, 70].map((n) => {
                  const Tag =
                    strategy(n)[0] === strategy(level)[0] ? "strong" : "span";
                  return (
                    <Tag key={n}>{strategy(n).slice(0, 2).join(" · ")}</Tag>
                  );
                })}
                严格度不代表准确率。
              </small>
              <output>
                {level}/100 · {strategy(level)[0]}
              </output>
              <input
                disabled={locked}
                id="strictness"
                type="range"
                min="0"
                max="100"
                value={level}
                onChange={(e) => setLevel(+e.target.value)}
              />
            </div>
            <label>
              AI 识别要求
              <textarea
                disabled={locked}
                rows={3}
                maxLength={600}
                placeholder="例如，只框出戴在头上的安全帽"
                value={msg}
                onChange={(e) => setMsg(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    run();
                  }
                }}
              />
            </label>
            <select
              aria-label="常用要求"
              disabled={locked}
              value=""
              onChange={choose}
            >
              <option value="">常用要求 · 选择填入</option>
              {templates.map(([name], i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
            <button id="run" disabled={locked} onClick={() => run()}>
              {state.progress ||
                (items.length > 1
                  ? "识别全部 " + items.length + " 张 ↑"
                  : state.reply
                    ? "重新识别 ↑"
                    : "发送并识别 ↑")}
            </button>
            {items.length > 1 && (
              <button disabled={locked} onClick={() => run(false)}>
                仅识别当前图片
              </button>
            )}
            <small>
              识别会使用所选平台的模型额度。结果将替换原标注，请人工复核。
            </small>
            <small aria-live="polite">{state.reply}</small>
          </section>
          <section>
            <div className="bar">
              <b>标注预览</b>
              <label className="push">
                <input
                  type="checkbox"
                  disabled={locked}
                  checked={show}
                  onChange={() => editor.current.toggle()}
                />{" "}
                显示标注
              </label>
              <button disabled={locked} onClick={() => editor.current.json()}>
                导出 JSON
              </button>
              <button disabled={locked} onClick={() => editor.current.save()}>
                导出 PNG ↓
              </button>
            </div>
            {items.length > 1 && (
              <select
                disabled={locked}
                aria-label="查看图片"
                value={active}
                onChange={(e) => editor.current.navigate(+e.target.value)}
              >
                {items.map(({ file, status }, i) => (
                  <option key={i} value={i}>
                    {i + 1} / {items.length} · {status} · {file.name}
                  </option>
                ))}
              </select>
            )}
            <small>{state.name}</small>
            <div id="stage" className={large ? "large" : ""}>
              {items.length > 1 && (
                <button
                  disabled={locked || active <= 0}
                  aria-label="上一张"
                  onClick={() => editor.current.navigate(active - 1)}
                >
                  ‹
                </button>
              )}
              <canvas ref={canvas} aria-label="标注图，点击放大" />
              {items.length > 1 && (
                <button
                  disabled={locked || active >= items.length - 1}
                  aria-label="下一张"
                  onClick={() => editor.current.navigate(active + 1)}
                >
                  ›
                </button>
              )}
              {large && (
                <button
                  id="closeZoom"
                  onClick={() => editor.current.zoom(false)}
                >
                  退出放大 ×
                </button>
              )}
            </div>
            <div className="bar">
              <b aria-live="polite">{state.count}</b>
              <small>点击放大 · 拖动补框 · 拖框移动 · 拖角缩放</small>
              <button
                disabled={locked}
                aria-pressed={erase}
                onClick={() => editor.current.erase()}
              >
                {erase ? "退出删除" : "删除标注"}
              </button>
              <button
                className="push"
                disabled={locked}
                title="撤销标注"
                aria-label="撤销标注"
                onClick={() => editor.current.undo()}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                  strokeLinejoin="round" aria-hidden="true" style={{ display: "block" }}>
                  <path d="M9 4 3 10l6 6M3 10h11a7 7 0 0 1 7 7v2" />
                </svg>
              </button>
            </div>
            <div className="note" aria-live="polite">
              {state.info}
            </div>
            <small>AI 定位可能有偏差，请人工核对。重新识别会覆盖手工框。</small>
          </section>
        </div>
      </div>
    </div>
  );
}
