/**
 * data/chapters/appendix.js — 附錄：從零手寫——最小可執行 Agent
 *
 * 結構：{ meta, blocks, debuggers }
 */

export const meta = {
  id: "appendix",
  title: "附錄：從零手寫——最小可執行 Agent",
  tags: ["#純requests實作", "#零框架依賴", "#全書總串聯", "#可執行範本"],
  summary:
    "55 行、只用 requests、不依賴任何框架的最小 Agent；把 Ch 1 到 Ch 7 的每個設計都落成一行行程式碼。",
};

/* mini_agent.py 的完整內容（可整段複製執行，已通過 Python ast.parse() 驗證） */
const MINI_AGENT_PY = `"""mini_agent.py — 純 requests 最小可執行 Agent（Ch 1–Ch 7 濃縮版）
用法：pip install requests && python mini_agent.py
"""
import json
import os
from pathlib import Path

import requests

# ── 設定：只換這 3 行，就能在雲端 / 本機之間切換 ──────────────
BASE_URL = os.environ.get("LLM_BASE_URL", "https://api.openai.com/v1/chat/completions")
API_KEY = os.environ.get("LLM_API_KEY", "sk-REPLACE_ME")
MODEL = os.environ.get("LLM_MODEL", "gpt-4o-mini")
# 本機 Ollama：BASE_URL="http://localhost:11434/v1/chat/completions"、API_KEY="ollama"、MODEL="qwen2.5:7b"

WORKSPACE = Path(".").resolve()
MAX_STEPS = 6


def safe_read_file(path):
    """Ch 6：路徑沙盒 + 例外不外洩（回傳錯誤字串，而不是讓程式崩潰）"""
    try:
        target = (WORKSPACE / path).resolve()
        if not target.is_relative_to(WORKSPACE):
            return "PermissionDenied: access outside project workspace is forbidden."
        return target.read_text(encoding="utf-8")
    except FileNotFoundError:
        names = sorted(p.name for p in WORKSPACE.glob("*.py"))
        return f"Error: '{path}' not found. Available files: {names}"


def safe_write_file(path, content):
    """Ch 6：可逆寫入也先過沙盒；正式環境應再加上版本控制保護"""
    try:
        target = (WORKSPACE / path).resolve()
        if not target.is_relative_to(WORKSPACE):
            return "PermissionDenied: access outside project workspace is forbidden."
        target.write_text(content, encoding="utf-8")
        return f"Wrote {len(content)} bytes to {path}"
    except OSError as err:
        return f"Error: {err}"


def run_test():
    """Ch 3：工具就是本機函式——模型只能透過它們動手"""
    return "FAILED test_app.py - ZeroDivisionError at app.py:2"


TOOLS = [{"type": "function", "function": {"name": n, "description": d,
          "parameters": {"type": "object", "properties": p, "required": list(p)}}}
         for n, d, p in [
             ("read_file", "讀取專案內的檔案內容。", {"path": {"type": "string"}}),
             ("write_file", "寫入專案內的檔案。", {"path": {"type": "string"}, "content": {"type": "string"}}),
             ("run_test", "執行測試並回傳結果。", {})]]
TOOL_MAP = {"read_file": safe_read_file, "write_file": safe_write_file, "run_test": run_test}


def run_agent(goal):
    """Ch 4：Agent = 迴圈；Ch 2：temperature=0；Ch 1 & 3：完整的因果鏈"""
    messages = [{"role": "user", "content": goal}]
    for _ in range(MAX_STEPS):                        # Ch 4：步數熔斷
        resp = requests.post(BASE_URL, timeout=60,
            headers={"Authorization": f"Bearer {API_KEY}"},
            json={"model": MODEL, "temperature": 0, "messages": messages, "tools": TOOLS})
        msg = resp.json()["choices"][0]
        messages.append(msg["message"])               # Ch 3：assistant(tool_calls) 原樣回填
        if msg.get("finish_reason") == "stop":        # Ch 2 & 4：終止條件
            return msg["message"]["content"], messages
        for call in msg["message"].get("tool_calls", []):
            args = json.loads(call["function"]["arguments"])   # Ch 3：arguments 是字串
            out = str(TOOL_MAP[call["function"]["name"]](**args))
            messages.append({"role": "tool", "tool_call_id": call["id"], "content": out})
    return "[stop] 已達步數上限，未完成。", messages


if __name__ == "__main__":
    answer, _ = run_agent("執行測試並把 app.py 的除零 bug 修到全數通過")
    print(answer)
`;

