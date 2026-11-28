/**
 * data/chapters/ch5.js — 第五章：記憶的極限——Context Window 與檢索本質
 *
 * 結構：{ meta, blocks, debuggers }
 */

export const meta = {
  id: "ch5",
  title: "記憶的極限——Context Window 與檢索本質",
  tags: ["#上下文視窗", "#資訊稀釋", "#按需檢索", "#Token預算"],
  summary:
    "上下文視窗不是硬碟，而是一份容量有限的登記簿；把整包日誌塞進去，不會爆炸得太有尊嚴，而是先炸掉成本與正確率。",
};

export const blocks = [
  { type: "h2", text: "5.1 當專案從 3 個檔案變成 500 個檔案" },

  {
    type: "p",
    text: "前面四章的案例都很小：`app.py` 兩行、`test_app.py` 三行、`error.log` 一行。把它放進真實的專案裡，規模會瞬間改變——`error.log` 兩萬行、原始碼檔幾十個、CI 產出的測試報告還有幾十份。於是第一個撞上來的問題是：**這些東西要怎麼送給模型？**",
  },
  {
    type: "p",
    text: "答案是有一個硬性上限。Chat Completions 的 `context_limit` 定義了單次請求能容納的總量：`input_tokens + output_tokens <= context_limit`。超過的部分不會被「省略」，而是直接被拒絕。這個數字常被當成可以隨便花的記憶體，但它其實是一份**登記簿（Working Register）**：每一次呼叫都要從頭寫一遍，寫滿了就是拒絕服務。",
  },
  {
    type: "p",
    text: "更麻煩的是，多塞一個詞元不只是多花一點錢。輸入長度會直接推高延遲（注意力計算量隨序列長度平方成長），也會讓模型在滿版雜訊裡找重點的能力下降。#上下文視窗 限制的從來不只是容量，還包括「你在這一次呼叫裡到底能表達多少東西」。",
  },
  {
    type: "callout",
    variant: "rule",
    title: "先估再送",
    text: "在送出任何大型 payload 前，先用本地 tokenizer 估算 `input_tokens`，並保留至少 10% 的餘裕給輸出。**把上限當成會被撞到的牆，而不是可以慢慢填滿的抽屜。**",
  },

  { type: "h2", text: "5.2 裝不下之外的隱形殺手：資訊稀釋（Context Rot / Lost in the Middle）" },

  {
    type: "p",
    text: "假設你的模型有 128k 甚至 1M 的上下文視窗，把整個 repo 塞進去就不會爆表了——但**這不代表它會讀得準**。近年的研究把這個現象叫做 Context Rot：輸入越長、雜訊比例越高，模型在關鍵資訊附近的注意力就被稀釋掉，推理準確率反而下降。Lost in the Middle 則是更精準的描述：位於上下文開頭與結尾的資訊被引用得最多，中段幾乎被忽略。",
  },
  {
    type: "p",
    text: "所以真正的問題不是「塞不塞得下」，而是「**塞進去的東西有沒有被讀到**」。一萬行日誌裡真正有用的往往只有五行，把它們埋在中間，等於把答案藏在模型最容易忽略的位置。這就是 #資訊稀釋 的實務後果：花更多錢、慢更多秒，卻得到更差的答案。",
  },
  {
    type: "p",
    text: "最直覺的兩種應對都有副作用。**丟掉最舊的訊息**（滑動視窗）會讓模型忘記最初的任務目標——它可能一直修 bug，卻忘了使用者其實要的是「解釋原因」。**把歷史摘要成一段話**則會破壞對話結構：`assistant` 訊息裡的 `tool_calls` 與其對應的 `role: \"tool\"` 訊息是一組配對，摘要一旦把它們拆散，下一次請求就會直接吃 HTTP 400。",
  },

  { type: "h2", text: "5.3 拆解 RAG 與 Agent 檢索的共同底層邏輯" },

  {
    type: "p",
    text: "RAG（Retrieval-Augmented Generation）常被神秘化成「向量資料庫 + 數學」。但拆到工程 I/O 的層次，它其實只有一句話：**先在外部找出少數真正相關的片段，再把它們當成純文字注入下一次 `messages[]`**。你可以用 embedding 做向量檢索，也可以只是寫一支 `search_code`／`grep` 工具，甚至直接用檔名與行號。",
  },
  {
    type: "p",
    text: "兩者的差別在「誰決定要檢索什麼」。靜態 RAG 管線在送出請求**之前**就先撈好固定片段；Agentic Search 則是模型在迴圈裡自己呼叫檢索工具，根據目前看到的情況決定下一個關鍵字。兩者的 payload 長得一模一樣，差別只是那五行是誰挑的。",
  },
  {
    type: "table",
    caption: "三種把「大量資訊」餵給模型的方式",
    headers: ["策略", "誰決定要送什麼", "成本特性", "主要風險"],
    rows: [
      [
        "**整包塞入（Full Dump）**",
        "工程師事先決定（通常就是全部）",
        "成本隨檔案規模線性暴增，常直接撞上限",
        "HTTP 400、延遲失控、#資訊稀釋",
      ],
      [
        "**靜態 RAG 管線**",
        "工程師寫死的檢索查詢",
        "成本可控，但查詢寫死就無法跟隨現場調整",
        "召回錯了就是錯了，模型不會自己換關鍵字",
      ],
      [
        "**主動檢索（Agentic Search）**",
        "模型在迴圈中依觀察結果決定",
        "多幾輪往返，但每次往返都很小",
        "需要工具與迴圈，複雜度與失控風險上升",
      ],
    ],
  },
  {
    type: "p",
    text: "換句話說，檢索的價值不在「把整包變小」這種結果，而在於**把選擇權交給了唯一能判斷哪裡相關的角色：模型自己**。這是 #按需檢索 的真正意義——每一次呼叫都只帶當下真正需要的幾行。",
  },

  { type: "h2", text: "5.4 步進除錯：硬塞萬行日誌爆表 vs. 透過 search_code 精準檢索" },

  {
    type: "p",
    text: "下面的除錯器有兩個情境，可以直接對照。情境 A 是最直覺的寫法：把整份 `error.log` 讀進來、拼進 `messages`、送出。情境 B 則只送一句目標與一支 `search_log` 工具，讓模型自己去撈。請特別留意兩者的 token 差，以及情境 A 是怎麼在**送出之前就被拒絕**的。",
  },
  {
    type: "debugger",
    id: "ch5_context_retrieval",
  },
  {
    type: "p",
    text: "同一個問題，情境 A 送出 9,620 個詞元換來 HTTP 400，情境 B 送出 557 個詞元換來正確答案——省下超過 94%，而且送進去的每一行都是相關的。這個差距不是模型變聰明了，而是**你終於學會只給它需要的東西**。",
  },

  { type: "h2", text: "5.5 記憶管理的工程清單" },

  {
    type: "p",
    text: "把本章的東西收斂成可執行的三層記憶架構：第一層是**工作上下文（Working Context）**，也就是當前這次呼叫的 `messages[]`，裡面只放真正需要的內容；第二層是**外部工具檢索（External Tool Retrieval）**，把「想不起來就去查」變成工具呼叫而不是硬塞；第三層是**持久摘要（Persistent Summary）**，把跨越多次呼叫的長期狀態壓成一小段文字帶著走。",
  },
  {
    type: "callout",
    variant: "pitfall",
    title: "裁剪歷史紀錄時，絕對不可拆散 tool 配對",
    text: "要縮短 `messages[]` 時，**絕對不可把帶著 `tool_calls` 的 `assistant` 訊息與其對應的 `role: \"tool\"` 訊息拆開**。API 會檢查這組配對，一旦對不上就直接以 HTTP 400 拒絕整個請求。安全做法是以「配對為單位」整組保留或整組丟棄。",
  },
  {
    type: "callout",
    variant: "rule",
    title: "Token 預算要像工程預算一樣管理",
    text: "不要等 HTTP 400 才發現超載。在 Host 端就為每輪呼叫設定 **Token 預算（Token Budgeting）**：送出前估算、預留輸出餘裕、超過門檻就改用摘要或檢索。預算上限要明確寫進設定檔，而不是留給「感覺」。",
  },

  {
    type: "terms",
    title: "本章專有名詞與延伸搜尋地圖",
    items: [
      {
        term_zh: "上下文視窗與資訊稀釋",
        term_en: "Context Window & Context Rot",
        summary:
          "單次請求能容納的詞元上限；當輸入長到一定程度，模型對關鍵資訊的注意力會被稀釋，推理準確率反而下降。",
        angle:
          "往上看：為什麼視窗擴大到 1M 之後，「塞進去」反而變成壞策略；往旁看：Lost in the Middle 對提示結構設計的啟示——重要資訊要放頭尾。",
        search_query: "context window context rot lost in the middle attention dilution",
      },
      {
        term_zh: "靜態檢索與代理主動檢索",
        term_en: "RAG vs. Agentic Search",
        summary:
          "兩者都只把少數相關片段當純文字注入下一次請求；差別是挑選片段的是工程師寫死的管線，還是模型在迴圈裡自己決定。",
        angle:
          "往上看：何時靜態管線就夠了、何時值得多花幾輪往返；往旁看：混合式設計——先靜態召回，再讓模型用工具補齊。",
        search_query: "rag vs agentic search retrieval tool loop static pipeline",
      },
      {
        term_zh: "上下文壓縮與滑動視窗",
        term_en: "Context Compaction / Sliding Window",
        summary:
          "把舊歷史丟掉或壓縮成摘要以維持視窗容量；兩者都可能犧牲原始任務目標，或破壞 tool_calls 與 tool 訊息的配對關係。",
        angle:
          "往上看：摘要策略何時會讓模型忘記目標；往旁看：以「配對為單位」的裁剪演算法，以及保留任務目標的固定槽位設計。",
        search_query: "context compaction sliding window summarization tool pair pruning",
      },
      {
        term_zh: "Token 預算控管",
        term_en: "Token Budgeting",
        summary:
          "在送出前估算並限制每次呼叫的詞元用量，為輸出保留餘裕；預算超標時改走摘要或檢索，而不是等 API 拒絕。",
        angle:
          "往上看：預算應該算在 Host 端還是模型端；往旁看：把預算與成本上限、退避策略綁在一起的完整治理方案。",
        search_query: "token budgeting context cost control reserve output limit",
      },
    ],
  },

  { type: "h2", text: "5.6 本章小結與下一章銜接" },

  {
    type: "p",
    text: "本章把「記憶」從一個浪漫的比喻拉回工程事實：上下文視窗是一份容量有限的登記簿，超限直接被拒絕；就算塞得下，資訊稀釋也會讓推理變差；而檢索的真正價值，是把「挑哪幾行」的決定權交給模型自己——每次只帶當下需要的內容，並用 Token 預算守住上限。",
  },
  {
    type: "p",
    text: "但這套設計還假設工具都會乖乖成功。真實世界裡，檢索工具會找不到檔案、會回傳格式壞掉的內容、會遇到路徑不存在的情況；更糟的是，被檢索回來的檔案裡可能藏著別人寫的惡意文字。",
  },
  {
    type: "p",
    text: "下一章我們處理這些失控：工具報錯時該怎麼回饋讓模型自我修正、什麼情況會讓 Agent 陷入死迴圈，以及當 Agent 讀到惡意內容時，安全邊界應該由誰來守。",
  },
];

