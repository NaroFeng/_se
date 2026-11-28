/**
 * js/qrcode.js — 純離線 QR Code 編碼器（ISO/IEC 18004，Byte Mode）
 *
 * 零外部相依、零網路請求：所有運算都在瀏覽器端完成，輸出純 SVG。
 * 實作內容：
 *   - GF(256) 有限領域與 Reed-Solomon 錯誤更正
 *   - Byte Mode 編碼（模式指示碼 + 字元計數 + 終止碼 + 填充碼）
 *   - 區塊切割與交錯（interleaving）
 *   - 功能圖樣：定位圖樣、分隔線、校正圖樣、計時圖樣、格式資訊、版本資訊
 *   - 資料置放（之字形路徑）與 8 種遮罩的懲罰分數評估
 *
 * API：renderQrSvg(text, { size, margin }) → <svg> 元素
 */

/* ---------- GF(256) 對數／指數表（原始多項式 0x11D） ---------- */

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);

(function initGaloisField() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

/* ---------- Reed-Solomon ---------- */

/** 產生 degree 度的錯誤更正多項式（除數）。 */
function rsDivisor(degree) {
  const result = new Uint8Array(degree);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMul(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = gfMul(root, 0x02);
  }
  return result;
}

/** 計算資料除以除數的餘數（即錯誤更正碼字）。 */
function rsRemainder(data, divisor) {
  const result = new Uint8Array(divisor.length);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ result[0];
    result.copyWithin(0, 1);
    result[result.length - 1] = 0;
    for (let j = 0; j < result.length; j++) result[j] ^= gfMul(divisor[j], factor);
  }
  return result;
}

/* ---------- 版本 / 錯誤更正層級查表 ---------- */

/** 每個區塊的錯誤更正碼字數。索引：ECC = L(0), M(1), Q(2), H(3)。 */
const ECC_CODEWORDS_PER_BLOCK = [
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];

/** 區塊數量。索引同上。 */
const NUM_ERROR_CORRECTION_BLOCKS = [
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

/** 格式資訊用的 ECC 位元：L=1, M=0, Q=3, H=2。 */
const ECC_FORMAT_BITS = [1, 0, 3, 2];
const ECC_NAMES = ["L", "M", "Q", "H"];

/** 取得某版本可用的資料模組數（扣除功能圖樣），即總碼字數 × 8。 */
function rawDataModules(version) {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}

function totalCodewords(version) {
  return Math.floor(rawDataModules(version) / 8);
}

function dataCodewords(version, ecl) {
  const blocks = NUM_ERROR_CORRECTION_BLOCKS[ecl][version];
  const ecc = ECC_CODEWORDS_PER_BLOCK[ecl][version];
  return totalCodewords(version) - blocks * ecc;
}

/** 校正圖樣的中心座標。 */
function alignmentPatternPositions(version) {
  if (version === 1) return [];
  const numAlign = Math.floor(version / 7) + 2;
  const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (numAlign * 2 - 2)) * 2;
  const result = [6];
  for (let pos = version * 4 + 10; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
  return result;
}

/* ---------- 位元編碼 ---------- */

function appendBits(bits, value, length) {
  for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
}

function encodeDataBytes(bytes, version, ecl) {
  const capacityBits = dataCodewords(version, ecl) * 8;
  const bits = [];
  appendBits(bits, 0b0100, 4); // Byte Mode
  appendBits(bits, bytes.length, version <= 9 ? 8 : 16); // 字元計數指示碼
  for (let i = 0; i < bytes.length; i++) appendBits(bits, bytes[i], 8);

  appendBits(bits, 0, Math.min(4, capacityBits - bits.length)); // 終止碼
  appendBits(bits, 0, (8 - (bits.length % 8)) % 8); // 補齊位元組

  let pad = 0xec;
  while (bits.length < capacityBits) {
    appendBits(bits, pad, 8);
    pad ^= 0xec ^ 0x11;
  }
  return bits;
}

/* ---------- 區塊切割與交錯 ---------- */

function addEccAndInterleave(dataBytes, version, ecl) {
  const numBlocks = NUM_ERROR_CORRECTION_BLOCKS[ecl][version];
  const eccLen = ECC_CODEWORDS_PER_BLOCK[ecl][version];
  const total = totalCodewords(version);

  // 區塊長度：短區塊與長區塊的「資料段」差 1 個碼字
  const shortBlockTotal = Math.floor(total / numBlocks);
  const shortDataLen = shortBlockTotal - eccLen;
  const numShort = numBlocks - (total % numBlocks);

  const divisor = rsDivisor(eccLen);
  const blocks = [];
  let k = 0;
  for (let i = 0; i < numBlocks; i++) {
    const dataLen = shortDataLen + (i < numShort ? 0 : 1);
    const dat = dataBytes.slice(k, k + dataLen);
    k += dataLen;
    const ecc = rsRemainder(dat, divisor);
    const block = Array.from(dat).concat(Array.from(ecc));
    // 短區塊補一格佔位，使所有區塊等長；交錯時會略過這個位置
    if (i < numShort) block.splice(shortDataLen, 0, 0);
    blocks.push(block);
  }

  // 交錯：逐欄位取用各區塊的碼字，短區塊多出的佔位格要跳過
  const result = [];
  for (let i = 0; i < blocks[0].length; i++) {
    for (let j = 0; j < blocks.length; j++) {
      if (i === shortDataLen && j < numShort) continue;
      result.push(blocks[j][i]);
    }
  }
  return result;
}

/* ---------- 矩陣繪製 ---------- */

function makeMatrix(size) {
  return {
    modules: Array.from({ length: size }, () => new Array(size).fill(false)),
    reserved: Array.from({ length: size }, () => new Array(size).fill(false)),
  };
}

function setFunctionModule(m, x, y, dark) {
  m.modules[y][x] = dark;
  m.reserved[y][x] = true;
}

function drawFinder(m, cx, cy) {
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || x >= m.modules.length || y < 0 || y >= m.modules.length) continue;
      // dist 0/1/3 為深色，dist 2 為定位圖樣核心白，dist 4 為分隔線（淺色）
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      setFunctionModule(m, x, y, dist !== 2 && dist !== 4);
    }
  }
}

