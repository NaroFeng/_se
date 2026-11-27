/**
 * data/chapters/ch4.js — 第四章：Agent 誕生——20 行程式碼的 while 迴圈
 *
 * 結構：{ meta, blocks, debuggers }
 */

export const meta = {
  id: "ch4",
  title: "Agent 誕生——20 行程式碼的 while 迴圈",
  tags: ["#代理迴圈", "#ReAct模式", "#自主決策", "#安全煞車"],
  summary:
    "把第三章寫死的兩次呼叫包進一個 for 迴圈，Agent 就誕生了——代價是每一次迭代都要重送整段軌跡。",
};

export const blocks = [
  { type: "h2", text: "4.1 戳破神秘感：Agent 的最小定義就是一個 while 迴圈" },

  {
    type: "p",
    text: "市面上的 Agent 框架往往讓人覺得裡面藏著某種魔法：它會自己規劃、自己查資料、自己修正。其實拆開來看，**Agent 的最小定義就是一個 while 迴圈**——每輪問一次模型、執行模型要求的動作、把結果塞回去，然後再問一次。",
  },
  {
    type: "p",
    text: "第三章那段寫死的程式碼是「呼叫 API → 跑工具 → 再呼叫 API」。Agent 做的事完全一樣，只是把中間那兩次固定順序改成迴圈：每一輪都問模型「接下來呢」，模型若不再要求工具就結束迴圈。差別只在於**誰決定要做幾輪**——從工程師寫死，變成模型自己決定（#自主決策）。",
  },
  {
    type: "p",
    text: "這個差別聽起來很小，能力邊界卻差很多。寫死兩次呼叫的程式，是一條固定管線；把它放進迴圈並允許模型自由決定工具與次數，才第一次具備「根據現場狀況調整下一步」的能力。",
  },
  {
    type: "p",
    text: "把差異寫成程式碼會更清楚。固定管線是 `call_api(); run_tool(); call_api();` 三行，順序寫死，跑一百次都一樣；Agent 則是 `while not done: action = call_api(); result = run_tool(action)`——迴圈轉幾次、取哪個分支，全由上一輪的觀察決定。工程上兩者的成本模型也完全不同：管線的上下文長度是常數，Agent 的則隨迭代線性成長。",
  },
  {
    type: "p",
    text: "所以判斷要不要用 Agent，關鍵問題只有一個：**這個任務的步驟與順序，能不能事先寫死？**能寫死就寫死；只有當流程取決於中途才能取得的資訊（錯誤訊息、檔案內容、查詢結果），而且模型有辦法根據這些資訊判斷下一步時，Agent 才真的划算。",
  },

  { type: "h2", text: "4.2 ReAct 心智模型如何對應到真實 API 封包" },

  {
    type: "p",
    text: "教科書裡描述 Agent 常用 ReAct 這個名字，把循環拆成三段：**Thought（推理）→ Action（動作）→ Observation（觀察）**。這三段不是抽象概念，它們恰好一一對應到 Chat Completions 的欄位。",
  },
  {
    type: "table",
    caption: "ReAct 心智模型與 API 封包的一對一對應",
    headers: ["ReAct 階段", "對應的 API 欄位", "說明"],
    rows: [
      [
        "**Thought**（推理）",
        "模型內部推理，或 `content` 中的簡短說明",
        "模型心裡想什麼通常看不到；有時會先寫一段文字再要求工具",
      ],
      [
        "**Action**（動作）",
        "`assistant` 訊息中的 `tool_calls`",
        "結構化的動作意圖：呼叫哪支工具、參數是什麼",
      ],
      [
        "**Observation**（觀察）",
        "`role: \"tool\"` 訊息",
        "Host 執行後回填的真實結果，成為下一輪的輸入",
      ],
    ],
  },
  {
    type: "p",
    text: "這張表值得停下來看一遍，因為它解釋了一件常被誤解的事：**ReAct 不是 API 提供的模式，而是這套封包結構「本來就長這樣」**。Thought 屬於模型內部，Action 與 Observation 剛好對上 `tool_calls` 與 `role: \"tool\"`。你在第三章讀到的每一個欄位，到了這裡只是被排進迴圈而已。",
  },
  {
    type: "p",
    text: "唯一真正看不見的是 Thought。模型內部的推理過程通常不會完整回傳，你有兩種折衷：要求它在呼叫工具前先用 `content` 寫一段簡短的判斷（看得見但會增加 token 與延遲），或是接受它是一個黑箱，只依賴 Action 與 Observation 的可觀測結果來除錯。實務上多數團隊選擇後者——**可觀測的軌跡比漂亮的推理敘事更有用**，因為前者能重播、能比對、能餵回模型修正。",
  },

  { type: "h2", text: "4.3 步進除錯：20 行迴圈如何自動跑完「查錯 → 讀檔 → 改檔 → 驗證」" },

  {
    type: "p",
    text: "下面的除錯器會跑一個完整的自主除錯迴圈。請特別注意兩件事：每次迭代結束後，程式碼的執行位置都會跳回迴圈開頭（第 12 行），以及 `messages` 陣列如何隨著每一輪工具呼叫不斷變長——那就是 #執行軌跡 的具體形狀。",
  },
  {
    type: "debugger",
    id: "ch4_agent_loop",
  },
  {
    type: "p",
    text: "五輪迭代、4 次工具呼叫之後，模型自己決定「夠了」並交出最終答案。此時 Python 的 `if not msg.get(\"tool_calls\"): break` 命中，迴圈正常收尾。**沒有任何一行程式碼告訴模型該做四步**——順序完全由模型根據每一輪的觀察決定。",
  },

  { type: "h2", text: "4.4 迴圈的代價與煞車機制" },

  {
    type: "p",
    text: "自主的代價，在除錯器的 Token 曲線上看得一清二楚：262 → 602 → 1,040 → 1,525 → 2,110。一個只有四步工具呼叫的任務，總共燒掉超過 2,100 個詞元。原因是每次迭代都要**重送整段軌跡**——模型看到的不只是最新的觀察，而是從第一句目標到目前為止的所有來龍去脈。",
  },
  {
    type: "p",
    text: "這代表 Agent 的成本不是線性而是「逐步累加的平方級」：第 N 輪要送第 1 到 N 輪的所有內容。任務越長、每輪內容越多，帳單成長得越快。**上下文視窗與成本曲線是 Agent 設計的兩條硬邊界**，這也是第五章的主題。",
  },
  {
    type: "p",
    text: "可以用一個簡單的估算公式來做容量規劃：若每輪工具結果約回饋 300 個詞元，跑到第 10 輪時，單次請求的 prompt 大約已經是 3,000 個詞元，等於每輪都要重付這 3,000。累積到第 10 輪的總花費，會是第 1 輪的十倍上下，而不是十加一。這也是為什麼成熟的 Agent 系統幾乎都會做**軌跡壓縮**：把早期步驟摘要成一段話，只保留近幾輪的原始細節。",
  },
  {
    type: "p",
    text: "因此任何能上線的 Agent 都必須有煞車機制，而且至少有兩道。第一道是**步數上限**：`MAX_STEPS` 決定迴圈最多轉幾圈，超過就強制中止並回報「未完成」，絕不允許無限循環。第二道是**預算上限**：在每輪開始前檢查已消耗的 token，超過 `token_limit` 就停。步數上限防止「轉太多圈」，預算上限防止「每一圈都很貴」。",
  },
  {
    type: "callout",
    variant: "concept",
    title: "固定管線 vs. 自主迴圈：怎麼選",
    text: "流程確定、步驟已知、每一步都對得上時，**固定管線（Workflow）**永遠更好：可控、可測、成本可預測、失败時好定位。只有當「要做幾步、順序為何」事先無法確定，而模型又有能力根據中間結果判斷時，才值得用**自主迴圈（Agent）**換取彈性。",
  },
  {
    type: "callout",
    variant: "pitfall",
    title: "Agent 迴圈最危險的不是成本，是副作用",
    text: "一個壞掉的 Agent 迴圈可能在三分鐘內重寫二十個檔案、發出五十封郵件、把正式環境的資料刪掉——而且因為它「很有自信」，你不會注意到。務必讓工具分成**唯讀**與**可寫**兩級：讀取類工具可以自動執行，寫入、刪除、對外請求一類的副作用操作一律需要人工確認或沙箱環境（#安全煞車）。",
  },

  {
    type: "terms",
    title: "本章專有名詞與延伸搜尋地圖",
    items: [
      {
        term_zh: "代理執行迴圈",
        term_en: "Agent Loop",
        summary:
          "把「呼叫模型 → 執行工具 → 回填結果」包成迴圈，由模型決定轉幾圈、每一輪做什麼。最小實作就是一個 for 迴圈。",
        angle:
          "往上看：迴圈與管線在控制權、成本與可測試性上的取捨；往旁看：巢狀迴圈、並行工具呼叫與樹狀搜尋等變體。",
        search_query: "agent loop tool calling while iteration autonomous pipeline",
      },
      {
        term_zh: "ReAct 框架",
        term_en: "ReAct Framework (Reasoning and Acting)",
        summary:
          "把 Agent 的每一輪拆成推理、行動、觀察三段。它不是 API 模式，而是 tool_calls 與 tool 訊息結構的自然描述。",
        angle:
          "往上看：Thought 不可見時，除錯器該怎麼呈現模型的決策；往旁看：帶反思（Reflection）或自我批評（Self-Critique）的改良版本。",
        search_query: "react framework reasoning acting observation thought trace",
      },
      {
        term_zh: "終止條件與步數熔斷",
        term_en: "Stop Condition & max_steps",
        summary:
          "迴圈必須有明確的結束條件：模型不再要求工具（finish_reason 為 stop）、達到步數上限、或預算耗盡。三者缺一就會失控。",
        angle:
          "往上看：熔斷觸發後該怎麼回報與續跑；往旁看：把「同一個錯誤重複 N 次」當成停止訊號的設計。",
        search_query: "stop condition max_steps circuit breaker token budget agent",
      },
      {
        term_zh: "執行軌跡",
        term_en: "Execution Trajectory",
        summary:
          "一連串「模型意圖 + 工具結果」的累積記錄，也就是 messages 陣列的內容。它同時是模型的記憶、你的上下文成本，以及事後除錯的唯一證據。",
        angle:
          "往上看：軌跡如何隨迭代膨脹並吃掉上下文視窗；往旁看：把軌跡壓縮成摘要、或抽取關鍵步驟以降低成本的技術。",
        search_query: "execution trajectory context accumulation trace compression agent",
      },
    ],
  },

  { type: "h2", text: "4.5 本章小結與下一章銜接" },

  {
    type: "p",
    text: "本章把 Agent 還原成了它真正的樣子：一個 `for` 迴圈、一個 `finish_reason` 分支、一張工具對照表。ReAct 的三段式對應到 `tool_calls` 與 `role: \"tool\"`；每輪迭代重送整段軌跡，讓成本呈平方級成長；而 `MAX_STEPS` 與 token 預算則是上路前必須裝好的煞車。",
  },
  {
    type: "p",
    text: "也請記住這一章真正的收穫：Agent 從來不是模型的新能力，它只是**同一套封包結構被放進了迴圈**。模型會做的判斷，第三章就已經具備了；迴圈只是讓這些判斷有了連續性，也讓失控變得可能。",
  },
  {
    type: "p",
    text: "但這個設計還藏著一個會在真實專案裡爆炸的問題：我們的例子只有一個檔案、三行錯誤。可如果你的專案有 50 個檔案、錯誤日誌一萬行呢？每次迭代都要重送全部軌跡，上下文視窗很快就會被撐爆，模型開始忘記自己前面做過什麼。",
  },
  {
    type: "p",
    text: "下一章我們處理這個問題：上下文視窗的實際容量、歷史訊息的三種治理策略（截斷、摘要、檢索），以及它們各自會在什麼地方壞掉。",
  },
];

