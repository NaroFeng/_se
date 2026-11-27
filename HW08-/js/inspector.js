/**
 * js/inspector.js — 雙視圖 I/O 檢視器（引擎層，100% 資料驅動）
 *
 * 兩種模式：
 *   1. beginner — 科普白話：title / summary / takeaway + messages 累積視覺
 *   2. api      — 真實 API JSON：方向徽章 + OpenAI Chat Completions wire format，
 *                 具備註解的欄位可點擊展開中文說明
 *
 * 引擎本身不知道任何章節文字或 payload 內容，全部來自 trace 資料。
 */

function h(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

/** 把值轉成 JSON 語法高亮用的字面量文字。 */
function formatScalar(value) {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  return String(value);
}

function scalarClass(value) {
  if (value === null) return "jnull";
  if (typeof value === "string") return "jstr";
  if (typeof value === "number") return "jnum";
  if (typeof value === "boolean") return "jbool";
  return "jstr";
}

/**
 * 依據 path 找出對應的註解文字。
 * 支援兩種 key：完整路徑（messages[0].content）與單純欄位名（content）。
 */
function findAnnotation(annotations, path, key) {
  if (!annotations) return null;
  if (path && Object.prototype.hasOwnProperty.call(annotations, path)) {
    return annotations[path];
  }
  if (Object.prototype.hasOwnProperty.call(annotations, key)) {
    return annotations[key];
  }
  return null;
}

/**
 * 建立可點擊展開的 JSON wire dump（逐行呈現，貼近真實 API 回應格式）。
 *
 * @param {*} value
 * @param {string} path 目前欄位路徑（'' 代表根）
 * @param {object} annotations
 * @param {HTMLElement} container
 */
function renderJsonValue(value, path, annotations, container) {
  const pending = [];

  const buildKey = (keyName, note, depth) => {
    const keyEl = document.createElement("button");
    keyEl.type = "button";
    keyEl.className = "jkey";
    keyEl.textContent = `"${keyName}"`;

    if (!note) return keyEl;

    keyEl.classList.add("annotated");
    keyEl.setAttribute("aria-expanded", "false");

    const box = h("div", "jann");
    box.hidden = true;
    box.style.marginLeft = `${(depth + 1) * 14}px`;
    box.append(h("span", "jann-tag", "欄位說明"), h("p", "jann-text", note));

    const toggle = () => {
      const open = box.hidden;
      box.hidden = !open;
      keyEl.classList.toggle("is-open", open);
      keyEl.setAttribute("aria-expanded", String(open));
    };

    keyEl.addEventListener("click", toggle);
    keyEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle();
      }
    });

    pending.push({ keyEl, box });
    return keyEl;
  };

  const emit = (val, currentPath, depth, indexText, keyName, note, isLast) => {
    const isObject = val !== null && typeof val === "object";

    const line = h("div", "jline");
    line.style.paddingLeft = `${depth * 14}px`;
    if (keyName !== null && keyName !== undefined) {
      line.append(buildKey(keyName, note, depth - 1));
      line.append(h("span", "jsep", ": "));
    } else if (indexText) {
      line.append(h("span", "jidx", indexText));
      line.append(document.createTextNode(" "));
    }

    if (!isObject) {
      line.append(h("span", scalarClass(val), formatScalar(val)));
      if (!isLast) line.append(h("span", "jpunct", ","));
      container.append(line);
      return;
    }

    const isArray = Array.isArray(val);
    line.append(h("span", "jpunct", isArray ? "[" : "{"));
    container.append(line);

    if (isArray) {
      val.forEach((item, i) => {
        emit(item, `${currentPath}[${i}]`, depth + 1, `[${i}]`, null, null, i === val.length - 1);
      });
    } else {
      const keys = Object.keys(val);
      keys.forEach((key, i) => {
        const keyPath = currentPath ? `${currentPath}.${key}` : key;
        const childNote = findAnnotation(annotations, keyPath, key);
        emit(val[key], keyPath, depth + 1, null, key, childNote, i === keys.length - 1);
      });
    }

    const close = h("div", "jline");
    close.style.paddingLeft = `${depth * 14}px`;
    close.append(h("span", "jpunct", isArray ? "]" : "}"));
    if (!isLast) close.append(h("span", "jpunct", ","));
    container.append(close);
  };

  emit(value, path, 0, null, null, null, true);

  // 說明框插到所屬欄位那一行的正下方
  pending.forEach(({ keyEl, box }) => {
    const line = keyEl.closest(".jline");
    if (line && line.parentNode) line.parentNode.insertBefore(box, line.nextSibling);
  });
}