function drawAlignment(m, cx, cy) {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      setFunctionModule(m, cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }
}

function drawFunctionPatterns(m, version) {
  const size = m.modules.length;

  // 計時圖樣
  for (let i = 0; i < size; i++) {
    setFunctionModule(m, 6, i, i % 2 === 0);
    setFunctionModule(m, i, 6, i % 2 === 0);
  }

  // 三個定位圖樣（含分隔線）
  drawFinder(m, 3, 3);
  drawFinder(m, size - 4, 3);
  drawFinder(m, 3, size - 4);

  // 校正圖樣（跳過會與定位圖樣重疊的三個角）
  const positions = alignmentPatternPositions(version);
  for (let i = 0; i < positions.length; i++) {
    for (let j = 0; j < positions.length; j++) {
      const corner = (i === 0 && j === 0) || (i === 0 && j === positions.length - 1) ||
        (i === positions.length - 1 && j === 0);
      if (corner) continue;
      drawAlignment(m, positions[i], positions[j]);
    }
  }

  // 格式資訊預留區（稍後寫入真實值）
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      setFunctionModule(m, i, 8, false);
      setFunctionModule(m, 8, i, false);
    }
  }
  for (let i = 0; i < 8; i++) {
    setFunctionModule(m, size - 1 - i, 8, false);
    setFunctionModule(m, 8, size - 1 - i, false);
  }
  // 固定為深色的模組
  setFunctionModule(m, 8, size - 8, true);

  // 版本資訊（version >= 7）
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunctionModule(m, a, b, dark);
      setFunctionModule(m, b, a, dark);
    }
  }
}

/* ---------- 資料置放 ---------- */

function placeCodewords(m, dataBytes) {
  const size = m.modules.length;
  let bitIndex = 0;
  const totalBits = dataBytes.length * 8;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // 跳過垂直計時圖樣
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!m.reserved[y][x] && bitIndex < totalBits) {
          m.modules[y][x] = ((dataBytes[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) === 1;
          bitIndex++;
        }
      }
    }
  }
}

/* ---------- 遮罩 ---------- */

function maskBit(mask, x, y) {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: return false;
  }
}

function applyMask(m, mask) {
  const size = m.modules.length;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!m.reserved[y][x] && maskBit(mask, x, y)) {
        m.modules[y][x] = !m.modules[y][x];
      }
    }
  }
}

/* ---------- 格式資訊 ---------- */

