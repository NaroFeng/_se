/**
 * data/book_index.js — 全書目錄與章節狀態
 *
 * 每章的內容存放在 data/chapters/ch*.js（獨立 ES module），
 * 本檔只負責「目錄、標題、狀態、路由」等中繼資料。
 *
 * status:
 *   "ready"   — 內容已完成，可直接閱讀
 *   "planned" — 尚未撰寫，於目錄中顯示為停用的 roadmap 條目
 *
 * 新增一章的流程：
 *   1. 在 data/chapters/ 建立 chN.js（export { meta, blocks, debuggers }）
 *   2. 在本檔的 CHAPTERS 陣列加一筆，module 指向該檔案、status 設為 "ready"
 * 引擎（js/book.js）不需任何修改。
 */

export const BOOK = {
  title: "從 LLM API 到 Agent",
  subtitle: "系統介面與迴圈設計",
  description:
    "以一個極簡 Python 專案為共同場景，逐章拆解 LLM 應用程式真正的系統邊界：無狀態協定、Token 計費、結構化輸出、Function Calling、Agent 迴圈與上下文治理。",
  author: "現代軟體工程 · 課程教材",
  edition: "v2 重構版",
};

export const CHAPTERS = [
  {
    id: "ch1",
    number: 1,
    title: "API 的物理本質",
    subtitle: "無狀態協定與 Token 計費",
    status: "ready",
    module: "../data/chapters/ch1.js",
    summary: "模型沒有記憶；記憶是你寫的 messages 陣列。理解重傳機制，才能算清楚成本。",
  },
  {
    id: "ch2",
    number: 2,
    title: "讓文字變成介面",
    subtitle: "參數控制與結構化輸出",
    status: "ready",
    module: "../data/chapters/ch2.js",
    summary: "自由文字是給人看的，schema 是給程式讀的。從 JSON Mode 到 Structured Outputs 的保證邊界。",
  },
  {
    id: "ch3",
    number: 3,
    title: "讓模型動手",
    subtitle: "Function Calling 與控制權邊界",
    status: "planned",
    roadmap: "模型如何以結構化 JSON「請示」工具，以及 Host 端如何安全地執行它。",
  },
  {
    id: "ch4",
    number: 4,
    title: "從單次呼叫到迴圈",
    subtitle: "Agent Loop、工具執行與終止條件",
    status: "planned",
    roadmap: "把單次請求擴充成可觀測、可中止、可回復原狀的迴圈系統。",
  },
  {
    id: "ch5",
    number: 5,
    title: "上下文爆炸",
    subtitle: "Context Window、摘要與檢索",
    status: "planned",
    roadmap: "當歷史塞不進視窗：截斷、摘要、RAG 三種治理策略的取捨。",
  },
  {
    id: "ch6",
    number: 6,
    title: "生產環境的真相",
    subtitle: "延遲、成本、失敗模式與守衛機制",
    status: "planned",
    roadmap: "重試、退避、逾時、熔斷、權限與稽核：把不確定性關進籠子。",
  },
  {
    id: "ch7",
    number: 7,
    title: "設計你的介面",
    subtitle: "把 LLM 當成不可靠的子系統",
    status: "planned",
    roadmap: "以介面設計的視角回頭看：模型輸出該被當成什麼型別來消費。",
  },
  {
    id: "appendix",
    number: 0,
    title: "附錄",
    subtitle: "速查表、術語表與重現環境",
    status: "planned",
    roadmap: "API 欄位速查、術語對照、本書程式碼的完整重現步驟。",
  },
];

/** 依 id 取得章節中繼資料。 */
export function getChapter(id) {
  return CHAPTERS.find((chapter) => chapter.id === id) || null;
}

/** 依 id 取得章節在書中的順序索引。 */
export function chapterOrder(id) {
  return CHAPTERS.findIndex((chapter) => chapter.id === id);
}

/** 取得相鄰章節（用於底部上一章／下一章卡片）。 */
export function neighbors(id) {
  const index = chapterOrder(id);
  if (index === -1) return { prev: null, next: null };
  return {
    prev: index > 0 ? CHAPTERS[index - 1] : null,
    next: index < CHAPTERS.length - 1 ? CHAPTERS[index + 1] : null,
  };
}

export default CHAPTERS;
