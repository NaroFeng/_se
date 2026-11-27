/**
 * data/chapters/ch3.js — 第三章：Function Calling——決策權與執行權分離
 *
 * 結構：{ meta, blocks, debuggers }
 */

export const meta = {
  id: "ch3",
  title: "Function Calling——決策權與執行權分離",
  tags: ["#工具呼叫", "#控制反轉", "#參數契約", "#因果鏈配對"],
  summary:
    "模型從來沒有碰過你的檔案。它只是交出一張結構化的「請示單」，真正動手的是你的 Host 程式。",
};

export const blocks = [
  { type: "h2", text: "3.1 打破最大誤解：LLM 永遠不能直接碰你的電腦" },

  {
    type: "p",
    text: "談到 AI 寫程式、跑指令、操作檔案，人們的想像通常停在「模型自己動手」。這是整個 LLM 應用最大的誤解。**決策層（Decision Layer）**是模型，**執行層（Execution Layer）**是你的 Host 程式；模型沒有檔案系統、沒有行程、沒有權限，它唯一能做的事情是在回應裡輸出一段結構化 JSON，意思是「請你替我做這件事」。",
  },
  {
    type: "p",
    text: "換句話說，模型是一個**提案者（Proposer）**，不是**執行者（Executor）**。它說「我建議讀取 app.py」，但真正打開檔案的，是你的 Python 行程。這個邊界不是 API 目前的限制，而是安全模型的基本前提：任何能碰觸真實資源的程式，都必須讓「提出要求的人」和「執行要求的人」是同一個信任邊界內的元件，而不是把權限交給一個遠端機率模型。",
  },
  {
    type: "callout",
    variant: "rule",
    title: "一句話刻在骨頭上",
    text: "**模型永遠不能直接碰你的電腦。**它只能輸出「想做什麼」，能不能做、做不做、做多大範圍，全部由 Host 端決定。",
  },
  {
    type: "p",
    text: "這個分離帶來一個很實際的好處：出錯時責任歸屬清楚。模型可以瘋狂嘗試、來回改主意、寫出離譜的參數，而你的程式只要在執行前把參數擋下來（也就是 #參數契約），整個系統就不會因為模型的妄想而受損。",
  },

  { type: "h2", text: "3.2 兩段式協定：如何把工具「註冊」給模型看" },

  {
    type: "p",
    text: "Function Calling 是兩段式的。第一段是**註冊**：你在 request body 裡附上一個 `tools` 陣列，裡面每一項描述一支工具的名稱、用途與參數格式。第二段才是**呼叫**：模型在回應裡要求使用某支工具，你的 Host 執行完再把結果送回去。",
  },
  {
    type: "p",
    text: "一支工具規格由三個部分組成：`type`（固定是 `function`）、`name`（工具名，之後要靠它對應到你的 Python 函式）、以及 `parameters`（一份 JSON Schema，規定參數的形狀）。其中最容易被低估的是 `description`：它並非單純的文件註解，而是**提示詞的一部分**。模型是根據它來判斷「什麼時候該用這支工具」，所以寫得含糊，模型就會在不該用的時候呼叫它。",
  },
  {
    type: "p",
    text: "這裡的關鍵認知是：`tools` 描述的是**你的 Host 端有哪些能力**，不是給模型的權限。清單裡可以列十支工具，但你的 Python 端只註冊其中兩支，模型叫其他名字就會直接失敗。規格是菜單，授權是開鎖，兩者分開。",
  },
  {
    type: "p",
    text: "還有一個容易被忽略的細節：**工具規格必須穩定**。同一支工具不要在不同輪次改變名稱或描述——模型每一輪看到的都是「這次的清單」，名稱一換，它就得重新學一次呼叫方式，甚至在舊名稱與新名稱之間猶豫不決。把 `tools` 當成常數宣告在程式碼裡，是最省心的做法。",
  },
  {
    type: "code",
    lang: "json",
    caption: "一支工具的規格：三個部分缺一不可",
    code: `{
  "type": "function",
  "function": {
    "name": "read_file",
    "description": "讀取本機檔案的完整文字內容。",
    "parameters": {
      "type": "object",
      "properties": {
        "path": { "type": "string", "description": "要讀取的檔案路徑，例如 app.py" }
      },
      "required": ["path"]
    }
  }
}`,
  },

  { type: "h2", text: "3.3 拆解關鍵 I/O：tool_calls、content 為 null 與 tool_call_id" },

  {
    type: "p",
    text: "模型決定要呼叫工具時，回應的形狀會有三個地方與一般對話不同，這三點就是 #因果鏈配對 的全部機制。",
  },
  {
    type: "ul",
    items: [
      "**`finish_reason` 變成 `tool_calls`**，不再是 `stop`。這是模型在說「我還沒答完，先借用一下你的手」，Host 端必須辨識這個值，否則會把一個半成品當成最終答案。",
      "**`content` 變成 `null`**。模型沒有寫任何自然語言文字，它把整輪輸出都放在 `tool_calls` 陣列裡。",
      "**`arguments` 是一段字串，不是物件**。`{\"path\": \"app.py\"}` 會以字串形式放在 `\"arguments\": \"{\\\"path\\\": \\\"app.py\\\"}\"` 裡，Host 端必須再呼叫一次 `json.loads()` 才能取得真正的鍵值。",
    ],
  },
  {
    type: "p",
    text: "第四個關鍵是 `tool_call_id`：每一次工具呼叫都會帶一個唯一 ID，例如 `call_read_01`。當 Host 把執行結果送回去時，必須用同一個 ID 包在 `{ \"role\": \"tool\", \"tool_call_id\": \"call_read_01\", \"content\": \"...\" }` 裡，模型才能知道哪段結果對應哪個請求。這個 ID 就是 #因果鏈配對 的錨點。",
  },
  {
    type: "callout",
    variant: "pitfall",
    title: "第二次請求必須同時附上兩則訊息",
    text: "把工具結果送回去時，request 裡必須**同時**包含：那則帶著 `tool_calls` 的 assistant 訊息，以及對應的 `role: \"tool\"` 訊息。少了前者，模型會不知道自己有要求過工具；少了後者或 ID 對不上，API 會直接以 HTTP 400 拒絕，或讓模型失去因果鏈而胡思亂想。",
  },

  { type: "h2", text: "3.4 步進除錯：親眼看一次完整的本地讀檔呼叫" },

  {
    type: "p",
    text: "下面的除錯器會逐行跑一次完整的工具呼叫往返。請特別注意四件事：`tools` 如何被送出去、模型如何用 `content: null` 交出請示單、Host 執行工具時模型完全閒置、以及第二次請求為什麼必須把四則訊息一起送。",
  },
  {
    type: "debugger",
    id: "ch3_tool_call",
  },
  {
    type: "p",
    text: "整個往返裡，模型只做了三次決策：要不要用工具、用哪一支、參數是什麼。真正讀檔的是第 5 步的 `open()`，真正送出結果的是第 7 步的第二次 POST。**執行權始終在 Host 手裡**——這正是 #工具呼叫 的本質。",
  },

  { type: "h2", text: "3.5 工程視角：為什麼這其實是「控制反轉」" },

  {
    type: "p",
    text: "傳統上，呼叫外部資源的是「上層程式碼」；在 Function Calling 裡，方向反過來了：由模型產生的 JSON 來**驅動**你的程式執行哪一段路徑。這就是 #控制反轉（Inversion of Control）——控制流程的主導權，從工程師手裡交到了模型手上。",
  },
  {
    type: "table",
    caption: "決策權與執行權的分離",
    headers: ["面向", "誰負責", "說明"],
    rows: [
      [
        "誰負責思考",
        "**決策層（LLM）**",
        "決定要用哪支工具、參數是什麼；不持有任何權限",
      ],
      [
        "誰負責執行",
        "**執行層（Host Python）**",
        "真正呼叫 `open()`、跑測試、寫檔案；可以隨時拒絕",
      ],
      [
        "誰承擔安全責任",
        "**執行層（Host Python）**",
        "參數白名單、路徑正規化、權限與稽核全部在這一層",
      ],
    ],
  },
  {
    type: "p",
    text: "把控制權交出去之後，煞車就變得格外重要。最基本的三道防線是：工具白名單（模型叫的名字必須存在於 `TOOL_MAP`）、參數驗證（型別、路徑、範圍），以及人工確認點（高風險操作不自動執行）。",
  },
  {
    type: "callout",
    variant: "pitfall",
    title: "別忘了驗證模型傳來的 arguments",
    text: "模型可能傳一個不存在的路徑、一個超長的檔名，甚至嘗試路徑穿越 `../../` 讀取你的 SSH 私鑰。`json.loads()` 成功不代表參數安全——**格式正確不等於語意正確**。在呼叫本地函式之前，務必做正規化（把絕對路徑收斂到工作目錄內）、型別檢查與大小上限。",
  },

  {
    type: "terms",
    title: "本章專有名詞與延伸搜尋地圖",
    items: [
      {
        term_zh: "工具呼叫與工具使用",
        term_en: "Function Calling / Tool Use",
        summary:
          "讓模型輸出結構化意圖、由 Host 代為執行的機制。模型取得的是「能力描述」，不是「權限」。",
        angle:
          "往上看：為什麼主流廠商都把 tool calling 做成 API 層能力而非提示詞技巧；往旁看：同一個想法在 Anthropic Messages API 與 MCP 協定裡的對應物。",
        search_query: "function calling tool use api structured intent host executes",
      },
      {
        term_zh: "工具結構化描述子",
        term_en: "JSON Schema Tool Definition",
        summary:
          "用 name、description 與 parameters 三段描述一支工具，其中 description 直接影響模型「何時呼叫」的判斷。",
        angle:
          "往上看：description 的措辭如何決定觸發率（描述太寬會亂叫、太窄會不叫）；往旁看：從 Python 型別自動產生 schema、避免兩份真相的做法。",
        search_query: "json schema tool definition parameters description prompting",
      },
      {
        term_zh: "工具呼叫的因果綁定",
        term_en: "tool_call_id / Tool Call Correlation",
        summary:
          "每次呼叫帶唯一 ID，回報結果時必須帶回同一個 ID；模型靠它把結果對應回原本的請求。",
        angle:
          "往上看：ID 對不上時模型為什麼會產生幻覺式的回答；往旁看：單輪多工具並行呼叫時，如何用多組 ID 維持一對一對應。",
        search_query: "tool_call_id correlation parallel tool calls multiple results",
      },
      {
        term_zh: "平行工具呼叫",
        term_en: "Parallel Tool Calling",
        summary:
          "模型在單輪回應中一次要求多支工具，Host 執行完再一併回報；可大幅降低端到端延遲，但會放大參數驗證的風險。",
        angle:
          "往上看：平行呼叫如何改變錯誤處理與重試語義；往旁看：哪些工具不該被平行呼叫（寫入型操作需要序列化）。",
        search_query: "parallel tool calling multiple function calls latency retry",
      },
    ],
  },

  { type: "h2", text: "3.6 本章小結與下一章銜接" },

  {
    type: "p",
    text: "本章確立了 Function Calling 的本質：**決策權與執行權分離**。模型只提出結構化意圖，Host 負責驗證、執行與承擔安全責任；而 `tool_calls`、`content: null`、`arguments` 字串化與 `tool_call_id` 四個細節共同維持了這條因果鏈。",
  },
  {
    type: "p",
    text: "但這裡藏著一個我們還沒回答的問題：上面的 Python 寫死了**兩次** API 呼叫。先送出問題、等工具結果、再送一次。如果一個除錯任務需要三次、五次，甚至不知道要幾次工具呼叫才修得好呢？",
  },
  {
    type: "p",
    text: "下一章我們就把那兩行寫死的呼叫，包進一個 `for` 迴圈裡。那會是 Agent 誕生的那一刻。",
  },
];

