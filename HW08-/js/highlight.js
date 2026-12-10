/**
 * js/highlight.js — 輕量語法高亮（引擎層，不含任何章節內容）
 *
 * 支援語言：python、json、http、text。
 * 全部以 DOM 節點建構，不使用 innerHTML，避免任何注入風險。
 */

const PY_KEYWORDS = new Set([
  "and", "as", "assert", "async", "await", "break", "class", "continue", "def",
  "del", "elif", "else", "except", "False", "finally", "for", "from", "global",
  "if", "import", "in", "is", "lambda", "None", "nonlocal", "not", "or", "pass",
  "raise", "return", "True", "try", "while", "with", "yield", "print",
]);

const PY_BUILTINS = new Set([
  "abs", "all", "any", "dict", "enumerate", "float", "int", "isinstance", "len",
  "list", "max", "min", "open", "range", "requests", "set", "sorted", "str",
  "sum", "tuple", "zip", "json",
]);

function span(className, text) {
  const el = document.createElement("span");
  el.className = `tok-${className}`;
  el.textContent = text;
  return el;
}

function text(value) {
  return document.createTextNode(value);
}

function highlightPython(code) {
  const frag = document.createDocumentFragment();
  const re =
    /(#.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/gm;
  let last = 0;
  let m;
  while ((m = re.exec(code)) !== null) {
    if (m.index > last) frag.append(text(code.slice(last, m.index)));
    if (m[1] !== undefined) {
      frag.append(span("comment", m[1]));
    } else if (m[2] !== undefined) {
      frag.append(span("string", m[2]));
    } else if (m[3] !== undefined) {
      frag.append(span("number", m[3]));
    } else {
      const word = m[4];
      const after = code.slice(re.lastIndex).match(/^\s*\(/);
      if (PY_KEYWORDS.has(word)) frag.append(span("keyword", word));
      else if (after) frag.append(span("func", word));
      else if (PY_BUILTINS.has(word)) frag.append(span("builtin", word));
      else frag.append(text(word));
    }
    last = re.lastIndex;
  }
  if (last < code.length) frag.append(text(code.slice(last)));
  return frag;
}

function highlightJson(code) {
  const frag = document.createDocumentFragment();
  const re =
    /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;
  let last = 0;
  let m;
  while ((m = re.exec(code)) !== null) {
    if (m.index > last) frag.append(text(code.slice(last, m.index)));
    if (m[1] !== undefined) {
      if (m[2] !== undefined) {
        frag.append(span("key", m[1]));
        frag.append(text(m[2]));
      } else {
        frag.append(span("string", m[1]));
      }
    } else if (m[3] !== undefined) {
      frag.append(span("literal", m[3]));
    } else if (m[4] !== undefined) {
      frag.append(span("number", m[4]));
    }
    last = re.lastIndex;
  }
  if (last < code.length) frag.append(text(code.slice(last)));
  return frag;
}

function highlightHttp(code) {
  const frag = document.createDocumentFragment();
  const lines = code.split("\n");
  let inBody = false;
  lines.forEach((line, i) => {
    if (i > 0) frag.append(text("\n"));
    if (inBody) {
      frag.append(highlightJson(line));
      return;
    }
    if (line.trim() === "") {
      inBody = true;
      frag.append(text(line));
      return;
    }
    const req = line.match(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(\S+)(\s+HTTP\/\d(?:\.\d)?)?$/);
    if (req) {
      frag.append(span("keyword", req[1]));
      frag.append(text(" "));
      frag.append(span("path", req[2]));
      if (req[3]) frag.append(text(req[3]));
      return;
    }
    const header = line.match(/^([A-Za-z][A-Za-z0-9-]*):(\s*)(.*)$/);
    if (header) {
      frag.append(span("attr", header[1]));
      frag.append(text(":"));
      frag.append(text(header[2]));
      frag.append(span("string", header[3]));
      return;
    }
    frag.append(text(line));
  });
  return frag;
}

/**
 * @param {string} code 原始碼
 * @param {string} lang python | json | http | text
 * @returns {DocumentFragment}
 */
export function highlightCode(code, lang) {
  const src = String(code == null ? "" : code);
  switch ((lang || "").toLowerCase()) {
    case "python":
    case "py":
      return highlightPython(src);
    case "json":
      return highlightJson(src);
    case "http":
    case "bash":
    case "sh":
      return highlightHttp(src);
    default: {
      const frag = document.createDocumentFragment();
      frag.append(text(src));
      return frag;
    }
  }
}

export default highlightCode;
