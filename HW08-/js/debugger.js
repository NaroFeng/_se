/**
 * js/debugger.js — 統一的嵌入式步進除錯器（引擎層，100% 資料驅動）
 *
 * 每個除錯器由 data/chapters/ch*.js 的 debuggers 物件提供腳本，本檔只負責呈現：
 *   1. 情境分頁（多情境時）+ 步進控制（上一步 / 下一步 / 重設 + Step X / N）
 *   2. Python Host 程式碼面板（行號 + 目前執行行高亮）
 *   3. 即時狀態與 I/O 面板（Token 狀態列、雙視圖、累積 messages[]、本機輸出）
 *
 * 本檔不含任何章節文字或 API payload。
 */

import { renderWireView } from "./json_view.js";
import { highlightCode } from "./highlight.js";

const PHASES = {
  host: { label: "Host 本機", tone: "host" },
  request: { label: "送出請求", tone: "request" },
  response: { label: "收到回應", tone: "response" },
  error: { label: "錯誤", tone: "error" },
  done: { label: "結論", tone: "done" },
};

const STATUS_META = {
  normal: { tag: "", cls: "" },
  resent: { tag: "重傳", cls: "is-resent" },
  new: { tag: "新增", cls: "is-new" },
  error: { tag: "錯誤", cls: "is-error" },
};

function h(tag, className, textContent) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (textContent !== undefined && textContent !== null) el.textContent = String(textContent);
  return el;
}

/** 行內格式：```lang、`code`、`**bold**` 與中文 `#標籤`，皆以安全 DOM 節點建構。 */
const INLINE_RE = /(```[A-Za-z]*|`[^`]+`|\*\*[^*]+\*\*|#[一-鿿][一-鿿A-Za-z0-9_]*)/g;

function renderInline(target, raw) {
  const text = raw == null ? "" : String(raw);
  text.split(INLINE_RE).forEach((part) => {
    if (!part) return;
    if (part.startsWith("```")) {
      target.append(h("code", "inline-code", part));
    } else if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
      const inner = part.slice(1, -1);
      const code = h("code", "inline-code", inner);
      if (inner.length > 32) code.classList.add("inline-code--wrap");
      target.append(code);
    } else if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
      target.append(h("strong", null, part.slice(2, -2)));
    } else if (part.length > 1 && part.startsWith("#")) {
      target.append(h("span", "inline-tag", part));
    } else {
      target.append(document.createTextNode(part));
    }
  });
}

/**
 * @param {HTMLElement} container 掛載點
 * @param {object} data { title, subtitle, scenarios: [...] }
 * @param {{mode?: 'explain'|'wire', onModeChange?: Function}} options
 */
