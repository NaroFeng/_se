/**
 * data/chapters/ch7.js — 第七章：架構選型——Prompt、Workflow 還是 Agent？
 *
 * 結構：{ meta, blocks, debuggers }
 */

export const meta = {
  id: "ch7",
  title: "架構選型——Prompt、Workflow 還是 Agent？",
  tags: ["#架構選型", "#確定性管線", "#成本權衡", "#奧卡姆剃刀"],
  summary:
    "能用確定性程式碼解決的，不要交給 LLM；能用固定管線解決的，不要交給自主 Agent。",
};

export const blocks = [
  { type: "h2", text: "7.1 工程上最大的反模式：什麼問題都丟給 Agent" },

  {
    type: "p",
    text: "走過前面六章，很容易產生一種衝動：既然 Agent 這麼強，那所有跟 AI 有關的需求就都做成 Agent 吧。這是工程上最昂貴的一種反模式，因為**自主性是有溢價的**，而且這筆溢價不只体现在帳單上。",
  },
  {
    type: "p",
    text: "第一筆溢價是**執行路徑不再確定**。固定管線裡每一個步驟、每一次呼叫、每一個錯誤處理位置都是寫死的；Agent 則每次都可能走出不同的路。這意味著你的單元測試突然不知道要斷言什麼，回歸測試會開始偶發失敗，而你很難分辨是模型變了、提示詞過期了，還是資料變了。",
  },
  {
    type: "p",
    text: "第二筆是**延遲與成本的複合成長**。第四章已經算過：Agent 每一輪迭代都要重送整段軌跡，成本是平方級、延遲是累加級。第三筆是**安全面擴大**：Agent 能呼叫的工具越多，Prompt Injection 的入口就越多，需要防護的組合也呈指數成長。",
  },
  {
    type: "callout",
    variant: "rule",
    title: "選型鐵律",
    text: "**能用確定性程式碼解決的，不要交給 LLM；能用固定 Workflow 解決的，不要交給自主 Agent。** 自主性應該留給真正需要探索的問題，而不是當成預設值。",
  },

  { type: "h2", text: "7.2 四層光譜：從單次呼叫到自主迴圈" },

  {
    type: "p",
    text: "架構選型不是二選一，而是沿著一條光譜從簡單走到複雜。判斷的順序應該是：**從最低層開始，只有在明確證明不足時才往上一層升**。每往上一層，你都會換到更強的彈性，同時付出更多不確定性。",
  },
  {
    type: "table",
    caption: "LLM 應用的四層架構光譜",
    headers: ["層級", "誰決定流程", "典型用途", "主要代價"],
    rows: [
      [
        "**L1 單次呼叫**",
        "無流程可言",
        "分類、抽取、摘要、翻譯（搭配 Structured Outputs）",
        "能力最受限，但 1 次呼叫、成本固定、最好測",
      ],
      [
        "**L2 固定管線**（Workflow）",
        "Python 程式碼",
        "步驟已知的多階段流程：先解析 → 再分類 → 最後產出",
        "流程改一次就要改程式碼",
      ],
      [
        "**L3 意圖路由**（Router）",
        "一次便宜的 LLM 判斷",
        "先分類任務型別，再分派給不同的專業管線",
        "多一次呼叫；路由錯了整條路都錯",
      ],
      [
        "**L4 自主代理**（Agent）",
        "模型自己決定",
        "步驟數與順序事先無法確定：陌生堆疊追查、多來源調查",
        "成本平方級、路徑不確定、安全面最大",
      ],
    ],
  },
  {
    type: "p",
    text: "L3 的**意圖路由（Router）**是最容易被忽略、卻最實用的一層：它只花一次很便宜的呼叫把任務分類（`bug_fix`／`explain`／`style_check`），之後就交給三條各自確定性的專用管線。它同時拿到了「模型決定走哪條路」的彈性，以及「每條路徑都可測」的穩定。",
  },
  {
    type: "p",
    text: "實務上的起步原則是**從最低層開始，然後用證據推動升級**。先寫 L1；當你發現同一個請求需要根據輸入分流時，升到 L3；當你發現流程步驟事先無法列出時，才升到 L4。每一次升級都應該有明確的失敗案例當理由——而不是因為「Agent 聽起來比較厲害」。",
  },

  { type: "h2", text: "7.3 步進除錯：同一任務在 Workflow 與 Agent 下的執行成本對決" },

  {
    type: "p",
    text: "下面的除錯器用**完全相同的任務**跑兩種架構：「檢查 `app.py` 的型別與除零風險，產出一份固定格式的程式碼健檢報告」。這個任務的步驟是事先完全知道的——讀檔、檢查、產出報告——所以它先天屬於 L2。請比較兩個情境的 token 與往返次數。",
  },
  {
    type: "debugger",
    id: "ch7_arch_compare",
  },
  {
    type: "p",
    text: "同一個任務、同一個模型、同一份輸出品質：Workflow 用 **255 個詞元、1 次往返**完成，Agent 用 **1,675 個詞元、4 次往返**完成——**6.5 倍的詞元、4 倍的往返**。而且 Agent 那四次往返裡，有兩次（列檔案、跑測試）對這個任務而言根本是必要的：Workflow 裡它們是三行 Python。",
  },
  {
    type: "p",
    text: "這就是 #奧卡姆剃刀 在工程上的樣貌：當流程已知時，最短的程式就是最好的程式。把 `open()` 換成一次模型呼叫，你並沒有換到任何新的能力，只換來了更多的不確定性與成本。",
  },

  { type: "h2", text: "7.4 專案選型決策清單（四問檢核）" },

  {
    type: "p",
    text: "面對一個新需求，依序問四個問題。只要前三題的答案都是「是／很低／不需要」，就停在 L1 或 L2；只有當它們全部指向 Agent 時，才值得往 L4 走。",
  },
  {
    type: "ol",
    items: [
      "**步驟是否事先已知？** 如果你能畫出 `A → B → C` 的流程圖，那就寫成 Workflow，不要交給 Agent。",
      "**失敗代價是否高？** 如果答錯會影響財務、安全或對外溝通，就把關鍵決策留在確定性程式碼與人工核准上。",
      "**是否需要動態探索未知環境？** 這是唯一真正指向 Agent 的訊號：步驟數與順序事先無法預估，而且模型有辦法根據中途的觀察判斷下一步。",
      "**Token 與延遲預算為何？** 把第四章的平方級曲線算出來：預估迭代輪數、每次軌跡大小、總詞元，確認帳單與使用者等待時間都能接受。",
    ],
  },
  {
    type: "callout",
    variant: "concept",
    title: "Agent 真正賺到錢的三種情境",
    text: "**開放式的程式開發與除錯**（要在一堆不熟悉的檔案裡追一個陌生錯誤）、**多來源調查**（要跨文件、跨系統交叉比對）、以及**從未知工具失敗中恢復**（任務連失敗模式都無法事先預測）。除這三種之外，確定性管線幾乎永遠是更好的選擇。",
  },
  {
    type: "callout",
    variant: "pitfall",
    title: "別用「模型很強」當成選型理由",
    text: "能力強不等於需要自主。模型再強，也只是把**你給的上下文**處理得更好；它無法知道你自己程式裡有哪些資料結構、哪個步驟可以快取。把流程交給模型不會讓它變聰明，只會讓你失去對流程的控制。",
  },

  {
    type: "terms",
    title: "本章專有名詞與延伸搜尋地圖",
    items: [
      {
        term_zh: "確定性工作流與代理系統",
        term_en: "Deterministic Workflow vs. Agentic System",
        summary:
          "流程由程式碼決定、每步可預期的管線，對比流程由模型決定、步驟數事先無法預估的代理系統；兩者差在控制權歸屬。",
        angle:
          "往上看：為什麼同一個任務在兩種架構下會差到 6.5 倍詞元；往旁看：把 Agent 降級成 Workflow 的常見手法（先讓模型提出計畫，再交給程式碼執行）。",
        search_query: "deterministic workflow vs agentic system control trade-off cost",
      },
      {
        term_zh: "意圖路由與編排器",
        term_en: "LLM Router / Orchestrator",
        summary:
          "用一次便宜的模型呼叫判斷任務型別，再分派到各自的確定性管線；兼顧模型判斷力與流程可測性。",
        angle:
          "往上看：路由器的分類錯誤如何被下游的確定性管線吸收；往旁看：多管線並行的編排（fan-out/fan-in）與結果合併策略。",
        search_query: "llm router orchestrator intent classification dispatch pipeline",
      },
      {
        term_zh: "離線評測與回歸測試",
        term_en: "Evaluation / Evals",
        summary:
          "用固定的輸入與期望輸出檢驗提示詞與管線行為；Agent 需要的是軌跡層級的評測，而不只是最終答案的對錯。",
        angle:
          "往上看：模型換版後如何確認沒有退化；往旁看：以 LLM-as-judge 評估開放式答案的可靠度與其本身的偏差。",
        search_query: "llm evals regression testing offline evaluation judge",
      },
      {
        term_zh: "延遲與成本權衡",
        term_en: "Latency & Cost Trade-off",
        summary:
          "自主性的價格同時出現在帳單與等待時間上，而且隨迭代輪數呈平方級；選型時必須把它算進來，而不是事後才發現。",
        angle:
          "往上看：串流（SSE）與非串流在體感延遲上的差異；往旁看：用小模型處理分類、大模型處理推理的分層模型策略。",
        search_query: "llm latency cost tradeoff streaming cascade model routing",
      },
    ],
  },

  { type: "h2", text: "7.5 全書總結與附錄導引" },

  {
    type: "p",
    text: "回頭看這七章，其實講的是同一件事的七個面向。**第一章**告訴你模型沒有記憶，記憶是你的程式；**第二章**告訴你文字輸出必須被轉成契約才能被程式消費；**第三章**告訴你決策權與執行權必須分離；**第四章**告訴你 Agent 只是把這些放進迴圈，因此必須裝煞車；**第五章**告訴你上下文是有限的登記簿，不是倉庫；**第六章**告訴你錯誤要回饋成觀察、邊界要寫死在程式碼裡；而**本章**告訴你，前面所有的機制都該用在真正需要自主性的地方。",
  },
  {
    type: "p",
    text: "如果只能記住一句話：**模型輸出永遠是不可靠的**。把它當成不可信任的使用者輸入、不可靠的下游依賴、不可預期的成本來源——你會自然地把邊界畫在正確的位置。",
  },
  {
    type: "p",
    text: "接下來不再講觀念了。**附錄**給出一支 55 行、只用 `requests`、不依賴任何框架的最小可執行 Agent：它把第一到第六章的所有機制（記憶、工具契約、迴圈、上下文、錯誤回饋、沙盒）壓縮成一個可以直接貼上就跑的檔案，並附上逐段對照地圖，讓你能一行一行地稽核每個設計背後的理由。",
  },
];