export const debuggers = {
  ch5_context_retrieval: {
    title: "除錯器：硬塞全文爆表 vs. 按需檢索",
    subtitle:
      "同一個兩萬行日誌的問題，一種寫法直接被 API 拒絕，另一種只送 557 個詞元就拿到答案。",
    scenarios: [
      {
        id: "full_dump",
        label: "A｜硬塞全文 → Context 超限失敗",
        code_lines: [
          "import requests",
          'API, MODEL = "https://api.openai.com/v1/chat/completions", "gpt-4o-mini"',
          "LIMIT = 8192",
          "",
          'with open("error.log", encoding="utf-8") as f:',
          '    log_text = f.read()                       # 12,000 行',
          "",
          "messages = [",
          '    {"role": "user", "content": "以下是 error.log，幫我找出根因：\\n" + log_text},',
          "]",
          'r = requests.post(API, json={"model": MODEL, "messages": messages}, timeout=60)',
          'print(r.json()["choices"][0]["message"]["content"])',
        ],
        steps: [
          {
            step_label: "第 1 步：讀完整份日誌，直接拼進 user 訊息",
            phase: "host",
            active_lines: [5, 6, 8, 9, 10],
            metrics: {
              prompt_tokens: 0,
              completion_tokens: 0,
              cumulative_tokens: 0,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview: "以下是 error.log，幫我找出根因：\n（12,000 行全文）",
                status: "new",
              },
            ],
            console_output:
              "[Host] read error.log -> 12,000 lines\n[Host] estimated input_tokens = 9620 (limit 8192)",
            explanation:
              "最直覺的寫法：讀檔、拼字串、送出。注意第 9 行——整份日誌變成單一則 user 訊息。本機估算已經顯示 9,620 個詞元、超過 8,192 的上限，這就是 #Token預算 該在送出前攔下的情況。",
            wire_view: {
              direction: "Host 本機組裝（尚未送出 HTTP）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content:
                      "以下是 error.log，幫我找出根因：\nTraceback (most recent call last):\n  File \"test_app.py\", line 3, in <module>\n    assert get_avg([]) == 0\nZeroDivisionError: division by zero at app.py line 2\n... (12,000 lines total)",
                  },
                ],
              },
              annotations: {
                messages: "只有一則訊息，但內容是整份日誌——問題不在數量，在重量。",
                "messages[0].content":
                  "12,000 行全文。真正有用的只有 3 行，中間 11,997 行是稀釋用的雜訊。",
              },
            },
          },
          {
            step_label: "第 2 步：送出 POST —— payload 已經超過視窗上限",
            phase: "request",
            active_lines: [11],
            metrics: {
              prompt_tokens: 9620,
              completion_tokens: 0,
              cumulative_tokens: 9620,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview: "以下是 error.log，幫我找出根因：\n（12,000 行全文）",
                status: "normal",
              },
            ],
            console_output:
              "[Host] POST /v1/chat/completions  input_tokens = 9620 > limit 8192",
            explanation:
              "request 還是照送了。Host 端沒有做預算檢查，於是 9,620 個詞元的 body 飛向 API。注意成本已經發生了：這次呼叫即使被拒，也算在流量與錯誤率裡。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content:
                      "以下是 error.log，幫我找出根因：\nTraceback (most recent call last):\n  File \"test_app.py\", line 3, in <module>\n    assert get_avg([]) == 0\nZeroDivisionError: division by zero at app.py line 2\n... (12,000 lines total)",
                  },
                ],
              },
              annotations: {
                messages: "9,620 個詞元。上下文視窗的硬性上限是 8,192，這個請求註定失敗。",
                "messages[0].content": "全文塞入：沒有任何篩選，所以也沒有任何重點。",
              },
            },
          },
          {
            step_label: "第 3 步：HTTP 400 —— 請求被當場拒絕，模型根本沒看到",
            phase: "error",
            active_lines: [11],
            metrics: {
              prompt_tokens: 9620,
              completion_tokens: 0,
              cumulative_tokens: 9620,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview: "以下是 error.log，幫我找出根因：\n（12,000 行全文）",
                status: "normal",
              },
            ],
            console_output:
              "HTTPError 400: maximum context length is 8192 tokens, however you requested 9620 tokens",
            explanation:
              "回應不是回應，是錯誤。`code` 是 `context_length_exceeded`：API 在**開始生成之前**就拒絕了整個請求，模型一次 token 都沒產生。這是一種很划算的失敗——它至少是明確的，而不是讓你拿到一段胡說八道。",
            wire_view: {
              direction: "Server Event / HTTP 400 Bad Request",
              payload: {
                error: {
                  message:
                    "maximum context length is 8192 tokens, however you requested 9620 tokens",
                  type: "invalid_request_error",
                  param: "messages",
                  code: "context_length_exceeded",
                },
              },
              annotations: {
                error: "OpenAI 的錯誤物件外層格式：真正的資訊都在 error 裡。",
                "error.message": "兩端數字都寫在訊息裡：上限 8192、實際請求 9620。",
                "error.type": "invalid_request_error：請求本身不合法，不是暫時性錯誤。",
                "error.param": "指出是哪個欄位出問題：messages。",
                "error.code":
                  "context_length_exceeded：程式端應該針對這個 code 觸發截斷或檢索策略，而不是重試。",
              },
            },
          },
          {
            step_label: "第 4 步：常見的土砲救援——切掉歷史，結果切壞了關鍵資訊",
            phase: "host",
            active_lines: [10],
            metrics: {
              prompt_tokens: 9620,
              completion_tokens: 0,
              cumulative_tokens: 9620,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview: "以下是 error.log，幫我找出根因：\n（12,000 行全文）",
                status: "normal",
              },
            ],
            console_output:
              "[Host] naive fix: messages = messages[-2:]\n[Host] log head truncated -> 真正的 stack trace 被切掉\n[Host] 若存在 tool_calls/tool 配對，切割會直接造成 HTTP 400",
            explanation:
              "最常見的急救是 `messages = messages[-2:]` 或把日誌頭部切掉。但這會做兩件壞事：真正的那行 `ZeroDivisionError at app.py line 2` 正好在日誌深處，一刀切下去就沒了；而一旦 messages 裡有 `tool_calls`，切割還會拆散 `assistant` 與 `role: \"tool\"` 的配對，下一次請求必定 HTTP 400。",
            wire_view: {
              direction: "Host 本機組裝（錯誤的急救手段）",
              payload: {
                strategy: "messages = messages[-2:]  # 只保留最近兩則",
                kept_messages: 1,
                dropped_content_lines: 11997,
                risk_1: "關鍵 stack trace 行位於日誌深處，被整段丟棄",
                risk_2: "若 messages 含 tool_calls，切割會拆散 assistant/tool 配對 → HTTP 400",
              },
              annotations: {
                strategy: "看似省事的寫法，代價是資訊與結構同時受損。",
                kept_messages: "只剩 1 則訊息。",
                dropped_content_lines: "被丟棄的 11,997 行裡包含真正的錯誤行。",
                risk_1: "第一個後果：把答案一起刪掉了。",
                risk_2: "第二個後果：破壞因果鏈配對，API 會直接拒絕。",
              },
            },
          },
          {
            step_label: "第 5 步：結論——上下文是登記簿，不是硬碟",
            phase: "done",
            active_lines: [11],
            metrics: {
              prompt_tokens: 9620,
              completion_tokens: 0,
              cumulative_tokens: 9620,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview: "以下是 error.log，幫我找出根因：\n（12,000 行全文）",
                status: "normal",
              },
            ],
            console_output:
              "[Host] 結論：上下文視窗是容量有限的登記簿，不是可以放滿的硬碟\n[Host] 正確做法：只送目標 + 檢索工具，讓模型自己撈需要的行",
            explanation:
              "整包塞入的結局是：花了 9,620 個詞元的流量、換來一個 HTTP 400、而且沒有得到任何答案。真正的解法不是「塞更聰明的摘要」，而是**不要塞**——只送目標與工具，讓模型自己去取。下一個情境就是那樣做的。",
            wire_view: {
              direction: "Host 本機結算（失敗帳單）",
              payload: {
                attempted_input_tokens: 9620,
                context_limit: 8192,
                over_by: 1428,
                http_status: 400,
                error_code: "context_length_exceeded",
                tokens_billed_on_failure: 0,
                lesson: "上下文視窗是登記簿，不是硬碟；送出前先做 Token 預算",
              },
              annotations: {
                attempted_input_tokens: "實際送出的詞元數。",
                context_limit: "模型視窗上限。",
                over_by: "超出 1,428 個詞元，這就是 HTTP 400 的原因。",
                tokens_billed_on_failure:
                  "被拒的請求不會產生輸出 token，但流量與錯誤率照樣累積。",
                lesson: "本章的結論：送出前先估，估不過就先檢索。",
              },
            },
          },
        ],
      },
      {
        id: "agentic_search",
        label: "B｜按需檢索 → 精準注入關鍵行",
        code_lines: [
          "import json, requests",
          'API, MODEL = "https://api.openai.com/v1/chat/completions", "gpt-4o-mini"',
          'TOOLS = [{"type": "function", "function": {"name": "search_log",',
          '    "description": "在 error.log 中搜尋關鍵字，回傳符合的行號與內容。",',
          '    "parameters": {"type": "object", "properties": {',
          '        "keyword": {"type": "string"}}, "required": ["keyword"]}}}]',
          "",
          "def search_log(keyword):",
          '    with open("error.log", encoding="utf-8") as f:',
          '        return [f"{i}: {ln}" for i, ln in enumerate(f, 1) if keyword in ln][:3]',
          "",
          'messages = [{"role": "user", "content": "error.log 裡的 ZeroDivisionError 是哪個檔案第幾行？"}]',
          'r = requests.post(API, json={"model": MODEL, "messages": messages, "tools": TOOLS}, timeout=30)',
          'msg = r.json()["choices"][0]',
          'messages.append(msg["message"])',
          'call = msg["message"]["tool_calls"][0]',
          'args = json.loads(call["function"]["arguments"])',
          'hits = search_log(args["keyword"])',
          'messages.append({"role": "tool", "tool_call_id": call["id"], "content": "\\n".join(hits)})',
          'r2 = requests.post(API, json={"model": MODEL, "messages": messages, "tools": TOOLS}, timeout=30)',
          'print(r2.json()["choices"][0]["message"]["content"])',
        ],
        steps: [
          {
            step_label: "第 1 步：只送目標與工具，日誌一個字都還沒送",
            phase: "host",
            active_lines: [3, 4, 5, 6, 12],
            metrics: {
              prompt_tokens: 0,
              completion_tokens: 0,
              cumulative_tokens: 0,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview: "error.log 裡的 ZeroDivisionError 是哪個檔案第幾行？",
                status: "new",
              },
            ],
            console_output: null,
            explanation:
              "這是整個差異的起點：`messages` 裡只有一句目標，沒有日誌。第 3～6 行註冊的 `search_log` 只描述「能不能用」與「怎麼用」，日誌本身還躺在磁碟上。Host 端此刻完全不知道答案在哪——這正是模型擅長、我們不擅長的部分。",
            wire_view: {
              direction: "Host 本機組裝（尚未送出 HTTP）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content: "error.log 裡的 ZeroDivisionError 是哪個檔案第幾行？",
                  },
                ],
                tools: [
                  {
                    type: "function",
                    function: {
                      name: "search_log",
                      description: "在 error.log 中搜尋關鍵字，回傳符合的行號與內容。",
                      parameters: {
                        type: "object",
                        properties: { keyword: { type: "string" } },
                        required: ["keyword"],
                      },
                    },
                  },
                ],
              },
              annotations: {
                messages: "整份 payload 只有一句目標。190 個詞元 vs. 9,620。",
                "messages[0].content": "問題寫得很具體：哪個檔案、哪一行。這讓模型能給出精準的檢索關鍵字。",
                tools: "只註冊一支真正需要的工具。工具越少，選錯的機率越低。",
                "tools[0].function.description":
                  "description 決定模型何時呼叫它；寫清楚「搜尋什麼、回傳什麼」。",
                "tools[0].function.parameters.required": "keyword 必填。",
              },
            },
          },
          {
            step_label: "第 2 步：模型要求檢索 —— tool_calls: search_log(\"ZeroDivisionError\")",
            phase: "request",
            active_lines: [13],
            metrics: {
              prompt_tokens: 190,
              completion_tokens: 24,
              cumulative_tokens: 214,
              finish_reason: "tool_calls",
            },
            stack_items: [
              {
                role: "user",
                preview: "error.log 裡的 ZeroDivisionError 是哪個檔案第幾行？",
                status: "normal",
              },
            ],
            console_output: null,
            explanation:
              "模型自己決定要用什麼工具、給什麼關鍵字——這就是 #按需檢索 與靜態 RAG 最大的差別：關鍵字不是工程師寫死的，是模型根據當下的問題挑的。輸出只有 24 個詞元，成本極低。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content: "error.log 裡的 ZeroDivisionError 是哪個檔案第幾行？",
                  },
                ],
                tools: [
                  {
                    type: "function",
                    function: {
                      name: "search_log",
                      description: "在 error.log 中搜尋關鍵字，回傳符合的行號與內容。",
                      parameters: {
                        type: "object",
                        properties: { keyword: { type: "string" } },
                        required: ["keyword"],
                      },
                    },
                  },
                ],
              },
              annotations: {
                messages: "第一次請求只有 190 個詞元，非常輕。",
                tools: "工具清單隨每次請求重送，成本很低——因為工具描述很短。",
              },
            },
          },
          {
            step_label: "第 3 步：Host 在本機掃描日誌，只回傳 3 行符合結果",
            phase: "host",
            active_lines: [16, 17, 18],
            metrics: {
              prompt_tokens: 190,
              completion_tokens: 24,
              cumulative_tokens: 214,
              finish_reason: "tool_calls",
            },
            stack_items: [
              {
                role: "user",
                preview: "error.log 裡的 ZeroDivisionError 是哪個檔案第幾行？",
                status: "normal",
              },
              {
                role: "assistant",
                preview: "tool_calls → search_log(keyword='ZeroDivisionError')",
                status: "new",
              },
              {
                role: "tool",
                preview: "11842: ZeroDivisionError: division by zero at app.py line 2",
                status: "new",
              },
            ],
            console_output:
              "Found 1 match at line 11842: ZeroDivisionError at app.py line 2\n[Host] injected 3 lines (約 60 tokens) 而非 12,000 行",
            explanation:
              "掃描 12,000 行是**本機成本，零 token**。真正被送進 `messages[]` 的只有 3 行。請注意第 18 行的 `[:3]`：連工具回傳的內容都要設上限，否則檢索工具自己也會變成新的爆表來源。",
            wire_view: {
              direction: "Host 本機執行（無 HTTP 請求，零 token 成本）",
              payload: {
                tool: "search_log",
                arguments: { keyword: "ZeroDivisionError" },
                scanned_lines: 12000,
                matched_lines: 1,
                injected_lines: 3,
                injected_content:
                  "11842: ZeroDivisionError: division by zero at app.py line 2\n11840:   File \"test_app.py\", line 3, in <module>\n11841:     assert get_avg([]) == 0",
                tokens_injected: 60,
              },
              annotations: {
                tool: "檢索工具。掃描全部檔案，但只回傳相關片段。",
                arguments: "關鍵字由模型挑選，這正是主動檢索與靜態管線的差別。",
                scanned_lines: "掃描 12,000 行完全不花 token——這是本機運算。",
                injected_lines: "真正進入上下文的行數。",
                tokens_injected: "60 個詞元，對比整包塞入的 9,620。",
              },
            },
          },
          {
            step_label: "第 4 步：第二次 POST —— 帶著精簡軌跡，而不是整包日誌",
            phase: "request",
            active_lines: [19],
            metrics: {
              prompt_tokens: 275,
              completion_tokens: 0,
              cumulative_tokens: 489,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview: "error.log 裡的 ZeroDivisionError 是哪個檔案第幾行？",
                status: "resent",
              },
              {
                role: "assistant",
                preview: "tool_calls → search_log(keyword='ZeroDivisionError')",
                status: "resent",
              },
              {
                role: "tool",
                preview: "11842: ZeroDivisionError: division by zero at app.py line 2",
                status: "new",
              },
            ],
            console_output: "[Host] POST /v1/chat/completions  input_tokens = 275",
            explanation:
              "第二次請求帶著四則訊息：目標、模型的請示單、檢索結果。275 個詞元，全部都是相關內容——沒有 11,997 行的雜訊稀釋掉那 3 行的重點。注意 `tool` 訊息是「新增」的，而前兩則是「重傳」的。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content: "error.log 裡的 ZeroDivisionError 是哪個檔案第幾行？",
                  },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_search_01",
                        type: "function",
                        function: {
                          name: "search_log",
                          arguments: "{\"keyword\": \"ZeroDivisionError\"}",
                        },
                      },
                    ],
                  },
                  {
                    role: "tool",
                    tool_call_id: "call_search_01",
                    content:
                      "11842: ZeroDivisionError: division by zero at app.py line 2\n11840:   File \"test_app.py\", line 3, in <module>\n11841:     assert get_avg([]) == 0",
                  },
                ],
                tools: [
                  {
                    type: "function",
                    function: {
                      name: "search_log",
                      description: "在 error.log 中搜尋關鍵字，回傳符合的行號與內容。",
                      parameters: {
                        type: "object",
                        properties: { keyword: { type: "string" } },
                        required: ["keyword"],
                      },
                    },
                  },
                ],
              },
              annotations: {
                messages: "三則訊息、275 個詞元。對比情境 A 的 9,620。",
                "messages[1]": "assistant 的請示單原封不動帶回來，保持因果鏈。",
                "messages[2].tool_call_id": "與 tool_calls[0].id 配對。",
                "messages[2].content": "只有 3 行，但每一行都是答案。",
              },
            },
          },
          {
            step_label: "第 5 步：模型精準指出檔案與行號，finish_reason 回到 stop",
            phase: "response",
            active_lines: [20],
            metrics: {
              prompt_tokens: 275,
              completion_tokens: 68,
              cumulative_tokens: 557,
              finish_reason: "stop",
            },
            stack_items: [
              {
                role: "user",
                preview: "error.log 裡的 ZeroDivisionError 是哪個檔案第幾行？",
                status: "normal",
              },
              {
                role: "assistant",
                preview: "tool_calls → search_log(keyword='ZeroDivisionError')",
                status: "normal",
              },
              {
                role: "tool",
                preview: "11842: ZeroDivisionError: division by zero at app.py line 2",
                status: "normal",
              },
              {
                role: "assistant",
                preview: "app.py 第 2 行：nums 為空清單時 len(nums) 為 0",
                status: "new",
              },
            ],
            console_output: null,
            explanation:
              "答案精準命中：檔案 app.py、行號 2。整場只花了 557 個詞元，而且送進去的每一行都是相關的——這正是 #資訊稀釋 的反面：少即是多。",
            wire_view: {
              direction: "Server Event / HTTP 200 OK",
              payload: {
                id: "chatcmpl-Ch5-c3D7fH2jK9mP4vW6q",
                object: "chat.completion",
                created: 1767227400,
                model: "gpt-4o-mini",
                choices: [
                  {
                    index: 0,
                    message: {
                      role: "assistant",
                      content:
                        "是 `app.py` 第 2 行：`ZeroDivisionError: division by zero at app.py line 2`。錯誤來自 `test_app.py` 第 3 行的 `assert get_avg([]) == 0`，當 `nums` 為空清單時 `len(nums)` 為 0。",
                    },
                    finish_reason: "stop",
                  },
                ],
                usage: { prompt_tokens: 275, completion_tokens: 68, total_tokens: 343 },
              },
              annotations: {
                content: "答案直接命中檔名與行號——因為上下文裡只有那 3 行。",
                finish_reason: "stop：正常結束。",
                usage: "本輪 275 + 68 = 343，累計 557。",
              },
            },
          },
          {
            step_label: "第 6 步：對照結論 —— 557 vs. 9,620，省下 94%",
            phase: "done",
            active_lines: [19, 20],
            metrics: {
              prompt_tokens: 275,
              completion_tokens: 68,
              cumulative_tokens: 557,
              finish_reason: "stop",
            },
            stack_items: [
              {
                role: "user",
                preview: "error.log 裡的 ZeroDivisionError 是哪個檔案第幾行？",
                status: "normal",
              },
              {
                role: "assistant",
                preview: "tool_calls → search_log(keyword='ZeroDivisionError')",
                status: "normal",
              },
              {
                role: "tool",
                preview: "11842: ZeroDivisionError: division by zero at app.py line 2",
                status: "normal",
              },
              {
                role: "assistant",
                preview: "app.py 第 2 行：nums 為空清單時 len(nums) 為 0",
                status: "normal",
              },
            ],
            console_output:
              "[Host] 情境 A：input_tokens = 9620 -> HTTP 400，無任何輸出\n[Host] 情境 B：input_tokens = 275  -> 557 tokens 得到正確答案\n[Host] token 降幅 94%，而且送進去的每一行都是相關的",
            explanation:
              "同一個問題、同一個模型，兩種策略的結局天差地別。關鍵不是模型變強了，而是**你不再把所有東西都寄給它**。這也說明為什麼「上下文視窗很大」從來不是解藥：視窗是登記簿，不是倉庫。",
            wire_view: {
              direction: "Host 本機結算（兩種策略對照）",
              payload: {
                strategy_a: {
                  name: "整包塞入",
                  input_tokens: 9620,
                  http_status: 400,
                  error_code: "context_length_exceeded",
                  useful_lines_in_context: 3,
                  answer: null,
                },
                strategy_b: {
                  name: "按需檢索",
                  input_tokens: 275,
                  http_status: 200,
                  error_code: null,
                  useful_lines_in_context: 3,
                  answer: "app.py line 2",
                },
                token_reduction: "94%",
              },
              annotations: {
                strategy_a: "情境 A 的完整帳單。",
                "strategy_a.http_status": "400：整包塞入連模型都沒進到。",
                "strategy_b": "情境 B 的完整帳單。",
                "strategy_b.answer": "同樣的答案，只花了 1/17 的詞元。",
                token_reduction: "94% 的降幅，而且信噪比更高。",
              },
            },
          },
        ],
      },
    ],
  },
};

export default { meta, blocks, debuggers };