export function createStepDebugger(container, data, options = {}) {
  const scenarios = Array.isArray(data.scenarios) ? data.scenarios : [];
  let scenarioIndex = 0;
  let stepIndex = 0;
  let mode = options.mode === "wire" ? "wire" : "explain";
  const onModeChange = options.onModeChange || (() => {});

  let codeLineEls = [];
  let stepLabelEl = null;
  let phaseEl = null;
  let stepNoEl = null;
  let metricsEl = null;
  let viewEl = null;
  let stackEl = null;
  let consoleEl = null;
  let btnPrev = null;
  let btnNext = null;
  let btnReset = null;
  let btnExplain = null;
  let btnWire = null;
  let tabEls = [];

  const currentScenario = () => scenarios[scenarioIndex] || null;
  const currentStep = () => {
    const scenario = currentScenario();
    if (!scenario || !scenario.steps) return null;
    return scenario.steps[stepIndex] || null;
  };

  /* ---------------- 骨架 ---------------- */

  function buildShell() {
    container.innerHTML = "";
    container.classList.add("dbg");

    const head = h("div", "dbg-head");
    head.append(h("h3", "dbg-title", data.title || ""));
    if (data.subtitle) head.append(h("p", "dbg-sub", data.subtitle));
    container.append(head);

    if (scenarios.length >= 2) {
      const tabs = h("div", "dbg-tabs");
      tabs.setAttribute("role", "tablist");
      tabEls = scenarios.map((scenario, i) => {
        const btn = h("button", "dbg-tab", scenario.label || `情境 ${i + 1}`);
        btn.type = "button";
        btn.setAttribute("role", "tab");
        btn.addEventListener("click", () => {
          scenarioIndex = i;
          stepIndex = 0;
          renderCode();
          renderStep();
        });
        tabs.append(btn);
        return btn;
      });
      container.append(tabs);
    }

    const controls = h("div", "dbg-controls");
    btnPrev = h("button", "dbg-btn", "上一步");
    btnPrev.type = "button";
    btnNext = h("button", "dbg-btn", "下一步");
    btnNext.type = "button";
    btnReset = h("button", "dbg-btn", "重設");
    btnReset.type = "button";
    btnPrev.addEventListener("click", () => goTo(stepIndex - 1));
    btnNext.addEventListener("click", () => goTo(stepIndex + 1));
    btnReset.addEventListener("click", () => goTo(0));

    stepNoEl = h("span", "dbg-stepno", "Step 0 / 0");
    phaseEl = h("span", "dbg-phase", "");

    controls.append(btnPrev, btnNext, btnReset, h("span", "dbg-spacer"), stepNoEl, phaseEl);
    container.append(controls);

    const code = h("div", "dbg-code");
    const codeHead = h("div", "dbg-pane-head");
    codeHead.append(h("span", null, "Python Host 程式碼"));
    code.append(codeHead);
    code.append(h("ol", "code-list"));
    container.append(code);

    const live = h("div", "dbg-live");
    live.append(h("div", "dbg-pane-head dbg-pane-head--live", "即時狀態與 I/O"));

    metricsEl = h("div", "dbg-metrics");
    live.append(metricsEl);

    const views = h("div", "dbg-views");
    const toggle = h("div", "dbg-toggle");
    toggle.setAttribute("role", "tablist");
    btnExplain = h("button", "dbg-toggle-btn", "重點解讀");
    btnExplain.type = "button";
    btnExplain.dataset.mode = "explain";
    btnWire = h("button", "dbg-toggle-btn", "原始 OpenAI JSON");
    btnWire.type = "button";
    btnWire.dataset.mode = "wire";
    btnExplain.addEventListener("click", () => setMode("explain"));
    btnWire.addEventListener("click", () => setMode("wire"));
    toggle.append(btnExplain, btnWire);
    views.append(toggle);
    viewEl = h("div", "dbg-view");
    views.append(viewEl);
    live.append(views);

    stackEl = h("div", "dbg-stack");
    live.append(stackEl);

    consoleEl = h("div", "dbg-console");
    live.append(consoleEl);

    container.append(live);
  }

  /* ---------------- 程式碼面板 ---------------- */

  function renderCode() {
    const scenario = currentScenario();
    const list = container.querySelector(".code-list");
    list.innerHTML = "";
    codeLineEls = [];

    const lines = (scenario && scenario.code_lines) || [];
    lines.forEach((source, i) => {
      const li = h("li", "code-line");
      li.append(h("span", "code-no", String(i + 1)));
      const code = h("code", "code-text");
      code.append(highlightCode(source, "python"));
      li.append(code);
      list.append(li);
      codeLineEls.push(li);
    });
  }

  function paintActiveLines(activeLines) {
    const set = new Set(activeLines || []);
    codeLineEls.forEach((li, i) => {
      li.classList.toggle("is-active", set.has(i + 1));
    });

    const first = codeLineEls.find((li) => li.classList.contains("is-active"));
    if (first) {
      const pane = container.querySelector(".dbg-code");
      const top = first.offsetTop - pane.offsetTop;
      const bottom = top + first.offsetHeight;
      if (top < pane.scrollTop) pane.scrollTop = top - 8;
      else if (bottom > pane.scrollTop + pane.clientHeight) {
        pane.scrollTop = bottom - pane.clientHeight + 8;
      }
    }
  }

  /* ---------------- 狀態面板 ---------------- */

  function renderMetrics(step) {
    const m = (step && step.metrics) || {};
    metricsEl.innerHTML = "";

    const rows = [
      { k: "本次 Prompt", v: m.prompt_tokens === undefined ? "-" : m.prompt_tokens },
      { k: "本次 Output", v: m.completion_tokens === undefined ? "-" : m.completion_tokens },
      { k: "累積計費 Tokens", v: m.cumulative_tokens === undefined ? "-" : m.cumulative_tokens, accent: true },
      { k: "finish_reason", v: m.finish_reason === null || m.finish_reason === undefined ? "—" : m.finish_reason, mono: true },
    ];

    rows.forEach((row) => {
      const cell = h("div", `metric${row.accent ? " metric--accent" : ""}`);
      cell.append(h("span", "metric-k", row.k));
      const v = h("span", `metric-v${row.mono ? " metric-v--mono" : ""}`, row.v);
      cell.append(v);
      metricsEl.append(cell);
    });
  }

  function renderStack(step) {
    stackEl.innerHTML = "";
    const items = (step && step.stack_items) || [];
    if (!items.length) {
      stackEl.hidden = true;
      return;
    }
    stackEl.hidden = false;

    stackEl.append(h("h5", null, `Host 端記憶體 · messages[]（${items.length} 則）`));

    const list = h("ul", "stack-list");
    items.forEach((item) => {
      const meta = STATUS_META[item.status] || STATUS_META.normal;
      const li = h("li", `stack-item ${meta.cls}`);
      li.append(h("span", "stack-role", item.role || ""));
      li.append(h("span", "stack-preview", item.preview || ""));
      if (meta.tag) li.append(h("span", "stack-tag", `[${meta.tag}]`));
      list.append(li);
    });
    stackEl.append(list);
  }

  function renderConsole(step) {
    consoleEl.innerHTML = "";
    const output = step && step.console_output;
    if (!output) {
      consoleEl.hidden = true;
      return;
    }
    consoleEl.hidden = false;
    consoleEl.append(h("h5", null, "本機輸出"));
    const pre = h("pre", "console-out");
    pre.textContent = output;
    consoleEl.append(pre);
  }

  function renderView(step) {
    viewEl.innerHTML = "";
    viewEl.classList.toggle("is-wire", mode === "wire");

    if (btnExplain) btnExplain.setAttribute("aria-pressed", String(mode === "explain"));
    if (btnWire) btnWire.setAttribute("aria-pressed", String(mode === "wire"));

    if (mode === "wire") {
      renderWireView(viewEl, (step && step.wire_view) || {});
      return;
    }

    const explain = h("div", "explain-box");
    explain.append(h("h5", null, step && step.step_label ? step.step_label : "重點解讀"));
    const p = h("p", "explain-text");
    renderInline(p, (step && step.explanation) || "");
    explain.append(p);
    viewEl.append(explain);
  }

  /* ---------------- 步驟渲染 ---------------- */

  function renderStep() {
    const scenario = currentScenario();
    const step = currentStep();
    const total = scenario && scenario.steps ? scenario.steps.length : 0;

    tabEls.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === scenarioIndex));
    });

    stepNoEl.textContent = `Step ${total ? stepIndex + 1 : 0} / ${total}`;

    const phase = PHASES[(step && step.phase) || "host"] || PHASES.host;
    phaseEl.textContent = phase.label;
    phaseEl.className = `dbg-phase dbg-phase--${phase.tone}`;

    btnPrev.disabled = stepIndex <= 0;
    btnNext.disabled = stepIndex >= total - 1;

    paintActiveLines(step ? step.active_lines : []);
    renderMetrics(step);
    renderStack(step);
    renderConsole(step);
    renderView(step);
  }

  function goTo(index) {
    const scenario = currentScenario();
    const total = scenario && scenario.steps ? scenario.steps.length : 0;
    if (!total) return;
    stepIndex = Math.min(Math.max(index, 0), total - 1);
    renderStep();
  }

  function setMode(next) {
    const value = next === "wire" ? "wire" : "explain";
    if (value === mode) return;
    mode = value;
    onModeChange(mode);
    renderView(currentStep());
  }

  buildShell();
  renderCode();
  renderStep();

  return {
    setMode,
    getMode: () => mode,
    goTo,
    reset: () => goTo(0),
    destroy() {
      container.innerHTML = "";
      container.classList.remove("dbg");
    },
  };
}

export default createStepDebugger;
