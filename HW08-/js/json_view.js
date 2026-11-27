/**
 * js/json_view.js — OpenAI Wire JSON 檢視器（引擎層，100% 資料驅動）
 *
 * 呈現兩件事：
 *   1. HTTP 方向徽章（POST / HTTP 200 / 本機行為）
 *   2. 逐行 wire dump：縮排、逗號、括號、引號、語法高亮，
 *      具備註解的欄位可點擊就地展開中文說明。
 *
 * 註解的查找順序：完整欄位路徑（如 messages[2]、tool_calls[0].id）→ 單純欄位名（如 content）。
 */

function h(tag, className, textContent) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (textContent !== undefined && textContent !== null) el.textContent = String(textContent);
  return el;
}

function scalarClass(value) {
  if (value === null) return "jnull";
  if (typeof value === "string") return "jstr";
  if (typeof value === "number") return "jnum";
  if (typeof value === "boolean") return "jbool";
  return "jstr";
}

function formatScalar(value) {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  return String(value);
}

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

/** 依 direction 判斷徽章樣式：送出請求 / 收到回應 / 本機行為。 */
function badgeTone(direction) {
  const text = String(direction || "");
  if (text.indexOf("POST") !== -1) return "is-post";
  if (text.indexOf("HTTP 200") !== -1) return "is-200";
  return "is-local";
}

/**
 * 逐行渲染 wire dump。
 * @param {*} value
 * @param {string} basePath
 * @param {object} annotations
 * @param {HTMLElement} container
 */
function renderDump(value, basePath, annotations, container) {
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
    box.style.marginLeft = `${(depth + 1) * 13}px`;
    box.append(h("span", "jann-tag", "欄位說明"), h("p", "jann-text", note));

    const toggle = () => {
      const open = box.hidden;
      box.hidden = !open;
      keyEl.classList.toggle("is-open", open);
      keyEl.setAttribute("aria-expanded", String(open));
    };

    keyEl.addEventListener("click", toggle);
    keyEl.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggle();
      }
    });

    pending.push({ keyEl, box });
    return keyEl;
  };

  const emit = (val, currentPath, depth, indexText, keyName, note, isLast) => {
    const isObject = val !== null && typeof val === "object";

    const line = h("div", "jline");
    line.style.paddingLeft = `${depth * 13}px`;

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
    close.style.paddingLeft = `${depth * 13}px`;
    close.append(h("span", "jpunct", isArray ? "]" : "}"));
    if (!isLast) close.append(h("span", "jpunct", ","));
    container.append(close);
  };

  emit(value, basePath, 0, null, null, null, true);

  // 說明框插到所屬欄位那一行的正下方
  pending.forEach(({ keyEl, box }) => {
    const line = keyEl.closest(".jline");
    if (line && line.parentNode) line.parentNode.insertBefore(box, line.nextSibling);
  });
}

/**
 * 渲染完整 wire 檢視（徽章 + dump）。
 * @param {HTMLElement} container
 * @param {{direction?:string, payload?:*, annotations?:object}} wire
 */
export function renderWireView(container, wire) {
  container.innerHTML = "";
  const data = wire || {};
  const direction = data.direction || "";

  const badge = h("div", `wire-badge ${badgeTone(direction)}`);
  badge.append(h("span", "wire-dot"), h("span", null, direction));
  container.append(badge);

  const dump = h("div", "json-dump");
  renderDump(
    data.payload !== undefined && data.payload !== null ? data.payload : {},
    "",
    data.annotations || {},
    dump
  );
  container.append(dump);

  const hint = h("p", "wire-hint");
  hint.append(h("b", null, "提示："));
  hint.append(
    document.createTextNode("黃色底線的欄位可以點擊，會就地展開這個欄位的說明。")
  );
  container.append(hint);
}

export default renderWireView;