function formatBits(ecl, mask) {
  const data = (ECC_FORMAT_BITS[ecl] << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

function drawFormatBits(m, ecl, mask) {
  const size = m.modules.length;
  const bits = formatBits(ecl, mask);

  // 左上角
  for (let i = 0; i <= 5; i++) setFunctionModule(m, 8, i, ((bits >>> i) & 1) === 1);
  setFunctionModule(m, 8, 7, ((bits >>> 6) & 1) === 1);
  setFunctionModule(m, 8, 8, ((bits >>> 7) & 1) === 1);
  setFunctionModule(m, 7, 8, ((bits >>> 8) & 1) === 1);
  for (let i = 9; i < 15; i++) setFunctionModule(m, 14 - i, 8, ((bits >>> i) & 1) === 1);

  // 右上 / 左下（重複一份）
  for (let i = 0; i < 8; i++) setFunctionModule(m, size - 1 - i, 8, ((bits >>> i) & 1) === 1);
  for (let i = 8; i < 15; i++) setFunctionModule(m, 8, size - 15 + i, ((bits >>> i) & 1) === 1);
  setFunctionModule(m, 8, size - 8, true);
}

/* ---------- 遮罩懲罰分數 ---------- */

function penalty(m) {
  const size = m.modules.length;
  let score = 0;

  // 規則 1：同色連續 5 個以上
  for (let y = 0; y < size; y++) {
    let run = 1;
    for (let x = 1; x < size; x++) {
      if (m.modules[y][x] === m.modules[y][x - 1]) {
        run++;
      } else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) score += 3 + (run - 5);
  }
  for (let x = 0; x < size; x++) {
    let run = 1;
    for (let y = 1; y < size; y++) {
      if (m.modules[y][x] === m.modules[y - 1][x]) {
        run++;
      } else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) score += 3 + (run - 5);
  }

  // 規則 2：2x2 同色方塊
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const c = m.modules[y][x];
      if (c === m.modules[y][x + 1] && c === m.modules[y + 1][x] && c === m.modules[y + 1][x + 1]) {
        score += 3;
      }
    }
  }

  // 規則 3：1:1:3:1:1 樣式（前後含 4 個淺色）
  const pattern = [true, false, true, true, true, false, true];
  const hasPattern = (get, i) => {
    for (let k = 0; k < 7; k++) if (get(i + k) !== pattern[k]) return false;
    const before = [i - 4, i - 3, i - 2, i - 1].every((j) => j < 0 || get(j) === false);
    const after = [i + 7, i + 8, i + 9, i + 10].every((j) => j >= size || get(j) === false);
    return before || after;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x <= size - 7; x++) {
      if (hasPattern((j) => m.modules[y][j], x)) score += 40;
    }
  }
  for (let x = 0; x < size; x++) {
    for (let y = 0; y <= size - 7; y++) {
      if (hasPattern((j) => m.modules[j][x], y)) score += 40;
    }
  }

  // 規則 4：深色比例偏離 50%
  let dark = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (m.modules[y][x]) dark++;
  const percent = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;

  return score;
}

/* ---------- 主流程 ---------- */

/**
 * 將字串編碼成 QR 模組矩陣。
 * @param {string} text
 * @param {number} ecl 0=L 1=M 2=Q 3=H
 * @returns {{size:number, modules:boolean[][]}}
 */
export function encodeQr(text, ecl = 1) {
  const bytes = new TextEncoder().encode(String(text));

  let version = 0;
  for (let v = 1; v <= 40; v++) {
    const capacity = dataCodewords(v, ecl) * 8;
    const needed = 4 + (v <= 9 ? 8 : 16) + bytes.length * 8;
    if (needed <= capacity) {
      version = v;
      break;
    }
  }
  if (!version) throw new Error("資料過長，超出 QR Code 版本 40 的容量");

  const bits = encodeDataBytes(bytes, version, ecl);
  const dataBytes = new Uint8Array(bits.length / 8);
  for (let i = 0; i < bits.length; i++) {
    if (bits[i]) dataBytes[i >>> 3] |= 1 << (7 - (i & 7));
  }

  const interleaved = addEccAndInterleave(dataBytes, version, ecl);
  const size = version * 4 + 17;

  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const m = makeMatrix(size);
    drawFunctionPatterns(m, version);
    placeCodewords(m, interleaved);
    applyMask(m, mask);
    drawFormatBits(m, ecl, mask);
    const score = penalty(m);
    if (!best || score < best.score) best = { score, m };
  }

  return { size, modules: best.m.modules, version, ecl: ECC_NAMES[ecl] };
}

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * 產生 QR Code 的 SVG 元素（純離線、無外部請求）。
 * @param {string} text 要編碼的文字（通常是網址）
 * @param {{size?:number, margin?:number}} options
 * @returns {SVGSVGElement}
 */
export function renderQrSvg(text, options = {}) {
  const size = options.size || 240;
  const margin = options.margin === undefined ? 4 : options.margin;
  const { size: matrixSize, modules } = encodeQr(text, 1);

  const total = matrixSize + margin * 2;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${total} ${total}`);
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `QR Code：${text}`);
  svg.setAttribute("shape-rendering", "crispEdges");
  svg.classList.add("qr-svg");

  const bg = document.createElementNS(SVG_NS, "rect");
  bg.setAttribute("x", "0");
  bg.setAttribute("y", "0");
  bg.setAttribute("width", String(total));
  bg.setAttribute("height", String(total));
  bg.setAttribute("fill", "#ffffff");
  svg.appendChild(bg);

  let d = "";
  for (let y = 0; y < matrixSize; y++) {
    for (let x = 0; x < matrixSize; x++) {
      if (modules[y][x]) d += `M${x + margin},${y + margin}h1v1h-1z`;
    }
  }
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", d);
  path.setAttribute("fill", "#1c1e21");
  svg.appendChild(path);

  return svg;
}

export default renderQrSvg;