export const debuggers = {
  ch7_arch_compare: {
    title: "除錯器：Workflow 對決 Agent",
    subtitle: "同一個任務、同一個模型：1 次往返 255 tokens，對上 4 次往返 1,675 tokens。",
    scenarios: [
      {
        id: "workflow",
        label: "A｜固定管線 Workflow → 1 次往返",
        code_lines: [
          "import json, requests",
          'API, MODEL = "https://api.openai.com/v1/chat/completions", "gpt-4o-mini"',
          'SCHEMA = {"name": "code_health", "strict": True, "schema": {',
          '    "type": "object", "properties": {',
          '        "file": {"type": "string"},',
          '        "risks": {"type": "array", "items": {"type": "string"}},',
          '        "severity": {"type": "string", "enum": ["low", "medium", "high"]}}}}',
          "",
          'src = open("app.py", encoding="utf-8").read()',
          "r = requests.post(API, json={",
          '    "model": MODEL, "temperature": 0,',
          '    "messages": [{"role": "user", "content": "檢查以下程式碼的型別與除零風險：\\n" + src}],',
          '    "response_format": {"type": "json_schema", "json_schema": SCHEMA}}, timeout=30)',
          'data = r.json()["choices"][0]["message"]["content"]',
          'print("Report generated | findings:", json.loads(data)["risks"])',
        ],
        steps: [
          {
            step_label: "第 1 步：Host 直接讀檔 —— 這一步不花任何 token",
            phase: "host",
            active_lines: [8],
            metrics: {
              prompt_tokens: 0,
              completion_tokens: 0,
              cumulative_tokens: 0,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview: "檢查以下程式碼的型別與除零風險：\ndef get_avg(nums): ...",
                status: "new",
              },
            ],
            console_output: "[Host] read app.py -> 52 bytes（本地 I/O，0 tokens）",
            explanation:
              "第 8 行是整個場景最關鍵的一行：檔案是用 Python 讀的，**不是用模型讀的**。讀檔這種確定性、零成本、不可能出錯的操作，就不該繞一圈模型。這是 #確定性管線 的基本直覺。",
            wire_view: {
              direction: "Host 本機組裝（尚未送出 HTTP）",
              payload: {
                model: "gpt-4o-mini",
                temperature: 0,
                messages: [
                  {
                    role: "user",
                    content:
                      "檢查以下程式碼的型別與除零風險：\ndef get_avg(nums):\n    return sum(nums) / len(nums)",
                  },
                ],
                response_format: {
                  type: "json_schema",
                  json_schema: {
                    name: "code_health",
                    strict: true,
                    schema: {
                      type: "object",
                      properties: {
                        file: { type: "string" },
                        risks: { type: "array", items: { type: "string" } },
                        severity: { type: "string", enum: ["low", "medium", "high"] },
                      },
                    },
                  },
                },
              },
              annotations: {
                model: "模型只負責「看程式碼並回報風險」這一件事。",
                temperature: "0：抽取型任務不需要隨機性。",
                "messages[0].content": "唯一送進模型的內容：52 個字元的原始碼。",
                response_format: "結構化輸出：保證回應符合 schema，程式端不用解析自由文字。",
                "response_format.json_schema.strict": "true：所有欄位必填、禁止額外欄位。",
              },
            },
          },
          {
            step_label: "第 2 步：唯一一次 API 呼叫",
            phase: "request",
            active_lines: [9, 10, 11, 12],
            metrics: {
              prompt_tokens: 180,
              completion_tokens: 0,
              cumulative_tokens: 180,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview: "檢查以下程式碼的型別與除零風險：\ndef get_avg(nums): ...",
                status: "normal",
              },
            ],
            console_output: "[Host] POST /v1/chat/completions  input_tokens = 180",
            explanation:
              "整個任務只有這一次呼叫。沒有工具清單、沒有迴圈、沒有第二次 POST。固定管線的精髓不是「比較笨」，而是**每一件事的成本與時機都可預測**。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions",
              payload: {
                model: "gpt-4o-mini",
                temperature: 0,
                messages: [
                  {
                    role: "user",
                    content:
                      "檢查以下程式碼的型別與除零風險：\ndef get_avg(nums):\n    return sum(nums) / len(nums)",
                  },
                ],
                response_format: {
                  type: "json_schema",
                  json_schema: {
                    name: "code_health",
                    strict: true,
                    schema: {
                      type: "object",
                      properties: {
                        file: { type: "string" },
                        risks: { type: "array", items: { type: "string" } },
                        severity: { type: "string", enum: ["low", "medium", "high"] },
                      },
                    },
                  },
                },
              },
              annotations: {
                messages: "一則訊息，180 個詞元。",
                response_format: "schema 保證了輸出形狀，程式端可以直接落庫。",
              },
            },
          },
          {
            step_label: "第 3 步：收到嚴格符合 schema 的 JSON",
            phase: "response",
            active_lines: [13],
            metrics: {
              prompt_tokens: 180,
              completion_tokens: 75,
              cumulative_tokens: 255,
              finish_reason: "stop",
            },
            stack_items: [
              {
                role: "user",
                preview: "檢查以下程式碼的型別與除零風險：\ndef get_avg(nums): ...",
                status: "normal",
              },
              {
                role: "assistant",
                preview: '{"file":"app.py","risks":["len(nums) 可能為 0"],"severity":"high"}',
                status: "new",
              },
            ],
            console_output: null,
            explanation:
              "回應是**嚴格型別**的 JSON：欄位齊全、型別正確、enum 值合法。程式端不需要任何容錯程式碼，也不需要 regex 去從自由文字裡撈資料。累計 255 個詞元，流程結束。",
            wire_view: {
              direction: "Server Event / HTTP 200 OK",
              payload: {
                id: "chatcmpl-Ch7-b4M8nQ2rT6vX9yZ3",
                object: "chat.completion",
                created: 1767228600,
                model: "gpt-4o-mini",
                choices: [
                  {
                    index: 0,
                    message: {
                      role: "assistant",
                      content:
                        '{"file":"app.py","risks":["get_avg 未處理空串列，len(nums) 可能為 0"],"severity":"high"}',
                    },
                    finish_reason: "stop",
                  },
                ],
                usage: { prompt_tokens: 180, completion_tokens: 75, total_tokens: 255 },
              },
              annotations: {
                content: "直接就是 JSON 字串，不需要剝 markdown 圍欄。",
                finish_reason: "stop：一次說完，沒有後續輪次。",
                usage: "180 + 75 = 255：整場任務的總詞元。",
              },
            },
          },
          {
            step_label: "第 4 步：Host 用 Python 直接排版報告",
            phase: "host",
            active_lines: [14],
            metrics: {
              prompt_tokens: 180,
              completion_tokens: 75,
              cumulative_tokens: 255,
              finish_reason: "stop",
            },
            stack_items: [
              {
                role: "user",
                preview: "檢查以下程式碼的型別與除零風險：\ndef get_avg(nums): ...",
                status: "normal",
              },
              {
                role: "assistant",
                preview: '{"file":"app.py","risks":["len(nums) 可能為 0"],"severity":"high"}',
                status: "normal",
              },
            ],
            console_output:
              "Report generated | API calls: 1 | Total tokens: 255 | Predictability: HIGH",
            explanation:
              "排版是 Python 的工作，不是模型的工作。第 14 行呼叫 `json.loads` 之後直接 `print`——**格式、版面、措辭全部由程式碼決定**，所以每次輸出都一模一樣。",
            wire_view: {
              direction: "Host 本機輸出（stdout）",
              payload: {
                report: "Report generated | API calls: 1 | Total tokens: 255 | Predictability: HIGH",
                api_calls: 1,
                total_tokens: 255,
                predictability: "HIGH",
                determinism: "同一份 app.py → 永遠同一份報告",
              },
              annotations: {
                report: "最終輸出。由程式碼排版，格式可控、可 diff、可測試。",
                api_calls: "1：往返次數是設計出來的，不是模型決定的。",
                predictability: "HIGH：這是固定管線最重要的性質。",
                determinism: "同樣輸入必然得到同樣輸出，這讓它可以被單元測試斷言。",
              },
            },
          },
          {
            step_label: "第 5 步：架構結論——已知步驟就該用 Workflow",
            phase: "done",
            active_lines: [13, 14],
            metrics: {
              prompt_tokens: 180,
              completion_tokens: 75,
              cumulative_tokens: 255,
              finish_reason: "stop",
            },
            stack_items: [
              {
                role: "user",
                preview: "檢查以下程式碼的型別與除零風險：\ndef get_avg(nums): ...",
                status: "normal",
              },
              {
                role: "assistant",
                preview: '{"file":"app.py","risks":["len(nums) 可能為 0"],"severity":"high"}',
                status: "normal",
              },
            ],
            console_output:
              "[Host] 結論：步驟事先已知（讀檔 → 檢查 → 產報告）→ 應使用固定管線\n[Host] Workflow: 255 tokens / 1 次往返 / 輸出可預測",
            explanation:
              "這個任務的流程是：讀檔、檢查、產出報告。三步，先天已知——所以它是 L2 的典型場景。**把 `open()` 換成一次模型呼叫，並沒有換到任何新能力**，只換來了更多的不確定性與成本。",
            wire_view: {
              direction: "Host 本機結算（Workflow 帳單）",
              payload: {
                architecture: "Deterministic Workflow (L2)",
                api_calls: 1,
                round_trips: 1,
                total_tokens: 255,
                steps_known_in_advance: true,
                tool_calls_used: 0,
                verdict: "步驟事先已知 → 固定管線優於 Agent",
              },
              annotations: {
                architecture: "L2：流程由 Python 決定。",
                api_calls: "1 次 vs. Agent 的 4 次。",
                total_tokens: "255 vs. Agent 的 1,675（6.5 倍差距）。",
                steps_known_in_advance: "true：這是選用 Workflow 的關鍵依據。",
                tool_calls_used: "0 次：模型完全不需要碰工具。",
                verdict: "選型結論。",
              },
            },
          },
        ],
      },
      {
        id: "agentic",
        label: "B｜過度設計 Agent → 4 輪繞路",
        code_lines: [
          "import json, requests",
          'API, MODEL = "https://api.openai.com/v1/chat/completions", "gpt-4o-mini"',
          "MAX_STEPS = 6",
          'TOOLS = [{"type": "function", "function": {"name": n, "description": d,',
          '          "parameters": {"type": "object"}}}',
          '          for n, d in [("list_files", "列出專案檔案"), ("read_file", "讀取檔案"),',
          '                    ("run_test", "執行測試")]]',
          "",
          'def list_files(): return ["app.py", "test_app.py", "error.log"]',
          'def read_file(path): return open(path, encoding="utf-8").read()',
          'def run_test(): return "FAILED test_app.py - ZeroDivisionError at app.py:2"',
          'TOOL_MAP = {"list_files": list_files, "read_file": read_file, "run_test": run_test}',
          "",
          'messages = [{"role": "user", "content": "檢查 app.py 的型別與除零風險，產出健檢報告"}]',
          "for step in range(MAX_STEPS):",
          '    r = requests.post(API, json={"model": MODEL, "messages": messages, "tools": TOOLS}, timeout=30)',
          '    msg = r.json()["choices"][0]',
          '    messages.append(msg["message"])',
          '    if not msg.get("tool_calls"):',
          '        print(msg["message"]["content"]); break',
          '    call = msg["message"]["tool_calls"][0]',
          '    args = json.loads(call["function"]["arguments"])',
          '    messages.append({"role": "tool", "tool_call_id": call["id"], "content": str(TOOL_MAP[call["function"]["name"]](**args))})',
        ],
        steps: [
          {
            step_label: "第 1 步：把目標與 3 支工具一起送出去",
            phase: "request",
            active_lines: [13, 14, 15],
            metrics: {
              prompt_tokens: 260,
              completion_tokens: 0,
              cumulative_tokens: 260,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview: "檢查 app.py 的型別與除零風險，產出健檢報告",
                status: "new",
              },
            ],
            console_output: "[Host] 第 1 輪 → POST /v1/chat/completions  input_tokens = 260",
            explanation:
              "同一個目標，這次塞給模型 3 支工具，input 立刻從 180 跳到 260——**光是工具規格就多吃 80 個詞元，而且每輪都要重付**。這是第一筆看不見的溢價。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions（第 1 輪）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content: "檢查 app.py 的型別與除零風險，產出健檢報告",
                  },
                ],
                tools: [
                  {
                    type: "function",
                    function: {
                      name: "list_files",
                      description: "列出專案檔案",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "read_file",
                      description: "讀取檔案",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "run_test",
                      description: "執行測試",
                      parameters: { type: "object" },
                    },
                  },
                ],
              },
              annotations: {
                messages: "目標與 Workflow 版本幾乎一樣，但多了整個工具清單。",
                tools: "3 支工具 = 每輪多付 80 個詞元。工具越少，選錯的機率也越低。",
                "tools[0].function.name": "list_files：這一輪其實不需要——檔案清單是寫死的。",
              },
            },
          },
          {
            step_label: "第 2 步：模型決定先列出目錄",
            phase: "response",
            active_lines: [16, 17],
            metrics: {
              prompt_tokens: 260,
              completion_tokens: 18,
              cumulative_tokens: 278,
              finish_reason: "tool_calls",
            },
            stack_items: [
              {
                role: "user",
                preview: "檢查 app.py 的型別與除零風險，產出健檢報告",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → list_files()", status: "new" },
            ],
            console_output: "[Host] 模型要求：list_files()",
            explanation:
              "模型的第一個動作是列出目錄——在 Workflow 版本裡，這件事是 `WORKSPACE.glob('*')` 一行就完成、零 token 的。Agent 版本則多花一次往返與 18 個詞元，只為了取得一份它其實不需要的資訊。",
            wire_view: {
              direction: "Server Event / HTTP 200 OK（第 1 輪）",
              payload: {
                id: "chatcmpl-Ch7-c8N2pR5tV9xY3zQ7m",
                object: "chat.completion",
                created: 1767228620,
                model: "gpt-4o-mini",
                choices: [
                  {
                    index: 0,
                    message: {
                      role: "assistant",
                      content: null,
                      tool_calls: [
                        {
                          id: "call_ls_01",
                          type: "function",
                          function: { name: "list_files", arguments: "{}" },
                        },
                      ],
                    },
                    finish_reason: "tool_calls",
                  },
                ],
                usage: { prompt_tokens: 260, completion_tokens: 18, total_tokens: 278 },
              },
              annotations: {
                content: "null：模型只交出意圖。",
                tool_calls: "第一個動作：一個其實不必要的探索步驟。",
                "tool_calls[0].function.name": "list_files。",
                usage: "260 + 18 = 278。光是「決定要看哪些檔案」就花了 18 個詞元。",
              },
            },
          },
          {
            step_label: "第 3 步：迴圈跳回頂端 —— 第二輪，模型要求讀 app.py",
            phase: "request",
            active_lines: [14, 15, 20, 21, 22],
            metrics: {
              prompt_tokens: 330,
              completion_tokens: 22,
              cumulative_tokens: 630,
              finish_reason: "tool_calls",
            },
            stack_items: [
              {
                role: "user",
                preview: "檢查 app.py 的型別與除零風險，產出健檢報告",
                status: "resent",
              },
              { role: "assistant", preview: "tool_calls → list_files()", status: "resent" },
              {
                role: "tool",
                preview: "['app.py', 'test_app.py', 'error.log']",
                status: "new",
              },
              { role: "assistant", preview: "tool_calls → read_file('app.py')", status: "new" },
            ],
            console_output:
              "[Host] 第 2 輪 → POST /v1/chat/completions  input_tokens = 330\n[Host] 軌跡已累積 4 則訊息，全部要重送",
            explanation:
              "注意高亮的第 14 行：**執行位置跳回了迴圈開頭**。整段軌跡（4 則訊息）要全部重送，input 從 260 升到 330。而這一切只是為了取得那 52 個字元的原始碼——Workflow 版本裡是一行 `open()`。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions（第 2 輪）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content: "檢查 app.py 的型別與除零風險，產出健檢報告",
                  },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_ls_01",
                        type: "function",
                        function: { name: "list_files", arguments: "{}" },
                      },
                    ],
                  },
                  {
                    role: "tool",
                    tool_call_id: "call_ls_01",
                    content: "['app.py', 'test_app.py', 'error.log']",
                  },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_rf_02",
                        type: "function",
                        function: {
                          name: "read_file",
                          arguments: "{\"path\": \"app.py\"}",
                        },
                      },
                    ],
                  },
                ],
                tools: [
                  {
                    type: "function",
                    function: {
                      name: "list_files",
                      description: "列出專案檔案",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "read_file",
                      description: "讀取檔案",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "run_test",
                      description: "執行測試",
                      parameters: { type: "object" },
                    },
                  },
                ],
              },
              annotations: {
                messages: "4 則訊息＝第一輪的完整軌跡，全部重送。",
                "messages[1].tool_calls[0].id": "第一輪的呼叫 ID，與 tool 訊息配對。",
                "messages[2].content": "檔案清單——Workflow 裡是零成本的 glob()。",
                "messages[3].tool_calls[0].id": "第二輪的新呼叫。",
              },
            },
          },
          {
            step_label: "第 4 步：第三輪 —— 模型又決定「順便跑一下測試」",
            phase: "request",
            active_lines: [14, 15, 20, 21, 22],
            metrics: {
              prompt_tokens: 420,
              completion_tokens: 20,
              cumulative_tokens: 1070,
              finish_reason: "tool_calls",
            },
            stack_items: [
              {
                role: "user",
                preview: "檢查 app.py 的型別與除零風險，產出健檢報告",
                status: "resent",
              },
              { role: "assistant", preview: "tool_calls → list_files()", status: "resent" },
              {
                role: "tool",
                preview: "['app.py', 'test_app.py', 'error.log']",
                status: "resent",
              },
              { role: "assistant", preview: "tool_calls → read_file('app.py')", status: "resent" },
              {
                role: "tool",
                preview: "def get_avg(nums): return sum(nums) / len(nums)",
                status: "new",
              },
              { role: "assistant", preview: "tool_calls → run_test()", status: "new" },
            ],
            console_output:
              "[Host] 第 3 輪 → POST /v1/chat/completions  input_tokens = 420\n[Host] 軌跡已累積 6 則訊息",
            explanation:
              "模型「謹慎地」想再跑一次測試。對這個任務來說這是合理的保守，但它是一整輪往返加上 90 個詞元的累積成本。累計已經 1,070 tokens——是 Workflow 版本的 4.2 倍。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions（第 3 輪）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content: "檢查 app.py 的型別與除零風險，產出健檢報告",
                  },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_ls_01",
                        type: "function",
                        function: { name: "list_files", arguments: "{}" },
                      },
                    ],
                  },
                  {
                    role: "tool",
                    tool_call_id: "call_ls_01",
                    content: "['app.py', 'test_app.py', 'error.log']",
                  },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_rf_02",
                        type: "function",
                        function: {
                          name: "read_file",
                          arguments: "{\"path\": \"app.py\"}",
                        },
                      },
                    ],
                  },
                  {
                    role: "tool",
                    tool_call_id: "call_rf_02",
                    content: "def get_avg(nums):\n    return sum(nums) / len(nums)",
                  },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_rt_03",
                        type: "function",
                        function: { name: "run_test", arguments: "{}" },
                      },
                    ],
                  },
                ],
                tools: [
                  {
                    type: "function",
                    function: {
                      name: "list_files",
                      description: "列出專案檔案",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "read_file",
                      description: "讀取檔案",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "run_test",
                      description: "執行測試",
                      parameters: { type: "object" },
                    },
                  },
                ],
              },
              annotations: {
                messages: "6 則訊息＝3 輪的完整軌跡，這一輪全部要重送。",
                "messages[4].content": "原始碼終於到手了——這才是整個任務真正需要的資料。",
                "messages[5].tool_calls[0].id": "第三輪：又一個工具呼叫。",
              },
            },
          },
          {
            step_label: "第 5 步：第四輪終於產出最終報告",
            phase: "done",
            active_lines: [14, 15, 16, 17],
            metrics: {
              prompt_tokens: 510,
              completion_tokens: 95,
              cumulative_tokens: 1675,
              finish_reason: "stop",
            },
            stack_items: [
              {
                role: "user",
                preview: "檢查 app.py 的型別與除零風險，產出健檢報告",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → list_files()", status: "normal" },
              {
                role: "tool",
                preview: "['app.py', 'test_app.py', 'error.log']",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → read_file('app.py')", status: "normal" },
              {
                role: "tool",
                preview: "def get_avg(nums): return sum(nums) / len(nums)",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → run_test()", status: "normal" },
              {
                role: "tool",
                preview: "FAILED test_app.py - ZeroDivisionError at app.py:2",
                status: "normal",
              },
              {
                role: "assistant",
                preview: "健檢報告：app.py 缺少空串列檢查，嚴重度 high",
                status: "new",
              },
            ],
            console_output:
              "[Host] 第 4 輪 → finish_reason = stop\n[Host] 4 輪 API 呼叫、4 次工具執行、1675 tokens",
            explanation:
              "終於結束了，答案的內容與 Workflow 版本幾乎一樣。差別在帳單：**1,675 對 255，6.5 倍**；在往返：**4 次對 1 次，4 倍**；在可預測性：Agent 版本每次的軌跡長度都不同，Workflow 版本則完全固定。",
            wire_view: {
              direction: "Server Event / HTTP 200 OK（第 4 輪）",
              payload: {
                id: "chatcmpl-Ch7-d5P9sT3vW7xY2zA8",
                object: "chat.completion",
                created: 1767228660,
                model: "gpt-4o-mini",
                choices: [
                  {
                    index: 0,
                    message: {
                      role: "assistant",
                      content:
                        "健檢報告：app.py 的 get_avg 缺少空串列檢查，當 nums 為空時 len(nums) 為 0，將拋出 ZeroDivisionError。嚴重度：high。",
                    },
                    finish_reason: "stop",
                  },
                ],
                usage: { prompt_tokens: 510, completion_tokens: 95, total_tokens: 605 },
              },
              annotations: {
                content: "報告內容與 Workflow 版本相當——多花的 1,420 個詞元沒有買到更好的答案。",
                finish_reason: "stop：終止條件與 Workflow 相同，差異在走了幾輪才走到。",
                usage: "本輪 510 + 95 = 605，累計 1,675。",
              },
            },
          },
          {
            step_label: "第 6 步：對照結論 —— 6.5 倍詞元買到相同答案",
            phase: "done",
            active_lines: [14, 15],
            metrics: {
              prompt_tokens: 510,
              completion_tokens: 95,
              cumulative_tokens: 1675,
              finish_reason: "stop",
            },
            stack_items: [
              {
                role: "user",
                preview: "檢查 app.py 的型別與除零風險，產出健檢報告",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → list_files()", status: "normal" },
              {
                role: "tool",
                preview: "['app.py', 'test_app.py', 'error.log']",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → read_file('app.py')", status: "normal" },
              {
                role: "tool",
                preview: "def get_avg(nums): return sum(nums) / len(nums)",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → run_test()", status: "normal" },
              {
                role: "tool",
                preview: "FAILED test_app.py - ZeroDivisionError at app.py:2",
                status: "normal",
              },
              {
                role: "assistant",
                preview: "健檢報告：app.py 缺少空串列檢查，嚴重度 high",
                status: "normal",
              },
            ],
            console_output:
              "[Host] Workflow : 255 tokens / 1 次往返 / 輸出可預測\n[Host] Agent    : 1675 tokens / 4 次往返 / 輸出需人工確認\n[Host] token 成本 6.5x、往返 4x，答案品質相同\n[Host] 這個任務的步驟事先已知 → 應停在 L2，不該升到 L4",
            explanation:
              "兩種架構產出同一份報告，Agent 卻花了 6.5 倍的詞元與 4 倍的往返，而且每次執行的軌跡長度都不一樣——意味著**輸出雖然等價，過程卻不可預測**，也就不可測試。這就是 #成本權衡 的具體重量，也是「能用 Workflow 解決就不要用 Agent」的完整理由。",
            wire_view: {
              direction: "Host 本機結算（兩種架構對照）",
              payload: {
                workflow: {
                  architecture: "L2 Deterministic Workflow",
                  api_calls: 1,
                  round_trips: 1,
                  total_tokens: 255,
                  tool_calls: 0,
                  output: "app.py 缺少空串列檢查，嚴重度 high",
                  predictable: true,
                },
                agent: {
                  architecture: "L4 Autonomous Agent",
                  api_calls: 4,
                  round_trips: 4,
                  total_tokens: 1675,
                  tool_calls: 3,
                  output: "app.py 缺少空串列檢查，嚴重度 high",
                  predictable: false,
                },
                token_ratio: "6.5x",
                round_trip_ratio: "4x",
                verdict: "步驟事先已知 → 選 L2 Workflow，不升 L4 Agent",
              },
              annotations: {
                workflow: "固定管線的完整帳單。",
                "workflow.api_calls": "1 次。",
                "workflow.total_tokens": "255。",
                "workflow.predictable": "true：這是 Workflow 真正買到的東西。",
                agent: "同一個任務的 Agent 帳單。",
                "agent.total_tokens": "1,675，是 Workflow 的 6.5 倍。",
                "agent.tool_calls": "3 次工具呼叫，其中 list_files 與 run_test 都不必要。",
                "agent.predictable": "false：軌跡長度每次不同，難以測試。",
                token_ratio: "6.5x 的詞本差距。",
                verdict: "選型結論。",
              },
            },
          },
        ],
      },
    ],
  },
};

export default { meta, blocks, debuggers };