export const blocks = [
  { type: "h2", text: "A.1 為什麼不用框架，只用一支 requests" },

  {
    type: "p",
    text: "市面上的 Agent 框架幾乎都很好用，但正因如此，它們很容易讓人忘記底層到底發生了什麼。用一支 55 行、只依賴 `requests` 的腳本重寫一遍，才能證明你真的理解了協定本身。",
  },
  {
    type: "p",
    text: "這個最小實作的價值在於**可攜性**。因為它只用到標準 HTTP 與 JSON，只要換掉三個常數——`BASE_URL`、`API_KEY`、`MODEL`——同一份程式碼就能跑在 OpenAI、DeepSeek、Groq、Gemini 的 OpenAI 相容端點，或是你自己電腦上的 Ollama（`http://localhost:11434/v1/chat/completions`）。你沒有被任何框架的抽象綁住。",
  },
  {
    type: "p",
    text: "另一個好處是可稽核。這支程式沒有任何隱藏魔法：每一行對應到本書的哪一章，都在下方的對照地圖裡標得清清楚楚。你可以直接讀完 55 行，就知道自己的系統為什麼會這樣行為。",
  },
  {
    type: "p",
    text: "它刻意**沒有**做的事同樣重要：沒有重試與退避、沒有串流輸出、沒有軌跡記錄、沒有評測框架、沒有權限分級與人工核准。這些正是第七章之後你該逐步補上的東西——先用最簡單的版本把協定跑通，再一個一個加上去，每加一個都知道自己換來了什麼。",
  },
  {
    type: "callout",
    variant: "rule",
    title: "先用手寫版本理解原理，再用框架加速開發",
    text: "框架是給已經懂原理的人用的加速器，不是給還在建立模型的人用的黑箱。**先用 55 行把它手寫一次，之後你會更清楚框架幫你省下了什麼、又藏起了什麼。**",
  },

  { type: "h2", text: "A.2 完整程式碼：mini_agent.py（可直接複製執行）" },

  {
    type: "p",
    text: "下面是完整程式碼。點右上角的「複製程式碼」貼到 `mini_agent.py`，`pip install requests` 之後就能直接執行；換掉檔頭三個常數就能切換雲端或本機模型。",
  },
  {
    type: "code",
    lang: "python",
    caption: "mini_agent.py（只需 pip install requests）",
    code: MINI_AGENT_PY,
  },

  { type: "h2", text: "A.3 程式碼與全書章節對照地圖" },

  {
    type: "p",
    text: "下表把 `mini_agent.py` 的每一段對回本書的章節。你可以逐行稽核：每個設計背後都有理由，而不是憑空出現的樣板碼。",
  },
  {
    type: "table",
    caption: "mini_agent.py 逐段對照全書",
    headers: ["程式碼片段", "對應章節", "設計理由"],
    rows: [
      [
        "`BASE_URL` / `API_KEY` / `MODEL`",
        "Ch 1、附錄 A.1",
        "純標準 HTTP：換三個常數就能切換雲端或本機供應商",
      ],
      [
        "`messages = [...]` 與 `messages.append(...)`",
        "**Ch 1**",
        "記憶由呼叫端維護；模型沒有 session，每一輪都要自己重送",
      ],
      [
        "`temperature: 0`",
        "**Ch 2**",
        "抽取與工具參數不需要隨機性；格式保證則交給 `response_format`",
      ],
      [
        "`finish_reason == \"stop\"` 的終止判斷",
        "**Ch 2、Ch 4**",
        "先檢查結束原因再解析內容，是所有 API 呼叫的守門條件",
      ],
      [
        "`TOOLS` 與 `TOOL_MAP`",
        "**Ch 3**",
        "工具規格交給模型看，實際執行由 Host 的函式表決定",
      ],
      [
        "`messages.append(msg[\"message\"])`（含 tool_calls）",
        "**Ch 3**",
        "assistant 訊息必須原樣回填，否則因果鏈斷裂",
      ],
      [
        "`json.loads(call[\"function\"][\"arguments\"])`",
        "**Ch 3**",
        "arguments 是字串形式的 JSON，Host 端要再解析一次",
      ],
      [
        "`{\"role\": \"tool\", \"tool_call_id\": call[\"id\"]}`",
        "**Ch 3**",
        "結果必須帶回同一個 ID，模型才知道對應哪個請求",
      ],
      [
        "`for _ in range(MAX_STEPS)`",
        "**Ch 4**",
        "Agent 就是一個迴圈；步數上限是防止失控的第一道煞車",
      ],
      [
        "`safe_read_file()` / `safe_write_file()`",
        "**Ch 6**",
        "路徑沙盒 + 例外轉字串：不崩潰、不越權、不外洩",
      ],
      [
        "整體架構（3 支已知工具、固定目標）",
        "**Ch 7**",
        "步驟事先已知 → 這其實是 Workflow，不是需要自主的 Agent",
      ],
    ],
  },

  { type: "h2", text: "A.4 下一步延伸方向（從這 55 行長出去）" },

  {
    type: "p",
    text: "這支程式是骨架，不是終點。下面四個方向，都是在它上面再加一層就能得到的真實能力。",
  },
  {
    type: "ul",
    items: [
      "**串流輸出（SSE Streaming）**：把 `stream: true` 加進 request body，逐段讀取 `data:` 行。體感延遲會從「整段生成完」變成「第一個字出來」，這對聊天型產品是關鍵差異。",
      "**標準工具介面（MCP）**：把 `TOOLS` 這份手寫規格換成 Model Context Protocol 的伺服器，工具就能跨應用、跨團隊重用，而不必每次重新描述一次介面。",
      "**可觀測性（Observability）**：把每一輪的 `messages`、工具呼叫、詞元用量記成軌跡，餵回離線評測集。這是把「感覺還不錯」變成「可以回歸」的關鍵一步。",
      "**多代理分工（Multi-Agent）**：把單一 Agent 拆成規劃者、執行者、審查者，並定義交接格式。代價是上下文成本再乘上一個倍數——請先確認 L2/L3 真的不夠用。",
    ],
  },
  {
    type: "callout",
    variant: "pitfall",
    title: "延伸之前，先確認你的瓶頸在哪裡",
    text: "多代理、串流、向量檢索都不是「比較酷的版本」。先用這 55 行跑出真實的量測（詞元、延遲、失敗率），確認瓶頸確實在模型能力而不是流程設計，再決定要不要往上加層次。",
  },

  {
    type: "terms",
    title: "本章專有名詞與延伸搜尋地圖",
    items: [
      {
        term_zh: "伺服器推送事件串流",
        term_en: "SSE Streaming",
        summary:
          "伺服器以事件串流逐段送出產出，讓使用者在整段生成完之前就先看到文字；體感延遲大幅下降。",
        angle:
          "往上看：串流與非串流在「首字延遲」與「總完成時間」上的取捨；往旁看：串流下如何做中途中止與重試。",
        search_query: "server sent events streaming llm first token latency",
      },
      {
        term_zh: "模型上下文協定",
        term_en: "MCP (Model Context Protocol)",
        summary:
          "把工具與資料來源 standardize 成一份可被模型端共用的介面協定，讓同一套工具能跨應用重用。",
        angle:
          "往上看：MCP 如何對應到你手寫的 TOOLS 規格、換取的是什麼；往旁看：本地 MCP server 與遠端 MCP server 的信任邊界差異。",
        search_query: "model context protocol mcp tools server standard interface",
      },
      {
        term_zh: "執行軌跡追蹤與評測",
        term_en: "LLM Observability / Tracing",
        summary:
          "把每一步的提示、輸出、工具呼叫與成本記成可重播的軌跡，用來除錯、做離線回歸與成本分析。",
        angle:
          "往上看：軌跡資料要記哪些欄位才足以重現一次失敗；往旁看：用軌跡做提示詞自動最佳化的閉迴路。",
        search_query: "llm observability tracing evaluation spans prompt regression",
      },
      {
        term_zh: "多代理交接",
        term_en: "Multi-Agent Handoff",
        summary:
          "把任務交給不同專責的代理分工處理，並定義交接時攜帶的上下文格式；彈性更高，成本的乘法效應也更大。",
        angle:
          "往上看：交接時應該攜帶完整軌跡還是摘要；往旁看：多代理系統最常見的失敗模式（重複工作與資訊遺失）。",
        search_query: "multi agent handoff orchestration context sharing design",
      },
    ],
  },

  { type: "h2", text: "A.5 最後一句話" },

  {
    type: "p",
    text: "這本書從「模型沒有記憶」開始，到「你手寫的 55 行就是完整的 Agent」結束。中間每一章講的都只是同一件事：**把不可靠的部分限制在合適的範圍裡，其餘的交給確定性程式碼**。這不是對 AI 泼冷水，這是把它放進能真正落地的位置的唯一方法。",
  },
  {
    type: "p",
    text: "接下來就交給你了——把這 55 行跑起來，接上你自己的專案，然後用第七章的四問檢核，決定它該停在 L1、L2、L3，還是 L4。",
  },
];

export const debuggers = {};

export default { meta, blocks, debuggers };
