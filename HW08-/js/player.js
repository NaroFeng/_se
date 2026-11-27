/**
 * js/player.js — SVG 互動封包播放器（引擎層，100% 資料驅動）
 *
 * 引擎本身不知道任何章節文字、步驟數或 API payload：
 * 所有內容都來自 data/traces/*.json 的 trace 物件。
 * 新增一章不需要修改本檔。
 *
 * 節點座標（viewBox 0 0 340 250）為版面固定骨架，與章節內容無關。
 */

const SVG_NS = "http://www.w3.org/2000/svg";

/** 四個固定節點：id 對應 trace 步驟中的 from / to。 */
const NODES = {
  user: { label: "User", sub: "使用者", color: "var(--n-user)" },
  host: { label: "Host", sub: "你的程式", color: "var(--n-host)" },
  llm: { label: "LLM API", sub: "雲端模型", color: "var(--n-llm)" },
  tool: { label: "Local Tool", sub: "本地工具", color: "var(--n-tool)" },
};

/** 節點在 viewBox 中的中心點（菱形版面：Host 在左，負責所有往返）。 */
const POS = {
  user: { x: 170, y: 46 },
  llm: { x: 280, y: 125 },
  tool: { x: 170, y: 204 },
  host: { x: 60, y: 125 },
};

const NODE_R = 27;
const VIEW_W = 340;
const VIEW_H = 250;
const ANIM_MS = 820;
const HOLD_MS = 720;

function svgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const key of Object.keys(attrs)) el.setAttribute(key, attrs[key]);
  }
  return el;
}