export const debuggers = {
  ch4_agent_loop: {
    title: "除錯器：四輪自主除錯迴圈",
    subtitle:
      "看一個 Agent 如何自己決定「跑測試 → 讀檔 → 改檔 → 再驗證」，以及每一輪的 Token 成本如何累積。",
    scenarios: [
      {
        id: "agent_loop",
        label: "4 輪自主除錯迴圈",
        code_lines: [
          "import json, requests",
          'API, MODEL = "https://api.openai.com/v1/chat/completions", "gpt-4o-mini"',
          "MAX_STEPS = 6",
          'def run_test(): return "FAILED test_app.py - ZeroDivisionError at app.py:2"',
          'def read_file(path): return open(path, encoding="utf-8").read()',
          'def write_file(path, content):',
          '    open(path, "w", encoding="utf-8").write(content); return f"Wrote {len(content)} bytes"',
          'TOOL_MAP = {"run_test": run_test, "read_file": read_file, "write_file": write_file}',
          'TOOLS = [{"type": "function", "function": {"name": n, "description": d,',
          '          "parameters": {"type": "object"}}} for n, d in TOOL_MAP.items()]',
          'messages = [{"role": "user", "content": "執行測試並把 app.py 的 bug 修到全數通過"}]',
          "for step in range(MAX_STEPS):",
          '    r = requests.post(API, json={"model": MODEL, "messages": messages, "tools": TOOLS}, timeout=30)',
          '    msg = r.json()["choices"][0]',
          '    messages.append(msg["message"])',
          '    if not msg.get("tool_calls"):',
          '        print(msg["message"]["content"]); break',
          '    for call in msg["message"]["tool_calls"]:',
          '        args = json.loads(call["function"]["arguments"])',
          '        out = TOOL_MAP[call["function"]["name"]](**args)',
          '        messages.append({"role": "tool", "tool_call_id": call["id"], "content": str(out)})',
        ],
        steps: [
          {
            step_label: "第 1 步：寫下目標，進入第 1 輪迴圈",
            phase: "host",
            active_lines: [11, 12],
            metrics: {
              prompt_tokens: 0,
              completion_tokens: 0,
              cumulative_tokens: 0,
              finish_reason: null,
            },
            stack_items: [
              { role: "user", preview: "執行測試並把 app.py 的 bug 修到全數通過", status: "new" },
            ],
            console_output: "[Host] MAX_STEPS = 6　·　開始第 1 輪",
            explanation:
              "第 11 行只有一句目標，沒有任何步驟規劃——這正是 Agent 與固定管線的差別。第 12 行的 for 迴圈是整個 Agent 的骨架，請記住它的位置：每輪結束後，執行位置都會跳回這一行。MAX_STEPS = 6 是第一道煞車。",
            wire_view: {
              direction: "Host 本機組裝（尚未送出 HTTP）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  { role: "user", content: "執行測試並把 app.py 的 bug 修到全數通過" },
                ],
                tools: [
                  {
                    type: "function",
                    function: {
                      name: "run_test",
                      description: "執行測試並回傳結果",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "read_file",
                      description: "讀取本機檔案內容",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "write_file",
                      description: "寫入檔案內容",
                      parameters: { type: "object" },
                    },
                  },
                ],
              },
              annotations: {
                messages: "只有一句目標。Agent 沒有預先計畫，步驟由模型自己決定。",
                tools: "三支工具：唯讀的 run_test / read_file 與有副作用的 write_file。",
                "tools[1].function.name": "read_file：讀取檔案。",
                "tools[2].function.name":
                  "write_file：注意這支有副作用，實務上需要額外的確認機制。",
              },
            },
          },
          {
            step_label: "第 2 步：第 1 輪 API 呼叫 —— 模型要求先跑測試",
            phase: "request",
            active_lines: [13],
            metrics: {
              prompt_tokens: 240,
              completion_tokens: 22,
              cumulative_tokens: 262,
              finish_reason: "tool_calls",
            },
            stack_items: [
              { role: "user", preview: "執行測試並把 app.py 的 bug 修到全數通過", status: "normal" },
            ],
            console_output: "[Host] 第 1 輪 → POST /v1/chat/completions",
            explanation:
              "模型面對「把 bug 修到全數通過」這個目標，第一步決定是**先取得證據**：呼叫 run_test。它看不到測試輸出，所以合理地要求先跑一次。Host 這邊完全被動——模型要求什麼，它就送什麼。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions（第 1 輪）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  { role: "user", content: "執行測試並把 app.py 的 bug 修到全數通過" },
                ],
                tools: [
                  {
                    type: "function",
                    function: {
                      name: "run_test",
                      description: "執行測試並回傳結果",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "read_file",
                      description: "讀取本機檔案內容",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "write_file",
                      description: "寫入檔案內容",
                      parameters: { type: "object" },
                    },
                  },
                ],
              },
              annotations: {
                messages: "第 1 輪只有一句目標，這是最省錢的一輪。",
                tools: "工具清單每輪都要重送——這是 Agent 成本的一部分。",
              },
            },
          },
          {
            step_label: "第 3 步：Host 執行 run_test，回填失敗結果",
            phase: "host",
            active_lines: [18, 19, 20, 21],
            metrics: {
              prompt_tokens: 240,
              completion_tokens: 22,
              cumulative_tokens: 262,
              finish_reason: "tool_calls",
            },
            stack_items: [
              { role: "user", preview: "執行測試並把 app.py 的 bug 修到全數通過", status: "normal" },
              { role: "assistant", preview: "tool_calls → run_test()", status: "new" },
              {
                role: "tool",
                preview: "FAILED test_app.py - ZeroDivisionError at app.py:2",
                status: "new",
              },
            ],
            console_output:
              "FAILED test_app.py - ZeroDivisionError at app.py:2\n[Host] tool run_test() -> 55 chars",
            explanation:
              "第 18～21 行是迴圈的心臟：解析 arguments、查 TOOL_MAP、執行、把結果包成 tool 訊息塞回 messages。**模型此刻完全閒置**，所有副作用都發生在你的行程裡。跑完測試，錯誤訊息就成了下一輪的 Observation。",
            wire_view: {
              direction: "Host 本機執行（無 HTTP 請求）",
              payload: {
                tool: "run_test",
                arguments: {},
                exit_code: 1,
                stdout: "FAILED test_app.py - ZeroDivisionError at app.py:2",
              },
              annotations: {
                tool: "從 TOOL_MAP 依名稱找到函式並呼叫。模型叫不存在的名字就會 KeyError。",
                arguments: "這次沒有參數——run_test 不需要輸入。",
                exit_code: "測試失敗的離開碼。模型靠它判斷成功與否。",
                stdout: "工具的輸出，即將成為下一輪的 Observation。",
              },
            },
          },
          {
            step_label: "第 4 步：迴圈跳回開頭 —— 第 2 輪 API 呼叫，模型要求讀檔",
            phase: "request",
            active_lines: [12, 13],
            metrics: {
              prompt_tokens: 315,
              completion_tokens: 25,
              cumulative_tokens: 602,
              finish_reason: "tool_calls",
            },
            stack_items: [
              { role: "user", preview: "執行測試並把 app.py 的 bug 修到全數通過", status: "resent" },
              { role: "assistant", preview: "tool_calls → run_test()", status: "resent" },
              {
                role: "tool",
                preview: "FAILED test_app.py - ZeroDivisionError at app.py:2",
                status: "resent",
              },
              { role: "assistant", preview: "tool_calls → read_file('app.py')", status: "new" },
            ],
            console_output: "[Host] 第 2 輪 → POST /v1/chat/completions（messages = 4 則）",
            explanation:
              "注意高亮的行號：第 12 行（for 迴圈開頭）與第 13 行（API 呼叫）。執行位置**跳回了迴圈頭**，這是 Agent 與第三章線性流程最直觀的差別。模型讀到失敗日誌，判斷需要看原始碼，於是要求 read_file('app.py')。prompt_tokens 從 240 升到 315。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions（第 2 輪）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  { role: "user", content: "執行測試並把 app.py 的 bug 修到全數通過" },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_run_01",
                        type: "function",
                        function: { name: "run_test", arguments: "{}" },
                      },
                    ],
                  },
                  {
                    role: "tool",
                    tool_call_id: "call_run_01",
                    content: "FAILED test_app.py - ZeroDivisionError at app.py:2",
                  },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_read_02",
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
                      name: "run_test",
                      description: "執行測試並回傳結果",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "read_file",
                      description: "讀取本機檔案內容",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "write_file",
                      description: "寫入檔案內容",
                      parameters: { type: "object" },
                    },
                  },
                ],
              },
              annotations: {
                messages: "第 2 輪已累積 4 則訊息——前三則是重傳的舊軌跡。",
                "messages[1].tool_calls[0].id": "第一輪的呼叫 ID，與 tool 訊息配對。",
                "messages[2].tool_call_id": "配對 call_run_01：模型的觀察來源。",
                "messages[3].tool_calls[0].id": "第二轮新的呼叫 ID：call_read_02。",
              },
            },
          },
          {
            step_label: "第 5 步：Host 讀出 app.py，回填兩行程式碼",
            phase: "host",
            active_lines: [18, 19, 20, 21],
            metrics: {
              prompt_tokens: 315,
              completion_tokens: 25,
              cumulative_tokens: 602,
              finish_reason: "tool_calls",
            },
            stack_items: [
              { role: "user", preview: "執行測試並把 app.py 的 bug 修到全數通過", status: "normal" },
              { role: "assistant", preview: "tool_calls → run_test()", status: "normal" },
              {
                role: "tool",
                preview: "FAILED test_app.py - ZeroDivisionError at app.py:2",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → read_file('app.py')", status: "normal" },
              {
                role: "tool",
                preview: "def get_avg(nums): return sum(nums) / len(nums)",
                status: "new",
              },
            ],
            console_output:
              "read_file('app.py') -> 52 bytes\ndef get_avg(nums):\n    return sum(nums) / len(nums)",
            explanation:
              "第二個 Observation 進場了。模型現在同時看得到「錯誤發生在第 2 行」與「第 2 行的原始碼」，才有足夠的證據推斷出缺少空清單檢查。軌跡又長了一則——每一輪都在累積。",
            wire_view: {
              direction: "Host 本機執行（無 HTTP 請求）",
              payload: {
                tool: "read_file",
                arguments: { path: "app.py" },
                result_bytes: 52,
                result: "def get_avg(nums):\n    return sum(nums) / len(nums)",
              },
              annotations: {
                tool: "read_file：唯讀工具，可以自動執行。",
                arguments: "參數來自模型，仍然必須驗證（路徑正規化、允許清單）。",
                result_bytes: "檔案大小，可作為上限檢查。",
                result: "原始碼內容，成為模型下一輪推理的依據。",
              },
            },
          },
          {
            step_label: "第 6 步：第 3 輪 —— 模型判斷要改檔，呼叫 write_file",
            phase: "request",
            active_lines: [12, 13],
            metrics: {
              prompt_tokens: 390,
              completion_tokens: 48,
              cumulative_tokens: 1040,
              finish_reason: "tool_calls",
            },
            stack_items: [
              { role: "user", preview: "執行測試並把 app.py 的 bug 修到全數通過", status: "resent" },
              { role: "assistant", preview: "tool_calls → run_test()", status: "resent" },
              {
                role: "tool",
                preview: "FAILED test_app.py - ZeroDivisionError at app.py:2",
                status: "resent",
              },
              { role: "assistant", preview: "tool_calls → read_file('app.py')", status: "resent" },
              {
                role: "tool",
                preview: "def get_avg(nums): return sum(nums) / len(nums)",
                status: "resent",
              },
              { role: "assistant", preview: "tool_calls → write_file('app.py', 修正後程式碼)", status: "new" },
            ],
            console_output: "[Host] 第 3 輪 → POST /v1/chat/completions（messages = 6 則）",
            explanation:
              "證據齊了，模型這次提出了**修改方案**：把 if not nums: return 0 補進去，呼叫 write_file。累積計費跳到 1,040——注意這輪的 completion 漲到 48，因為要生成完整的新程式碼。**這也是第一個有副作用的動作**。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions（第 3 輪）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  { role: "user", content: "執行測試並把 app.py 的 bug 修到全數通過" },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_run_01",
                        type: "function",
                        function: { name: "run_test", arguments: "{}" },
                      },
                    ],
                  },
                  {
                    role: "tool",
                    tool_call_id: "call_run_01",
                    content: "FAILED test_app.py - ZeroDivisionError at app.py:2",
                  },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_read_02",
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
                    tool_call_id: "call_read_02",
                    content: "def get_avg(nums):\n    return sum(nums) / len(nums)",
                  },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_write_03",
                        type: "function",
                        function: {
                          name: "write_file",
                          arguments:
                            "{\"path\": \"app.py\", \"content\": \"def get_avg(nums):\\n    if not nums: return 0\\n    return sum(nums) / len(nums)\"}",
                        },
                      },
                    ],
                  },
                ],
                tools: [
                  {
                    type: "function",
                    function: {
                      name: "run_test",
                      description: "執行測試並回傳結果",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "read_file",
                      description: "讀取本機檔案內容",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "write_file",
                      description: "寫入檔案內容",
                      parameters: { type: "object" },
                    },
                  },
                ],
              },
              annotations: {
                messages: "第 3 輪已經 6 則訊息。軌跡膨脹就是 Agent 最主要的成本來源。",
                "messages[5].tool_calls[0].id": "call_write_03：第三輪的新動作。",
                "messages[5].tool_calls[0].function.arguments":
                  "字串化 JSON，內含完整的新檔案內容——模型已經決定要改什麼了。",
                "messages[5].tool_calls[0].function.name":
                  "write_file：有副作用的工具，你的 Host 必須決定要不要直接執行。",
              },
            },
          },
          {
            step_label: "第 7 步：Host 寫入修正後的 app.py",
            phase: "host",
            active_lines: [18, 19, 20, 21],
            metrics: {
              prompt_tokens: 390,
              completion_tokens: 48,
              cumulative_tokens: 1040,
              finish_reason: "tool_calls",
            },
            stack_items: [
              { role: "user", preview: "執行測試並把 app.py 的 bug 修到全數通過", status: "normal" },
              { role: "assistant", preview: "tool_calls → run_test()", status: "normal" },
              {
                role: "tool",
                preview: "FAILED test_app.py - ZeroDivisionError at app.py:2",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → read_file('app.py')", status: "normal" },
              {
                role: "tool",
                preview: "def get_avg(nums): return sum(nums) / len(nums)",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → write_file('app.py', 修正後程式碼)", status: "normal" },
              { role: "tool", preview: "Wrote 74 bytes to app.py", status: "new" },
            ],
            console_output: "Wrote 74 bytes to app.py\n[Host] app.py 已更新",
            explanation:
              "檔案被改寫了。此刻模型仍然什麼都不知道——它只會在下一輪看到「Wrote 74 bytes」這個 Observation。**在這個位置插入人工確認、或在沙箱內執行，都是合理的煞車設計**。",
            wire_view: {
              direction: "Host 本機執行（無 HTTP 請求）",
              payload: {
                tool: "write_file",
                arguments: {
                  path: "app.py",
                  content:
                    "def get_avg(nums):\n    if not nums: return 0\n    return sum(nums) / len(nums)",
                },
                written_bytes: 74,
                result: "Wrote 74 bytes to app.py",
              },
              annotations: {
                tool: "write_file：唯一有副作用的工具，風險集中在這裡。",
                arguments: "模型提供的完整檔案內容——寫入前應先做 diff 預覽與驗證。",
                written_bytes: "實際寫入的位元組數，可與模型預期值比對。",
                result: "回給模型的 Observation：它只知道寫成功，不知道內容對不對。",
              },
            },
          },
          {
            step_label: "第 8 步：第 4 輪 —— 模型要求再跑一次測試驗證",
            phase: "request",
            active_lines: [12, 13],
            metrics: {
              prompt_tokens: 465,
              completion_tokens: 20,
              cumulative_tokens: 1525,
              finish_reason: "tool_calls",
            },
            stack_items: [
              { role: "user", preview: "執行測試並把 app.py 的 bug 修到全數通過", status: "resent" },
              { role: "assistant", preview: "tool_calls → run_test()", status: "resent" },
              {
                role: "tool",
                preview: "FAILED test_app.py - ZeroDivisionError at app.py:2",
                status: "resent",
              },
              { role: "assistant", preview: "tool_calls → read_file('app.py')", status: "resent" },
              {
                role: "tool",
                preview: "def get_avg(nums): return sum(nums) / len(nums)",
                status: "resent",
              },
              { role: "assistant", preview: "tool_calls → write_file('app.py', 修正後程式碼)", status: "resent" },
              { role: "tool", preview: "Wrote 74 bytes to app.py", status: "resent" },
              { role: "assistant", preview: "tool_calls → run_test()（再次驗證）", status: "new" },
            ],
            console_output: "[Host] 第 4 輪 → POST /v1/chat/completions（messages = 8 則）",
            explanation:
              "這是成熟代理才會有的行為：模型**沒有假設自己改對了**，而是要求再跑一次測試做自我驗證。整段軌跡已經 8 則訊息、465 個 prompt tokens——每一次迭代都要把這 8 則全部重送。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions（第 4 輪）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  { role: "user", content: "執行測試並把 app.py 的 bug 修到全數通過" },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_run_01",
                        type: "function",
                        function: { name: "run_test", arguments: "{}" },
                      },
                    ],
                  },
                  {
                    role: "tool",
                    tool_call_id: "call_run_01",
                    content: "FAILED test_app.py - ZeroDivisionError at app.py:2",
                  },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_read_02",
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
                    tool_call_id: "call_read_02",
                    content: "def get_avg(nums):\n    return sum(nums) / len(nums)",
                  },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_write_03",
                        type: "function",
                        function: {
                          name: "write_file",
                          arguments:
                            "{\"path\": \"app.py\", \"content\": \"def get_avg(nums):\\n    if not nums: return 0\\n    return sum(nums) / len(nums)\"}",
                        },
                      },
                    ],
                  },
                  {
                    role: "tool",
                    tool_call_id: "call_write_03",
                    content: "Wrote 74 bytes to app.py",
                  },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_run_04",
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
                      name: "run_test",
                      description: "執行測試並回傳結果",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "read_file",
                      description: "讀取本機檔案內容",
                      parameters: { type: "object" },
                    },
                  },
                  {
                    type: "function",
                    function: {
                      name: "write_file",
                      description: "寫入檔案內容",
                      parameters: { type: "object" },
                    },
                  },
                ],
              },
              annotations: {
                messages: "8 則訊息。第 4 輪的 prompt 已經是第 1 輪的近兩倍。",
                "messages[7].tool_calls[0].id": "call_run_04：第四輪的驗證動作。",
                "messages[6].tool_call_id":
                  "第三輪的寫入結果，已經變成第四輪推理的證據之一。",
              },
            },
          },
          {
            step_label: "第 9 步：測試全數通過，回填 PASSED",
            phase: "host",
            active_lines: [18, 19, 20, 21],
            metrics: {
              prompt_tokens: 465,
              completion_tokens: 20,
              cumulative_tokens: 1525,
              finish_reason: "tool_calls",
            },
            stack_items: [
              { role: "user", preview: "執行測試並把 app.py 的 bug 修到全數通過", status: "normal" },
              { role: "assistant", preview: "tool_calls → run_test()", status: "normal" },
              {
                role: "tool",
                preview: "FAILED test_app.py - ZeroDivisionError at app.py:2",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → read_file('app.py')", status: "normal" },
              {
                role: "tool",
                preview: "def get_avg(nums): return sum(nums) / len(nums)",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → write_file('app.py', 修正後程式碼)", status: "normal" },
              { role: "tool", preview: "Wrote 74 bytes to app.py", status: "normal" },
              { role: "assistant", preview: "tool_calls → run_test()（再次驗證）", status: "normal" },
              { role: "tool", preview: "PASSED (2/2 tests passed in 0.01s)", status: "new" },
            ],
            console_output: "PASSED (2/2 tests passed in 0.01s)\n[Host] 第 4 輪完成，準備進入第 5 輪",
            explanation:
              "測試全綠。這個 Observation 讓模型在下一輪可以合理地判定「任務完成」——它不需要被告知成功標準，它從觀察結果裡讀出來的。",
            wire_view: {
              direction: "Host 本機執行（無 HTTP 請求）",
              payload: {
                tool: "run_test",
                arguments: {},
                exit_code: 0,
                stdout: "PASSED (2/2 tests passed in 0.01s)",
              },
              annotations: {
                tool: "第二次 run_test：這是模型的自我驗證行為。",
                exit_code: "0：成功。模型靠這個判斷任務是否達成。",
                stdout: "測試全綠的觀察結果，成為下一輪推理的依據。",
              },
            },
          },
          {
            step_label: "第 10 步：第 5 輪 —— 模型不再要求工具，迴圈收尾",
            phase: "done",
            active_lines: [12, 13, 16, 17],
            metrics: {
              prompt_tokens: 520,
              completion_tokens: 65,
              cumulative_tokens: 2110,
              finish_reason: "stop",
            },
            stack_items: [
              { role: "user", preview: "執行測試並把 app.py 的 bug 修到全數通過", status: "normal" },
              { role: "assistant", preview: "tool_calls → run_test()", status: "normal" },
              {
                role: "tool",
                preview: "FAILED test_app.py - ZeroDivisionError at app.py:2",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → read_file('app.py')", status: "normal" },
              {
                role: "tool",
                preview: "def get_avg(nums): return sum(nums) / len(nums)",
                status: "normal",
              },
              { role: "assistant", preview: "tool_calls → write_file('app.py', 修正後程式碼)", status: "normal" },
              { role: "tool", preview: "Wrote 74 bytes to app.py", status: "normal" },
              { role: "assistant", preview: "tool_calls → run_test()（再次驗證）", status: "normal" },
              { role: "tool", preview: "PASSED (2/2 tests passed in 0.01s)", status: "normal" },
              { role: "assistant", preview: "已完成：補上 if not nums: return 0，測試 2/2 通過", status: "new" },
            ],
            console_output:
              "[Host] 第 5 輪 → finish_reason = stop（模型不再要求工具）\n[Host] 迴圈於第 5 輪收尾，未觸及 MAX_STEPS = 6\n[Host] 總計 5 輪、4 次工具呼叫、2110 tokens",
            explanation:
              "最後一行：`if not msg.get(\"tool_calls\"): break` 命中，迴圈以正常方式結束。這裡有兩個「停止」條件——模型說完了（finish_reason = stop），以及 MAX_STEPS 熔斷；這次是前者。整個任務 5 輪、4 次工具呼叫、2,110 tokens。",
            wire_view: {
              direction: "Server Event / HTTP 200 OK（第 5 輪）",
              payload: {
                id: "chatcmpl-Ch4-d9L3qR6tV2xY7m",
                object: "chat.completion",
                created: 1767226800,
                model: "gpt-4o-mini",
                choices: [
                  {
                    index: 0,
                    message: {
                      role: "assistant",
                      content:
                        "已完成。app.py 的 get_avg 缺少空串列檢查，已補上 if not nums: return 0；重新執行測試後 2/2 全數通過。",
                    },
                    finish_reason: "stop",
                  },
                ],
                usage: { prompt_tokens: 520, completion_tokens: 65, total_tokens: 585 },
              },
              annotations: {
                content: "模型自己說「已完成」——因為它從上一輪的 PASSED 觀察推論出來的。",
                finish_reason:
                  "stop：這是迴圈的正常終止訊號，Python 的 break 會命中。",
                usage: "本輪 520 + 65 = 585。整場任務累計 2,110 tokens。",
              },
            },
          },
        ],
      },
    ],
  },
};

export default { meta, blocks, debuggers };
