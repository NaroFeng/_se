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
    title: "Function Calling",
    subtitle: "決策權與執行權分離",
    status: "ready",
    module: "../data/chapters/ch3.js",
    summary: "模型從來沒有碰過你的檔案。它只交出一張結構化的請示單，真正動手的是你的 Host 程式。",
  },
  {
    id: "ch4",
    number: 4,
    title: "Agent 誕生",
    subtitle: "20 行程式碼的 while 迴圈",
    status: "ready",
    module: "../data/chapters/ch4.js",
    summary: "把寫死的兩次呼叫包進 for 迴圈，Agent 就誕生了——代價是每一輪迭代都要重送整段軌跡。",
  },
  {
    id: "ch5",
    number: 5,
    title: "記憶的極限",
    subtitle: "Context Window 與檢索本質",
    status: "ready",
    module: "../data/chapters/ch5.js",
    summary: "上下文視窗不是硬碟，而是一份容量有限的登記簿；把整包日誌塞進去，先炸掉的是成本與正確率。",
  },
  {
    id: "ch6",
    number: 6,
    title: "真實世界的失控",
    subtitle: "錯誤恢復與安全邊界",
    status: "ready",
    module: "../data/chapters/ch6.js",
    summary: "工具報錯是資訊，不是災難；而安全邊界必須寫在 Host 程式裡，不能寄望模型記得規矩。",
  },
  {
    id: "ch7",
    number: 7,
    title: "架構選型",
    subtitle: "Prompt、Workflow 還是 Agent？",
    status: "ready",
    module: "../data/chapters/ch7.js",
    summary: "能用確定性程式碼解決的，不要交給 LLM；能用固定 Workflow 解決的，不要交給自主 Agent。",
  },
  {
    id: "appendix",
    number: 0,
    title: "附錄",
    subtitle: "從零手寫：最小可執行 Agent",
    status: "ready",
    module: "../data/chapters/appendix.js",
    summary: "55 行純 requests、零框架依賴的最小 Agent；把 Ch 1 到 Ch 7 的每個設計都落成一行行程式碼。",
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