export const debuggers = {
  ch3_tool_call: {
    title: "除錯器：單輪 Tool Calling 完整往返",
    subtitle:
      "八個步驟看完一次完整的「模型請示 → Host 執行 → 結果回填 → 最終答案」循環。",
    scenarios: [
      {
        id: "tool_roundtrip",
        label: "單輪 Tool Calling 往返",
        code_lines: [
          "import json, requests",
          'API, MODEL = "https://api.openai.com/v1/chat/completions", "gpt-4o-mini"',
          'TOOLS = [{"type": "function", "function": {',
          '    "name": "read_file", "description": "讀取本機檔案內容。",',
          '    "parameters": {"type": "object", "properties": {',
          '        "path": {"type": "string"}}, "required": ["path"]}}}]',
          "def read_file(path):",
          '    return open(path, encoding="utf-8").read()',
          "",
          'messages = [{"role": "system", "content": "你是 Python 除錯助手。"},',
          '            {"role": "user", "content": "ZeroDivisionError at app.py line 2"}]',
          'r = requests.post(API, json={"model": MODEL, "messages": messages, "tools": TOOLS}, timeout=30)',
          'msg = r.json()["choices"][0]',
          'messages.append(msg["message"])',
          'call = msg["message"]["tool_calls"][0]',
          'args = json.loads(call["function"]["arguments"])',
          'result = read_file(args["path"])',
          'messages.append({"role": "tool", "tool_call_id": call["id"], "content": result})',
          'r2 = requests.post(API, json={"model": MODEL, "messages": messages, "tools": TOOLS}, timeout=30)',
          'print(r2.json()["choices"][0]["message"]["content"])',
        ],
        steps: [
          {
            step_label: "第 1 步：定義工具規格，寫下使用者的錯誤回報",
            phase: "host",
            active_lines: [3, 4, 5, 6, 10, 11],
            metrics: {
              prompt_tokens: 0,
              completion_tokens: 0,
              cumulative_tokens: 0,
              finish_reason: null,
            },
            stack_items: [
              { role: "system", preview: "你是 Python 除錯助手。", status: "new" },
              { role: "user", preview: "ZeroDivisionError at app.py line 2", status: "new" },
            ],
            console_output: null,
            explanation:
              "控制權完全在你的程式。第 3～6 行把 read_file 這支工具「註冊」給模型看：名稱、用途描述、參數 schema。第 10～11 行則準備兩則初始訊息。注意 messages 目前只有 system 與 user——模型還不知道有工具可用，那是下一步才送出去的。",
            wire_view: {
              direction: "Host 本機組裝（尚未送出 HTTP）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  { role: "system", content: "你是 Python 除錯助手。" },
                  { role: "user", content: "ZeroDivisionError at app.py line 2" },
                ],
                tools: [
                  {
                    type: "function",
                    function: {
                      name: "read_file",
                      description: "讀取本機檔案內容。",
                      parameters: {
                        type: "object",
                        properties: { path: { type: "string" } },
                        required: ["path"],
                      },
                    },
                  },
                ],
              },
              annotations: {
                tools: "工具清單。這是「菜單」不是「權限」——模型看到名字也不代表你的程式真的註冊了它。",
                "tools[0].type": "工具型別，固定是 function。",
                "tools[0].function.name": "工具名稱。之後 Host 要靠它對應到自己的 Python 函式。",
                "tools[0].function.description":
                  "重要：description 等於提示詞的一部分，模型靠它判斷何時該呼叫這支工具。",
                "tools[0].function.parameters": "JSON Schema，規定參數形狀與必填欄位。",
                "messages[1].content": "使用者只說了錯誤位置，沒有貼程式碼——模型想看檔案就需要工具。",
              },
            },
          },
          {
            step_label: "第 2 步：第一次 POST，messages 與 tools 一起送",
            phase: "request",
            active_lines: [12],
            metrics: {
              prompt_tokens: 165,
              completion_tokens: 0,
              cumulative_tokens: 165,
              finish_reason: null,
            },
            stack_items: [
              { role: "system", preview: "你是 Python 除錯助手。", status: "normal" },
              { role: "user", preview: "ZeroDivisionError at app.py line 2", status: "normal" },
            ],
            console_output: "[Host] POST /v1/chat/completions  (tools=1 支)",
            explanation:
              "request body 同時帶著 messages 與 tools。模型此刻看到的是「使用者說 app.py 第 2 行有錯」加上「你可以用 read_file 讀檔」。它還沒有要求執行——要求是下一個步驟的事。prompt_tokens 165 是這次呼叫的全部上下文成本。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  { role: "system", content: "你是 Python 除錯助手。" },
                  { role: "user", content: "ZeroDivisionError at app.py line 2" },
                ],
                tools: [
                  {
                    type: "function",
                    function: {
                      name: "read_file",
                      description: "讀取本機檔案內容。",
                      parameters: {
                        type: "object",
                        properties: { path: { type: "string" } },
                        required: ["path"],
                      },
                    },
                  },
                ],
              },
              annotations: {
                tools: "關鍵：這次請求同時帶了 tools。沒有它，模型就只能回文字。",
                messages: "兩則初始訊息，模型看得到的上下文只有這些。",
              },
            },
          },
          {
            step_label: "第 3 步：收到 tool_calls，content 是 null",
            phase: "response",
            active_lines: [13],
            metrics: {
              prompt_tokens: 165,
              completion_tokens: 28,
              cumulative_tokens: 193,
              finish_reason: "tool_calls",
            },
            stack_items: [
              { role: "system", preview: "你是 Python 除錯助手。", status: "normal" },
              { role: "user", preview: "ZeroDivisionError at app.py line 2", status: "normal" },
            ],
            console_output: "[Host] finish_reason = tool_calls\n[Host] content = None（模型沒有寫任何文字）",
            explanation:
              "模型交出請示單：它要求呼叫 read_file，參數是 {\"path\": \"app.py\"}。三個關鍵細節都在這裡——`finish_reason` 是 tool_calls 不是 stop；`content` 是 null；`arguments` 是一段需要再 parse 的字串。模型此刻完全沒有碰過你的檔案。",
            wire_view: {
              direction: "Server Event / HTTP 200 OK",
              payload: {
                id: "chatcmpl-Ch3-9f3aQ2mR7xT1b",
                object: "chat.completion",
                created: 1767226200,
                model: "gpt-4o-mini",
                choices: [
                  {
                    index: 0,
                    message: {
                      role: "assistant",
                      content: null,
                      tool_calls: [
                        {
                          id: "call_read_01",
                          type: "function",
                          function: {
                            name: "read_file",
                            arguments: "{\"path\": \"app.py\"}",
                          },
                        },
                      ],
                    },
                    finish_reason: "tool_calls",
                  },
                ],
                usage: { prompt_tokens: 165, completion_tokens: 28, total_tokens: 193 },
              },
              annotations: {
                content: "重點：null。模型沒有寫任何自然語言，它只交出結構化意圖。",
                tool_calls: "模型要求的工具呼叫清單。Host 要照著執行。",
                "tool_calls[0].id": "本次呼叫的唯一 ID。回報結果時必須帶回同一個 ID。",
                "tool_calls[0].function.name": "要呼叫的工具名，對應 Host 端的 read_file()。",
                "tool_calls[0].function.arguments":
                  "重點：這是一段字串形式的 JSON。Host 端必須再 json.loads() 一次。",
                finish_reason:
                  "tool_calls：這一輪結束在「請求呼叫工具」，Host 執行完還有下一輪。",
                usage: "本次 165 + 28 = 193 tokens。",
              },
            },
          },
          {
            step_label: "第 4 步：把 assistant 訊息原樣 append 回 messages",
            phase: "host",
            active_lines: [14],
            metrics: {
              prompt_tokens: 165,
              completion_tokens: 28,
              cumulative_tokens: 193,
              finish_reason: "tool_calls",
            },
            stack_items: [
              { role: "system", preview: "你是 Python 除錯助手。", status: "normal" },
              { role: "user", preview: "ZeroDivisionError at app.py line 2", status: "normal" },
              {
                role: "assistant",
                preview: "tool_calls → read_file(path='app.py')",
                status: "new",
              },
            ],
            console_output: null,
            explanation:
              "第 14 行把整則 assistant 訊息（含 tool_calls 與 id）原封不動放回 messages。這一步常被省略，但它是因果鏈的關鍵：第二次請求時若沒有這則訊息，模型會不知道自己剛剛要求過讀檔，於是會重新發明一個理由，或者直接胡答。",
            wire_view: {
              direction: "Host 本機組裝（把 assistant 訊息放回）",
              payload: {
                role: "assistant",
                content: null,
                tool_calls: [
                  {
                    id: "call_read_01",
                    type: "function",
                    function: { name: "read_file", arguments: "{\"path\": \"app.py\"}" },
                  },
                ],
              },
              annotations: {
                role: "assistant：這是模型自己的回覆，原樣保留。",
                content: "仍然是 null——模型沒有文字，只有意圖。",
                tool_calls: "必須整組帶回去，否則第二次請求會失去因果鏈。",
                "tool_calls[0].id": "記下這個 ID，回填結果時要用。",
              },
            },
          },
          {
            step_label: "第 5 步：解析 arguments，執行本機 read_file",
            phase: "host",
            active_lines: [16, 17],
            metrics: {
              prompt_tokens: 165,
              completion_tokens: 28,
              cumulative_tokens: 193,
              finish_reason: "tool_calls",
            },
            stack_items: [
              { role: "system", preview: "你是 Python 除錯助手。", status: "normal" },
              { role: "user", preview: "ZeroDivisionError at app.py line 2", status: "normal" },
              {
                role: "assistant",
                preview: "tool_calls → read_file(path='app.py')",
                status: "normal",
              },
            ],
            console_output:
              "Local exec -> read_file('app.py') returned 52 bytes\ndef get_avg(nums):\n    return sum(nums) / len(nums)",
            explanation:
              "這是整章最關鍵的畫面：**模型完全閒置**。第 16 行把字串 parse 成真正的 dict，第 17 行才真正打開檔案。此刻若模型要求讀 `../../.ssh/id_rsa`，你的 Host 就是唯一能擋下它的地方——這就是執行權的意義。",
            wire_view: {
              direction: "Host 本機執行（無 HTTP 請求，LLM 閒置）",
              payload: {
                tool: "read_file",
                arguments: { path: "app.py" },
                resolved_path: "/work/app.py",
                result_bytes: 52,
                result: "def get_avg(nums):\n    return sum(nums) / len(nums)",
              },
              annotations: {
                tool: "依名稱從 TOOL_MAP 找到對應的 Python 函式並呼叫它。",
                arguments: "json.loads() 之後的真正參數。這裡才是驗證參數的地方。",
                resolved_path: "正規化後的路徑：應該被限制在工作目錄之內。",
                result_bytes: "回傳位元組數，適合做大小上限檢查。",
                result: "工具的實際輸出，即將被包成 role: tool 訊息送回模型。",
              },
            },
          },
          {
            step_label: "第 6 步：把結果包成 tool 訊息，帶著同一個 ID",
            phase: "host",
            active_lines: [18],
            metrics: {
              prompt_tokens: 165,
              completion_tokens: 28,
              cumulative_tokens: 193,
              finish_reason: "tool_calls",
            },
            stack_items: [
              { role: "system", preview: "你是 Python 除錯助手。", status: "normal" },
              { role: "user", preview: "ZeroDivisionError at app.py line 2", status: "normal" },
              {
                role: "assistant",
                preview: "tool_calls → read_file(path='app.py')",
                status: "normal",
              },
              {
                role: "tool",
                preview: "def get_avg(nums): return sum(nums) / len(nums)",
                status: "new",
              },
            ],
            console_output: null,
            explanation:
              "第 18 行組出 `role: \"tool\"` 的訊息，並且把 `tool_call_id` 設成 `call_read_01`——必須和模型給的 ID 完全一致。ID 對不上，模型就無法把這段內容對應回它自己的請求。",
            wire_view: {
              direction: "Host 本機組裝（tool 訊息）",
              payload: {
                role: "tool",
                tool_call_id: "call_read_01",
                content: "def get_avg(nums):\n    return sum(nums) / len(nums)",
              },
              annotations: {
                role: "tool：代表「某個工具的執行結果」。",
                tool_call_id:
                  "必須與 tool_calls[0].id 完全相同。對不上，API 會拒絕或模型會失去因果鏈。",
                content: "工具的實際輸出。模型自己永遠看不到你的本機檔案，這 52 個字元是你替它讀來的。",
              },
            },
          },
          {
            step_label: "第 7 步：第二次 POST，四則訊息一起送",
            phase: "request",
            active_lines: [19],
            metrics: {
              prompt_tokens: 248,
              completion_tokens: 0,
              cumulative_tokens: 441,
              finish_reason: null,
            },
            stack_items: [
              { role: "system", preview: "你是 Python 除錯助手。", status: "resent" },
              { role: "user", preview: "ZeroDivisionError at app.py line 2", status: "resent" },
              {
                role: "assistant",
                preview: "tool_calls → read_file(path='app.py')",
                status: "resent",
              },
              {
                role: "tool",
                preview: "def get_avg(nums): return sum(nums) / len(nums)",
                status: "new",
              },
            ],
            console_output:
              "[Host] POST /v1/chat/completions  (messages=4 items)\n[Host] prompt_tokens = 248（其中 83 是重傳的舊歷史）",
            explanation:
              "第二次請求帶了 4 則訊息：system、user、assistant（含 tool_calls）、tool（含結果）。前三則被標成「重傳」，最後一則是「新增」。少任何一則都不行——這就是 #因果鏈配對 在封包層的樣貌。prompt_tokens 從 165 升到 248。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  { role: "system", content: "你是 Python 除錯助手。" },
                  { role: "user", content: "ZeroDivisionError at app.py line 2" },
                  {
                    role: "assistant",
                    content: null,
                    tool_calls: [
                      {
                        id: "call_read_01",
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
                    tool_call_id: "call_read_01",
                    content: "def get_avg(nums):\n    return sum(nums) / len(nums)",
                  },
                ],
                tools: [
                  {
                    type: "function",
                    function: {
                      name: "read_file",
                      description: "讀取本機檔案內容。",
                      parameters: {
                        type: "object",
                        properties: { path: { type: "string" } },
                        required: ["path"],
                      },
                    },
                  },
                ],
              },
              annotations: {
                messages: "關鍵：4 則訊息缺一不可，前三則是重傳、第四則是新增。",
                "messages[2]": "assistant 這則必須原封不動帶回來（含 tool_calls 與 id）。",
                "messages[3]": "tool 訊息：執行結果 + 對應的 tool_call_id。",
                tools: "第二次請求仍要帶 tools，模型才可能再呼叫下一支工具。",
              },
            },
          },
          {
            step_label: "第 8 步：拿到最終答案，finish_reason 回到 stop",
            phase: "response",
            active_lines: [20],
            metrics: {
              prompt_tokens: 248,
              completion_tokens: 82,
              cumulative_tokens: 523,
              finish_reason: "stop",
            },
            stack_items: [
              { role: "system", preview: "你是 Python 除錯助手。", status: "normal" },
              { role: "user", preview: "ZeroDivisionError at app.py line 2", status: "normal" },
              {
                role: "assistant",
                preview: "tool_calls → read_file(path='app.py')",
                status: "normal",
              },
              {
                role: "tool",
                preview: "def get_avg(nums): return sum(nums) / len(nums)",
                status: "normal",
              },
              {
                role: "assistant",
                preview: "nums 為空清單時 len(nums) 為 0…補上 if not nums: return 0",
                status: "new",
              },
            ],
            console_output:
              "[Host] finish_reason = stop（模型自己說完了）\n[Host] 累計 2 次 API 呼叫、523 tokens",
            explanation:
              "這次 finish_reason 是 stop，content 有文字了——而且是對的答案：nums 為空清單時 len(nums) 為 0。整個往返用掉 523 tokens、2 次 HTTP 呼叫，模型只做了三次決策。累積計費 523。",
            wire_view: {
              direction: "Server Event / HTTP 200 OK",
              payload: {
                id: "chatcmpl-Ch3-b7Y5nE8vC3zD6g",
                object: "chat.completion",
                created: 1767226260,
                model: "gpt-4o-mini",
                choices: [
                  {
                    index: 0,
                    message: {
                      role: "assistant",
                      content:
                        "原因找到了：app.py 第 2 行是 `return sum(nums) / len(nums)`，當 `nums` 是空清單時 `len(nums)` 為 0，因此拋出 ZeroDivisionError。\n\n修正方式：\ndef get_avg(nums):\n    if not nums:\n        return 0\n    return sum(nums) / len(nums)",
                    },
                    finish_reason: "stop",
                  },
                ],
                usage: { prompt_tokens: 248, completion_tokens: 82, total_tokens: 330 },
              },
              annotations: {
                content: "這次有真正的文字了，而且答案是對的——差別只在於模型終於看得到程式碼。",
                finish_reason: "stop：正常結束。這時 Host 才知道可以把結果交給使用者。",
                usage: "累計 523 tokens（193 + 330）。工具往返的額外成本就在這個差距裡。",
              },
            },
          },
        ],
      },
    ],
  },
};

export default { meta, blocks, debuggers };