/**
 * 建立檢視器。
 * @param {HTMLElement} root
 * @param {{mode?: 'beginner'|'api', onModeChange?: (mode:string)=>void}} options
 */
export function createInspector(root, options = {}) {
  let mode = options.mode === "api" ? "api" : "beginner";
  const onModeChange = options.onModeChange || (() => {});

  function renderBeginner(step) {
    const view = step.beginner_view || {};
    const wrap = h("div", "view-beginner");

    wrap.append(h("h4", "insp-title", view.title || ""));
    wrap.append(h("p", "insp-summary", view.summary || ""));

    const takeaway = h("div", "takeaway");
    takeaway.append(h("b", null, "重點"), h("span", null, view.takeaway || ""));
    wrap.append(takeaway);

    const msgBlock = h("div", "msg-block");
    msgBlock.append(h("h5", null, `Host 端記憶體（messages 陣列）· 共 ${(step.messages_snapshot || []).length} 條`));

    const list = h("ul", "msg-list");
    const snapshot = step.messages_snapshot || [];
    if (!snapshot.length) {
      list.append(h("li", "msg-chip is-empty", "（尚無任何訊息）"));
    } else {
      snapshot.forEach((item, i) => {
        const chip = h("li", "msg-chip", item);
        if (i === snapshot.length - 1) chip.classList.add("is-latest");
        list.append(chip);
      });
    }
    msgBlock.append(list);
    wrap.append(msgBlock);
    return wrap;
  }

  function renderApi(step) {
    const view = step.real_api_view || {};
    const wrap = h("div", "view-api");

    const direction = view.direction || "";
    const badge = h("div", "api-badge");
    if (direction.indexOf("POST") !== -1) badge.classList.add("is-post");
    else if (direction.indexOf("HTTP 200") !== -1) badge.classList.add("is-200");
    else badge.classList.add("is-local");
    badge.append(h("span", "badge-dot"), h("span", null, direction));
    wrap.append(badge);

    const usage = step.token_usage || {};
    const strip = h("div", "token-strip");
    const prompt = h("span", null, "prompt_tokens ");
    prompt.append(h("b", null, String(usage.prompt || 0)));
    const completion = h("span", null, "completion_tokens ");
    completion.append(h("b", null, String(usage.completion || 0)));
    strip.append(prompt, completion);
    wrap.append(strip);

    const jsonWrap = h("div", "json-view");
    renderJsonValue(
      view.payload !== undefined && view.payload !== null ? view.payload : {},
      "",
      view.annotations || {},
      jsonWrap
    );
    wrap.append(jsonWrap);

    const hint = h("p", "api-hint");
    hint.append(h("b", null, "提示："));
    hint.append(
      document.createTextNode(
        "黃色底線的欄位可以點擊，會就地展開這個欄位在做什麼、以及為什麼重要。"
      )
    );
    wrap.append(hint);
    return wrap;
  }

  function render(step) {
    root.innerHTML = "";
    if (!step) return;
    root.append(mode === "api" ? renderApi(step) : renderBeginner(step));
  }

  function setMode(next) {
    mode = next === "api" ? "api" : "beginner";
    onModeChange(mode);
  }

  return {
    render,
    setMode,
    getMode: () => mode,
  };
}

export default createInspector;