function h(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/** 兩個節點之間的連線幾何：沿圓周裁切，避免線段穿過節點。 */
function edgeGeometry(fromId, toId) {
  const a = POS[fromId];
  const b = POS[toId];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const pad = NODE_R + 7;
  return {
    x1: a.x + ux * pad,
    y1: a.y + uy * pad,
    x2: b.x - ux * pad,
    y2: b.y - uy * pad,
  };
}

function edgeKey(fromId, toId) {
  return [fromId, toId].sort().join("-");
}

export class TracePlayer {
  /**
   * @param {HTMLElement} root 播放器掛載點
   * @param {{onStep?:Function, indicator?:HTMLElement}} options
   */
  constructor(root, options = {}) {
    this.root = root;
    this.onStep = options.onStep || (() => {});
    this.indicator = options.indicator || null;

    this.trace = null;
    this.steps = [];
    this.index = 0;
    this.mode = "idle"; // idle | playing | paused
    this._loopToken = 0;
    this._animSeq = 0;
    this._edgeMap = new Map();

    this._buildDom();
    this._bindControls();
  }

  /* ---------------- DOM ---------------- */

  _buildDom() {
    this.root.innerHTML = "";

    const stage = h("div", "stage-wrap");
    const svg = svgEl("svg", {
      class: "stage-svg",
      viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
      role: "img",
      "aria-label": "封包在四個節點之間流動的示意圖",
    });

    this.edgeLayer = svgEl("g", { class: "edges" });
    this.nodeLayer = svgEl("g", { class: "nodes" });
    this.packetLayer = svgEl("g", { class: "packet-layer" });
    this.styleEl = svgEl("style", { type: "text/css" });

    Object.keys(NODES).forEach((id) => {
      const def = NODES[id];
      const p = POS[id];
      const g = svgEl("g", { class: "node", "data-node": id });

      const circle = svgEl("circle", {
        class: "node-circle",
        cx: p.x,
        cy: p.y,
        r: NODE_R,
        fill: "#0d1530",
        stroke: def.color,
        "stroke-width": 2,
      });

      const label = svgEl("text", {
        class: "node-label",
        x: p.x,
        y: p.y - 2,
        fill: def.color,
      });
      label.textContent = def.label;
      // 長標籤自動縮小，避免超出圓形節點（inline style 優先於 CSS 規則）
      label.style.fontSize = def.label.length > 8 ? "10px" : "12px";

      const sub = svgEl("text", {
        class: "node-sub",
        x: p.x,
        y: p.y + 12,
        fill: "#c3cde6",
      });
      sub.textContent = def.sub;

      g.append(circle, label, sub);
      this.nodeLayer.append(g);
    });

    this.packet = svgEl("g", { class: "packet" });
    this.packet.append(
      svgEl("circle", { class: "packet-ring", cx: 0, cy: 0, r: 9 }),
      svgEl("circle", { class: "packet-dot", cx: 0, cy: 0, r: 4.5 })
    );
    this.packetLayer.append(this.packet);

    // 封包標籤：固定在連線中點，避免移動到節點上造成遮擋
    this.labelLayer = svgEl("g", { class: "packet-label-layer" });
    this.packetLabelBg = svgEl("rect", {
      class: "packet-label-bg",
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      rx: 5,
      ry: 5,
    });
    this.packetLabel = svgEl("text", { class: "packet-label", x: 0, y: 0 });
    this.labelLayer.append(this.packetLabelBg, this.packetLabel);
    this.packetLayer.append(this.labelLayer);

    svg.append(this.edgeLayer, this.nodeLayer, this.packetLayer, this.styleEl);
    stage.append(svg);

    // Token 計量表
    this.meter = h("div", "meter");
    this.meterRows = {};
    ["prompt", "completion"].forEach((key) => {
      const row = h("div", "meter-row");
      const label = h("span", "meter-label", key);
      const track = h("div", "meter-track");
      const fill = h("div", `meter-fill ${key}`);
      track.append(fill);
      const value = h("span", "meter-val", "0");
      row.append(label, track, value);
      this.meter.append(row);
      this.meterRows[key] = { fill, value };
    });
    this.meterNote = h("div", "meter-note", "");
    this.meter.append(this.meterNote);

    // 控制列
    this.controls = h("div", "controls");
    this.btnPrev = h("button", "ctrl-btn", "上一步");
    this.btnPrev.type = "button";
    this.btnPlay = h("button", "ctrl-btn primary", "播放");
    this.btnPlay.type = "button";
    this.btnNext = h("button", "ctrl-btn", "下一步");
    this.btnNext.type = "button";
    this.btnReplay = h("button", "ctrl-btn", "重播");
    this.btnReplay.type = "button";
    this.controls.append(this.btnPrev, this.btnPlay, this.btnNext, this.btnReplay);

    this.root.append(stage, this.meter, this.controls);
  }

  _bindControls() {
    this.btnPrev.addEventListener("click", () => this.prev());
    this.btnNext.addEventListener("click", () => this.next());
    this.btnPlay.addEventListener("click", () => this.togglePlay());
    this.btnReplay.addEventListener("click", () => this.replay());
  }

  /* ---------------- 資料載入 ---------------- */

  /**
   * @param {object} trace data/traces/*.json 的內容
   */
  load(trace) {
    this.stop();
    this.trace = trace;
    this.steps = Array.isArray(trace.steps) ? trace.steps : [];
    this.index = 0;

    this._buildEdges();
    this._paintNodes(trace.active_nodes || []);
    this._paintMeter();
    this._paintIndicator();

    this.btnPrev.disabled = this.steps.length <= 1;
    this.btnNext.disabled = this.steps.length <= 1;

    if (this.steps.length) {
      this.goTo(0, { animate: false });
    } else {
      this.packet.style.setProperty("--px", "0px");
      this.packet.style.setProperty("--py", "0px");
    }
    return this;
  }

  _buildEdges() {
    this.edgeLayer.innerHTML = "";
    this._edgeMap.clear();
    this.steps.forEach((step) => {
      if (!POS[step.from] || !POS[step.to]) return;
      const key = edgeKey(step.from, step.to);
      if (this._edgeMap.has(key)) return;
      const g = edgeGeometry(step.from, step.to);
      const line = svgEl("line", {
        class: "edge",
        x1: g.x1,
        y1: g.y1,
        x2: g.x2,
        y2: g.y2,
      });
      this._edgeMap.set(key, line);
      this.edgeLayer.append(line);
    });
  }

  _paintNodes(activeIds) {
    const active = new Set(activeIds);
    this.nodeLayer.querySelectorAll(".node").forEach((g) => {
      const id = g.getAttribute("data-node");
      const on = active.size === 0 || active.has(id);
      const circle = g.querySelector(".node-circle");
      const label = g.querySelector(".node-label");
      const sub = g.querySelector(".node-sub");
      if (on) {
        circle.setAttribute("opacity", "1");
        circle.setAttribute("stroke-width", "2.4");
        label.setAttribute("opacity", "1");
        sub.setAttribute("opacity", "0.85");
      } else {
        circle.setAttribute("opacity", "0.25");
        circle.setAttribute("stroke-width", "1.6");
        label.setAttribute("opacity", "0.25");
        sub.setAttribute("opacity", "0.22");
      }
    });
  }

  _paintMeter() {
    const step = this.steps[this.index];
    const limit = Math.max(1, (this.trace && this.trace.context_limit) || 512);
    const usage = (step && step.token_usage) || { prompt: 0, completion: 0 };

    ["prompt", "completion"].forEach((key) => {
      const value = Number(usage[key] || 0);
      const row = this.meterRows[key];
      row.fill.style.width = `${clamp((value / limit) * 100, 0, 100)}%`;
      row.value.textContent = String(value);
    });

    const total = Number(usage.prompt || 0) + Number(usage.completion || 0);
    const pct = ((total / limit) * 100).toFixed(1);
    this.meterNote.textContent = `prompt + completion = ${total} / 模擬視窗上限 ${limit} tokens（${pct}%）`;
  }

  _paintIndicator() {
    if (!this.indicator) return;
    const total = this.steps.length;
    const current = total ? this.index + 1 : 0;
    this.indicator.textContent = `Step ${current} / ${total}`;
  }

  _paintEdges(step) {
    if (!step) return;
    const currentKey = edgeKey(step.from, step.to);
    this._edgeMap.forEach((line, key) => {
      const isCurrent = key === currentKey;
      line.classList.toggle("is-active", isCurrent);
      line.classList.toggle("is-dim", !isCurrent);
    });
  }

  /* ---------------- 導覽 ---------------- */

  goTo(index, options = {}) {
    if (!this.steps.length) return;
    const animate = options.animate !== false;
    const emit = options.emit !== false;
    this.index = clamp(index, 0, this.steps.length - 1);

    const step = this.steps[this.index];
    this._paintEdges(step);
    this._paintMeter();
    this._paintIndicator();
    this._placeAtStart(step);

    this.btnPrev.disabled = this.index === 0;
    this.btnNext.disabled = this.index === this.steps.length - 1;

    if (emit) this.onStep(step, this.index);
    if (animate) this._runAnimation();
  }

  next() {
    if (this.index >= this.steps.length - 1) return;
    this.stop();
    this.goTo(this.index + 1, { animate: true });
  }

  prev() {
    if (this.index <= 0) return;
    this.stop();
    this.goTo(this.index - 1, { animate: true });
  }

  replay() {
    if (!this.steps.length) return;
    this.stop();
    this._placeAtStart(this.steps[this.index]);
    this._runAnimation();
  }

  /* ---------------- 播放 / 暫停 ---------------- */

  togglePlay() {
    if (this.mode === "playing") {
      this.pause();
    } else {
      this.play();
    }
  }

  play() {
    if (!this.steps.length) return;
    if (this.mode === "playing") return;

    if (this.mode === "paused") {
      this.mode = "playing";
      this.packet.style.animationPlayState = "running";
      this._updatePlayButton();
      return;
    }

    this.mode = "playing";
    this._updatePlayButton();
    this._loop();
  }

  pause() {
    if (this.mode !== "playing") return;
    this.mode = "paused";
    this.packet.style.animationPlayState = "paused";
    this._updatePlayButton();
  }

  stop() {
    this._loopToken++;
    this.mode = "idle";
    this.packet.style.animationPlayState = "running";
    this._updatePlayButton();
  }

  _updatePlayButton() {
    this.btnPlay.textContent = this.mode === "playing" ? "暫停" : "播放";
  }

  async _loop() {
    this._loopToken++;
    const token = this._loopToken;
    while (token === this._loopToken) {
      await this._runAnimation();
      if (token !== this._loopToken) return;
      await this._delay(HOLD_MS);
      if (token !== this._loopToken) return;
      if (this.index < this.steps.length - 1) {
        this.goTo(this.index + 1, { animate: false });
      } else {
        this.mode = "idle";
        this._updatePlayButton();
        return;
      }
    }
  }

  _delay(ms) {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }

  /* ---------------- 封包動畫 ---------------- */

  _placeAtStart(step) {
    if (!step || !POS[step.from] || !POS[step.to]) return;
    const g = edgeGeometry(step.from, step.to);
    this.packet.style.setProperty("--px", `${g.x1}px`);
    this.packet.style.setProperty("--py", `${g.y1}px`);
    this.packet.style.animationName = "none";
    this._placeLabel(step);
  }

  /**
   * 標籤定位：放在連線中點並垂直於連線偏移，
   * 自動選擇離四個節點都最遠的一側，避免遮住任何節點。
   */
  _placeLabel(step) {
    if (!POS[step.from] || !POS[step.to]) return;

    const g = edgeGeometry(step.from, step.to);
    const mx = (g.x1 + g.x2) / 2;
    const my = (g.y1 + g.y2) / 2;
    const dx = g.x2 - g.x1;
    const dy = g.y2 - g.y1;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py = dx / len;

    // 先量測文字寬度，才能計算避開節點所需的距離
    this.packetLabel.textContent = step.packet_label || "";
    this.packetLabel.setAttribute("x", "0");
    this.packetLabel.setAttribute("y", "0");
    let width = 60;
    try {
      const box = this.packetLabel.getBBox();
      if (box.width > 0) width = box.width + 12;
    } catch (err) {
      width = 60;
    }
    const halfWidth = width / 2;

    const offset = 19;
    let best = null;
    [1, -1].forEach((side) => {
      const lx = mx + px * side * offset;
      const ly = my + py * side * offset + 4;
      let clearance = Infinity;
      Object.keys(POS).forEach((id) => {
        const n = POS[id];
        const dist = Math.hypot(lx - n.x, ly - n.y);
        clearance = Math.min(clearance, dist - NODE_R - halfWidth);
      });
      if (!best || clearance > best.clearance) best = { lx, ly, clearance };
    });

    this.packetLabel.setAttribute("x", best.lx.toFixed(1));
    this.packetLabel.setAttribute("y", best.ly.toFixed(1));

    let box = null;
    try {
      box = this.packetLabel.getBBox();
    } catch (err) {
      box = null;
    }
    if (box && box.width > 0) {
      this.packetLabelBg.setAttribute("x", (box.x - 6).toFixed(1));
      this.packetLabelBg.setAttribute("y", (box.y - 2.5).toFixed(1));
      this.packetLabelBg.setAttribute("width", (box.width + 12).toFixed(1));
      this.packetLabelBg.setAttribute("height", (box.height + 5).toFixed(1));
    }
  }

  _runAnimation() {
    const step = this.steps[this.index];
    if (!step || !POS[step.from] || !POS[step.to]) return Promise.resolve();

    const g = edgeGeometry(step.from, step.to);
    this.packet.style.setProperty("--px", `${g.x1}px`);
    this.packet.style.setProperty("--py", `${g.y1}px`);
    this.packet.style.animationName = "none";
    this.packet.style.animationPlayState = "running";
    // 強制重繪，讓 animationend 能再次觸發
    void this.packet.getBoundingClientRect();

    const name = `pkt-${this.index}-${this._animSeq++}`;
    this.styleEl.textContent =
      `@keyframes ${name}{from{transform:translate(${g.x1}px,${g.y1}px)}` +
      `to{transform:translate(${g.x2}px,${g.y2}px)}}`;

    this.packet.style.animationName = name;
    this.packet.style.animationDuration = `${ANIM_MS}ms`;
    this.packet.style.animationTimingFunction = "cubic-bezier(0.42,0,0.2,1)";
    this.packet.style.animationFillMode = "forwards";

    this._placeLabel(step);

    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        this.packet.removeEventListener("animationend", finish);
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(finish, ANIM_MS + 400);
      this.packet.addEventListener("animationend", finish);
    });
  }
}

export default TracePlayer;
