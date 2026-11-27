/**
 * data/chapters/ch2.js — 第二章：讓文字變成介面——參數控制與結構化輸出
 *
 * 結構：{ meta, blocks, debuggers }
 */

export const meta = {
  id: "ch2",
  title: "讓文字變成介面——參數控制與結構化輸出",
  summary:
    "自由文字是給人看的，schema 是給程式讀的。temperature、max_tokens、finish_reason 決定了這條界線能不能守得住。",
};

export const blocks = [
  { type: "h2", text: "2.1 從「給人看」到「給程式讀」的斷層" },

  {
    type: "p",
    text: "假設你要寫一個 CI 檢查：讓模型讀 error.log，判斷是哪個檔案、哪一行出錯、嚴重度多高，然後把結果寫進 issue tracker。這是一個再自然不過的需求——直到你真的動手寫。",
  },
  {
    type: "p",
    text: "問題出在 LLM 輸出的本質上是一串機率性的詞元序列，不是資料結構。它沒有**型別（Type）**、沒有欄位保證、沒有順序保證。它可能是這樣的：好的，以下是分析結果，接著一段 markdown 程式碼區塊，裡面才是你想要的 JSON，最後還補一句希望對你有幫助。對人完全沒問題，甚至很好讀；但對程式來說，這是一場災難——它不是合法的 JSON，解析器在第一個字元就會丟出 JSONDecodeError。",
  },
  {
    type: "p",
    text: "更麻煩的是，這種失敗不是偶發的。你在 prompt 裡寫「請只輸出 JSON，不要任何其他文字」，測試時大概會成功；但模型是**抽樣（Sampling）**出詞元的機率性生成器，只要某一輪的抽樣偏了一格，前綴就會冒出來。純靠 prompt 祈禱的解析流程，在生產環境一定會炸，而且通常是在凌晨、流量最小的時候。",
  },
  {
    type: "p",
    text: "所以第二個工程問題是：怎麼讓這串自由文字，變成你的程式可以可靠讀取的介面？這一章要處理三件事——哪個參數在影響穩定性、API 本身提供了什麼格式保證、以及保證的邊界在哪裡。",
  },

  { type: "h2", text: "2.2 影響 I/O 穩定性的三個關鍵參數" },

  {
    type: "p",
    text: "在討論結構化輸出之前，先把三個直接影響 I/O 穩定性的參數講清楚。它們不是調味，而是決定你的 pipeline 會不會在半夜炸掉的三個開關。",
  },
  {
    type: "table",
    caption: "影響 I/O 穩定性的三個參數",
    headers: ["參數", "作用", "建議值", "踩到的坑"],
    rows: [
      [
        "`temperature`（**溫度**）",
        "控制抽樣隨機性：0 最穩定，2 最發散",
        "抽取、路由、產生程式碼用 0.0～0.2；創意文案才調高",
        "即使設 0，也不保證位元級相同",
      ],
      [
        "`max_tokens`（**最大輸出長度**）",
        "硬性截斷輸出的上限",
        "依最長輸出估算，並留 20～30% 餘裕",
        "它不是「請精簡回答」的指令，超過就從中間砍斷",
      ],
      [
        "`finish_reason`（**結束原因**）",
        "本輪結束的原因",
        "每次都必須先檢查，再解析 content",
        "`length` 會讓 JSON 被砍成半截，看起來卻像合法的",
      ],
    ],
  },
  {
    type: "p",
    text: "temperature 的運作方式是對 logits 做縮放後再 softmax，也就是直接改變下一個詞元的**機率分佈（Probability Distribution）**。設為 0 時分佈退化為 argmax，模型永遠選最高機率的詞元。但「argmax」不等於「位元級確定」：推論引擎的批次組合、浮點運算順序、KV cache 的命中狀態，都可能在同一個 prompt 下讓同一個位置的詞元選擇不同，尤其當字串裡有重複片段時。換句話說，**隨機種子（Seed）**固定也未必保證一致。所以正確的工程態度是：把 temperature 降到 0 只能降低失敗率，真正的保證要靠格式約束。",
  },
  {
    type: "p",
    text: "max_tokens 是硬上限，不是提示詞。超過上限時模型不會「把話說完」，而是在中途被切斷。如果切斷點剛好落在 JSON 中間，content 就是一段不完整字串，json.loads 直接爆錯，而 finish_reason 會是 length 而非 stop。這代表你的程式必須把 finish_reason 當成第一道守門——它是「這份回應可不可信」的單一權威訊號。",
  },
  {
    type: "p",
    text: "常見的 finish_reason 有四種：stop（自然說完）、length（撞到 max_tokens）、**內容政策過濾（Content Filter）**（被安全機制攔截），以及下一章會出現的 tool_calls（模型要求呼叫工具）。把它們混為一談是常見的 bug 來源，因為最危險的是 length：content 的前半段看起來完全合法，整體卻不完整，解析器會給出令人困惑的錯誤位置，而不是一句「你的輸出被截斷了」。",
  },
  {
    type: "callout",
    variant: "rule",
    title: "解析前的三行守門程式碼",
    text: "任何要解析 content 的地方，都應該先確認 `finish_reason == \"stop\"`，再確認 `content` 非空，最後才呼叫 `json.loads`。順序反過來，就等於把格式檢查交給一個會在半途中崩潰的解析器。",
  },

  { type: "h2", text: "2.3 步進對照：自由文字崩潰 vs. Structured Outputs 穩定解析" },

  {
    type: "p",
    text: "下面這個除錯器有兩個情境，可以在同一個 debugger 內切換比較。情境 A 是最常見的寫法：在 prompt 裡拜託模型「只輸出 JSON」，然後直接 json.loads。情境 B 則把同一件事交給 API 層的格式約束。兩段程式碼的主體幾乎一樣，差別只在 request body 的一個欄位與最後一行處理。",
  },
  {
    type: "debugger",
    id: "ch2_structured",
  },
  {
    type: "p",
    text: "請在兩個情境之間來回切換，盯著三個對比：情境 A 的回應裡，JSON 被包在 markdown 圍欄之間，前面還有一句客氣話；情境 B 的回應裡，content 從第一個字元到最後一個字元就是 JSON 本身。另外，情境 B 多了一行 `assert msg[\"finish_reason\"] == \"stop\"`——在有格式保證之後，你仍然需要確認這一輪是正常結束的。",
  },
  {
    type: "p",
    text: "這背後的原理不是「模型變聽話了」，而是**受限解碼（Constrained Decoding）**：API 層在每一步抽樣時，只允許那些能繼續構成合法 schema 的詞元。換句話說，格式保證是由模型架構層強制執行的，不是靠語言模型學會了某個格式。",
  },

  { type: "h2", text: "2.4 JSON Mode 與 Structured Outputs 的差異，以及何時該檢查 finish_reason" },

  {
    type: "p",
    text: "三者常被混稱為「用 JSON 模式」，但保證強度差了一個數量級。**JSON 模式（JSON Mode）**解決的是「能不能 parse」；**結構化輸出（Structured Outputs）**解決的是「parse 完能不能直接用」。前者仍然可能給你 `{\"file\": \"app.py\", \"line\": \"2\"}` 這種型別不符的內容，你還是得自己寫驗證與轉換；後者直接保證 line 是整數、severity 落在**枚舉（Enum）**值域內。",
  },
  {
    type: "table",
    caption: "三種取得 JSON 的機制，其保證強度與適用場景",
    headers: ["機制", "保證的東西", "保證不到的東西", "何時使用"],
    rows: [
      [
        "Prompt-only JSON",
        "幾乎什麼都沒有",
        "格式、型別、欄位、多餘文字",
        "只適合原型，或輸出給人閱讀",
      ],
      [
        "JSON Mode（`json_object`）",
        "一定是合法的 JSON 語法",
        "鍵名、型別、欄位數量",
        "先要一個 JSON 物件，schema 由程式端自行驗證",
      ],
      [
        "Structured Outputs（`json_schema` + `strict`）",
        "語法、鍵名、型別、enum、**必填欄位（Required Fields）**",
        "語意正確、內容屬實",
        "抽取、路由、入庫等機器對機器流程",
      ],
    ],
  },
  {
    type: "p",
    text: "實務上的選擇原則是：只要這份輸出要進入程式，就用 Structured Outputs，並搭配 **JSON Schema（結構化描述子）** 或型別模型（例如 Pydantic）做第二道驗證。JSON Mode 的價值在於它是 Structured Outputs 的前一步——它只保證語法，你可以先快速驗證一條 pipeline 通不通，再逐步把 schema 收緊。完全不帶約束的 prompt 祈禱，只適合做探索期的人機協作。",
  },
  {
    type: "callout",
    variant: "pitfall",
    title: "max_tokens 太小，JSON 會被砍成兩半",
    text: "Structured Outputs 不會讓你免除 token 規劃。若 max_tokens 只比完整輸出多一點點，一旦模型寫得稍微長一點，輸出就會在字串中間被切斷——回應看起來像 JSON，前半段甚至能 parse，但 finish_reason 會是 length。程式端若只處理「有 error 就丟掉」而沒有用 finish_reason 分流，壞資料就會悄悄流進資料庫。實務上做法是：先用一份最長的輸出量出完整長度，再乘 1.3 當作 max_tokens，並且永遠先檢查 finish_reason。",
  },
  {
    type: "callout",
    variant: "concept",
    title: "保證的是形狀，不是內容",
    text: "Structured Outputs 保證你的 `severity` 一定落在 low／medium／high 之間，但它不保證這個值是對的。模型仍然可能把一個無關的檔案判成 high 嚴重度。要處理語意品質，你得靠第二層：驗證規則、信心門檻、或讓模型附上可核對的佐證欄位。",
  },

  {
    type: "terms",
    title: "本章專有名詞與延伸搜尋地圖",
    items: [
      {
        term_zh: "溫度與 Top-p",
        term_en: "Temperature & Top-p (Nucleus Sampling)",
        summary:
          "temperature 縮放 logits 決定分佈的平坦程度，top_p 再截斷累積機率過低的尾端；兩者共同決定輸出的隨機性與多樣性。",
        angle:
          "往上看：為何 temperature = 0 仍非位元級確定（推論批次、浮點順序、隨機種子）；往旁看：抽取任務與創意任務該用的不同區間，以及兩者同時調高時誰先生效。",
        search_query: "temperature top_p nucleus sampling determinism seed",
      },
      {
        term_zh: "受限解碼",
        term_en: "Constrained Decoding (FSM / CFG)",
        summary:
          "解碼時只允許能繼續構成合法目標的詞元，把「格式」從語言模型的自由發揮變成推論引擎的硬約束；底層多以狀態機（FSM）或情境自由文法（CFG）實作。",
        angle:
          "往上看：保證的是形狀而非內容，語意正確性仍需第二層驗證；往旁看：FSM 與 CFG 兩種實作對巢狀結構、陣列長度與迴圈支援的差異。",
        search_query: "constrained decoding finite state machine cfg grammar",
      },
      {
        term_zh: "結構化描述子與型別驗證",
        term_en: "JSON Schema / Pydantic",
        summary:
          "JSON Schema 描述輸出形狀，strict 模式要求所有欄位必填且禁止額外欄位；Pydantic 等型別模型則在程式端再驗一次，形成雙重守門。",
        angle:
          "往上看：schema 與程式端型別定義如何避免兩份真相（single source of truth）；往旁看：從 schema 自動產生型別、測試案例與文件的方法。",
        search_query: "json schema strict pydantic model validation typed output",
      },
      {
        term_zh: "結束原因",
        term_en: "Finish Reason",
        summary:
          "回應為何停止的單一權威訊號：stop、length、content_filter、tool_calls。解析內容之前必須先檢查它，否則被截斷的 JSON 只會以誤導性的錯誤訊息爆在解析器上。",
        angle:
          "往上看：max_tokens 規劃失誤如何變成靜默的資料污染；往旁看：如何在 pipeline 中把不同 finish_reason 分流成不同的重試、降級與告警策略。",
        search_query: "finish_reason stop length content_filter truncated json",
      },
    ],
  },

  { type: "h2", text: "2.5 本章小結與下一章銜接" },

  {
    type: "p",
    text: "本章的核心是：把 LLM 從「產生一段文字」升級為「填入一份契約」。temperature 降低隨機性、max_tokens 明確劃出輸出邊界、finish_reason 讓你能在解析之前先攔截異常，而 JSON Mode 與 Structured Outputs 則把格式保證從「拜託你配合」變成「API 層的硬約束」。",
  },
  {
    type: "p",
    text: "不過，到這裡為止模型能做的事情仍然只有一件：回答你給的問題。就算它給出一份完全符合 schema 的 JSON，那份 JSON 也只是資訊，不會有任何副作用——它不會去讀檔、不會改檔、不會呼叫你的服務。",
  },
  {
    type: "p",
    text: "所以下一步是讓模型描述「要執行的動作」，而不只是「答案」。下一章的 Function Calling，就是把結構化輸出的契約再往前推一步：schema 描述的欄位不再是診斷結果，而是「我要呼叫哪個工具、參數是什麼」，而真正的執行權，仍然牢牢握在你的 Host 端。",
  },
];

export const debuggers = {
  ch2_structured: {
    title: "除錯器：自由文字 vs. Structured Outputs",
    subtitle:
      "同一個任務、兩種 request body。切換情境，比較解析結果與崩潰點。",
    scenarios: [
      {
        id: "free_text",
        label: "A｜自由文字 → 解析失敗",
        code_lines: [
          "import json, requests",
          'API = "https://api.openai.com/v1/chat/completions"',
          'MODEL = "gpt-4o-mini"',
          'PROMPT = "讀 error.log，判斷哪個檔案第幾行出錯、嚴重度為何。\\n請只輸出 JSON。"',
          "r = requests.post(API, json={",
          '    "model": MODEL,',
          '    "messages": [{"role": "user", "content": PROMPT}],',
          '    "temperature": 0.7,',
          "}, timeout=30)",
          'content = r.json()["choices"][0]["message"]["content"]',
          "data = json.loads(content)",
          'print("Parsed OK ->", data["file"], data["line"], data["severity"])',
        ],
        steps: [
          {
            step_label: "A1：把要求寫成 prompt——「請只輸出 JSON」",
            phase: "host",
            active_lines: [4],
            metrics: {
              prompt_tokens: 0,
              completion_tokens: 0,
              cumulative_tokens: 0,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview:
                  "讀 error.log，判斷哪個檔案第幾行出錯、嚴重度為何。\n請只輸出 JSON。",
                status: "new",
              },
            ],
            console_output: null,
            explanation:
              "控制權仍在你的程式。這裡唯一的「格式要求」是一句祈禱：請只輸出 JSON。這種要求沒有任何強制力——它只是把期望寫進提示詞，模型是否遵守取決於這次抽樣恰好落在哪裡。temperature 設成 0.7 又讓這件事更不可預測：模型被允許在這個位置選擇各種各樣的開場白。",
            wire_view: {
              direction: "Host 本機組裝（尚未送出 HTTP）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content:
                      "讀 error.log，判斷哪個檔案第幾行出錯、嚴重度為何。\n請只輸出 JSON。",
                  },
                ],
                temperature: 0.7,
              },
              annotations: {
                messages: "只有一則 user 訊息。格式要求完全寫在 content 的自然語言裡。",
                "messages[0].content":
                  "「請只輸出 JSON」——這是祈禱，不是約束。API 層完全不知道你要 JSON。",
                temperature:
                  "0.7 讓抽樣相當自由，開場白更容易跑出來。抽取型任務應該降到 0～0.2。",
              },
            },
          },
          {
            step_label: "A2：送出 POST——body 裡沒有任何格式欄位",
            phase: "request",
            active_lines: [5, 6, 7, 8, 9],
            metrics: {
              prompt_tokens: 88,
              completion_tokens: 0,
              cumulative_tokens: 88,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview:
                  "讀 error.log，判斷哪個檔案第幾行出錯、嚴重度為何。\n請只輸出 JSON。",
                status: "normal",
              },
            ],
            console_output:
              "[Host] POST /v1/chat/completions\n[Host] body 中沒有 response_format，格式只靠 prompt 祈求",
            explanation:
              "注意整份 body：沒有 `response_format`、沒有 schema、沒有任何東西告訴 API 這是一個 JSON 任務。伺服器端只會把這段文字當成普通的對話內容。這個請求在 protocol 層與「請幫我寫首詩」沒有任何差別——因此伺服器也沒有任何理由對輸出格式做出保證。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content:
                      "讀 error.log，判斷哪個檔案第幾行出錯、嚴重度為何。\n請只輸出 JSON。",
                  },
                ],
                temperature: 0.7,
              },
              annotations: {
                model: "模型名稱。即使換成更強的模型，格式仍然沒有保證——這是協定層的問題，不是能力的問題。",
                messages: "一則 user 訊息，沒有 schema 附帶。",
                temperature: "0.7：偏高的隨機性，適合創意任務，不適合抽取。",
              },
            },
          },
          {
            step_label: "A3：回應來了——JSON 被包在圍欄之間，前面還有客氣話",
            phase: "response",
            active_lines: [10],
            metrics: {
              prompt_tokens: 88,
              completion_tokens: 96,
              cumulative_tokens: 184,
              finish_reason: "stop",
            },
            stack_items: [
              {
                role: "user",
                preview:
                  "讀 error.log，判斷哪個檔案第幾行出錯、嚴重度為何。\n請只輸出 JSON。",
                status: "normal",
              },
            ],
            console_output:
              "[Host] finish_reason = stop（模型自認正常結束）\n[Host] content[0:9] = '好的，以下是分析結果：'",
            explanation:
              "看起來模型「大致有照做」：JSON 內容本身完全正確，欄位也齊全。但它被包在 ```json 圍欄裡，而且前面多了一句「好的，以下是分析結果：」。finish_reason 是 stop——模型自認已經好好說完了，這也正是最危險的地方：所有看起來正常的訊號都亮著，但字串的第一個字元是「好」，不是 `{`。",
            wire_view: {
              direction: "Server Event / HTTP 200 OK",
              payload: {
                id: "chatcmpl-Ch2-a3f9Q2mR7xT1b",
                object: "chat.completion",
                created: 1767225800,
                model: "gpt-4o-mini",
                choices: [
                  {
                    index: 0,
                    message: {
                      role: "assistant",
                      content:
                        "好的，以下是分析結果：\n```json\n{\"file\": \"app.py\", \"line\": 2, \"severity\": \"high\", \"fix_summary\": \"在除法前檢查 nums 是否為空串列\"}\n```\n希望對你有幫助！",
                    },
                    finish_reason: "stop",
                  },
                ],
                usage: { prompt_tokens: 88, completion_tokens: 96, total_tokens: 184 },
              },
              annotations: {
                content:
                  "重點：content 不是 JSON，是「一段包含 JSON 的文字」。前面的客氣話與 markdown 圍欄都是多餘字元。",
                finish_reason:
                  "stop：模型自然說完。注意它無法告訴你「我多包了東西」——從這裡看不出任何異常。",
                usage: "本次 88 + 96 = 184 tokens。輸出比輸入還貴，而且多出來的 token 全是那些沒人需要的廢話。",
              },
            },
          },
          {
            step_label: "A4：json.loads 當場崩潰",
            phase: "error",
            active_lines: [11],
            metrics: {
              prompt_tokens: 88,
              completion_tokens: 96,
              cumulative_tokens: 184,
              finish_reason: "stop",
            },
            stack_items: [
              {
                role: "user",
                preview:
                  "讀 error.log，判斷哪個檔案第幾行出錯、嚴重度為何。\n請只輸出 JSON。",
                status: "normal",
              },
            ],
            console_output:
              'Traceback (most recent call last):\n  File "bugcheck.py", line 11, in <module>\n    data = json.loads(content)\n  File "/usr/lib/python3.12/json/__init__.py", line 293, in loads\n    return JSONDecoder().decode(s)\njson.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0)',
            explanation:
              "崩潰點在第 1 個字元、第 1 行、第 1 欄。JSONDecodeError 的訊息寫得很具體：`Expecting value: line 1 column 1 (char 0)`——意思是解析器在位置 0 期待 `{` 或 `[`，但拿到的是「好」。這個錯誤訊息對開發者很友善，對生產環境卻代表整條 CI pipeline 中斷。",
            wire_view: {
              direction: "Host 本機解析（json.loads 失敗）",
              payload: {
                error_type: "json.decoder.JSONDecodeError",
                message: "Expecting value: line 1 column 1 (char 0)",
                content_head: "好的，以下是分析結果：\n```json\n",
                first_char: "好",
                content_is_valid_json: false,
              },
              annotations: {
                error_type: "Python 標準庫的例外型別。它來自 json 模組的解碼器。",
                message:
                  "「Expecting value」代表解析器在這個位置期待一個 JSON 值，卻拿到別的東西。column 1 / char 0 指出問題出在字串最開頭。",
                content_head: "回應的前綴：正是這些多餘字元讓解析失敗。",
                first_char: "第一個字元是「好」，不是左大括號。",
                content_is_valid_json: "false：判定結果——這份 content 不能直接解析。",
              },
            },
          },
          {
            step_label: "A5：診斷——格式洩漏發生在第一個字元",
            phase: "done",
            active_lines: [10, 11],
            metrics: {
              prompt_tokens: 88,
              completion_tokens: 96,
              cumulative_tokens: 184,
              finish_reason: "stop",
            },
            stack_items: [
              {
                role: "user",
                preview:
                  "讀 error.log，判斷哪個檔案第幾行出錯、嚴重度為何。\n請只輸出 JSON。",
                status: "normal",
              },
            ],
            console_output:
              ">>> content[:24]\n'好的，以下是分析結果：\\n```json\\n'\n>>> json.loads(content)\njson.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0)\n[結論] 靠 prompt 祈禱無法保證格式；正式環境必須改用 response_format",
            explanation:
              "把兩個字串相鄰印出來，問題一目了然：模型產出的其實是三段東西——一句前言、一段 markdown 圍欄、還有一個真正的 JSON。你可以在 Host 端寫 regex 把圍欄剝掉、拿 substring 硬切第一個 `{`，那確實能跑。但你是在跟模型的隨機性對賭：它下次可能說「以下是分析：」而不是「好的，以下是」，也可能用 `~~~` 而不是三反引號。靠 prompt 祈禱加上字串修補，在生產環境一定會炸。",
            wire_view: {
              direction: "Host 本機診斷（格式洩漏）",
              payload: {
                requested: "請只輸出 JSON。",
                received_prefix: "好的，以下是分析結果：",
                stripped_prefix: "```json\n{\"file\": \"app.py\", ...",
                json_loads: "JSONDecodeError",
                verdict: "靠 prompt 祈禱無法保證格式，正式環境必須改用 response_format",
              },
              annotations: {
                requested: "你在 prompt 裡要求的內容。注意：這是文字，不是約束。",
                received_prefix: "模型實際給的第一段字。格式洩漏就發生在這裡。",
                stripped_prefix: "若要 hack，只能用這種方式硬切——但下次模型換個說法就會失效。",
                json_loads: "解析結果：仍然失敗。",
                verdict: "這一行是本章的結論，下一個情境會給出正確做法。",
              },
            },
          },
        ],
      },
      {
        id: "structured",
        label: "B｜Structured Outputs → 穩定入庫",
        code_lines: [
          "import json, requests",
          'API = "https://api.openai.com/v1/chat/completions"',
          'MODEL = "gpt-4o-mini"',
          'PROMPT = "分析 error.log：哪個檔案第幾行出錯？嚴重度？"',
          'SCHEMA = {"name": "bug_diagnosis", "strict": True, "schema": {',
          '    "type": "object",',
          '    "properties": {',
          '        "file": {"type": "string"}, "line": {"type": "integer"},',
          '        "severity": {"type": "string", "enum": ["low", "medium", "high"]},',
          '        "fix_summary": {"type": "string"}}}}',
          "r = requests.post(API, json={",
          '    "model": MODEL, "messages": [{"role": "user", "content": PROMPT}],',
          '    "temperature": 0.0,',
          '    "response_format": {"type": "json_schema", "json_schema": SCHEMA}}, timeout=30)',
          'msg = r.json()["choices"][0]',
          'assert msg["finish_reason"] == "stop"',
          'data = json.loads(msg["message"]["content"])',
          'print("Parsed OK ->", data["file"], data["line"], data["severity"])',
        ],
        steps: [
          {
            step_label: "B1：先把契約寫成 JSON Schema",
            phase: "host",
            active_lines: [5, 6, 7, 8, 9, 10],
            metrics: {
              prompt_tokens: 0,
              completion_tokens: 0,
              cumulative_tokens: 0,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview: "分析 error.log：哪個檔案第幾行出錯？嚴重度？",
                status: "new",
              },
            ],
            console_output: null,
            explanation:
              "控制權在你的程式，但這次你寫的不是祈禱，而是契約。schema 用標準 JSON Schema 描述了輸出必須長什麼樣：file 是字串、line 是整數、severity 只能是 low／medium／high 三選一。`strict: true` 是關鍵開關，它要求所有欄位必填且不允許額外欄位。注意 prompt 裡已經不再有「請只輸出 JSON」了——因為格式已經不再是模型要猜的事情。",
            wire_view: {
              direction: "Host 本機組裝（尚未送出 HTTP）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content: "分析 error.log：哪個檔案第幾行出錯？嚴重度？",
                  },
                ],
                temperature: 0.0,
                response_format: {
                  type: "json_schema",
                  json_schema: {
                    name: "bug_diagnosis",
                    strict: true,
                    schema: {
                      type: "object",
                      properties: {
                        file: { type: "string" },
                        line: { type: "integer" },
                        severity: { type: "string", enum: ["low", "medium", "high"] },
                        fix_summary: { type: "string" },
                      },
                    },
                  },
                },
              },
              annotations: {
                response_format:
                  "本章的關鍵欄位。它把『格式要求』從提示詞提升成 API 層的硬約束。",
                "response_format.type":
                  "json_schema 表示使用完整 schema 約束。若填 json_object，則只保證是合法 JSON、不保證欄位。",
                "response_format.json_schema.name":
                  "這份 schema 的名字。它會出現在結構化輸出的相關欄位裡，用於追蹤與版本管理。",
                "response_format.json_schema.strict":
                  "true 表示所有 properties 皆為必填，且不允許額外欄位——這讓輸出形狀完全可預測。",
                "response_format.json_schema.schema":
                  "標準 JSON Schema 描述子。type 決定型別，enum 把值限制在有限集合內。",
                temperature:
                  "降到 0.0。格式已經由約束解碼保證，temperature 這時控制的是『同一份 schema 下選哪種說法』。",
              },
            },
          },
          {
            step_label: "B2：送出 POST——body 多了一個 response_format",
            phase: "request",
            active_lines: [11, 12, 13, 14],
            metrics: {
              prompt_tokens: 124,
              completion_tokens: 0,
              cumulative_tokens: 124,
              finish_reason: null,
            },
            stack_items: [
              {
                role: "user",
                preview: "分析 error.log：哪個檔案第幾行出錯？嚴重度？",
                status: "normal",
              },
            ],
            console_output:
              "[Host] POST /v1/chat/completions\n[Host] response_format = json_schema(strict) -> 輸出形狀已被鎖定",
            explanation:
              "與情境 A 的 request body 相比，只多了 `response_format` 與 `temperature: 0.0` 兩個欄位，程式其餘部分一模一樣。伺服器收到 schema 之後，解碼器會在每一步只考慮那些能維持 schema 合法性的 token——這叫約束解碼。輸出格式從此不再是模型的自由發揮，而是被架構層強行限制。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content: "分析 error.log：哪個檔案第幾行出錯？嚴重度？",
                  },
                ],
                temperature: 0.0,
                response_format: {
                  type: "json_schema",
                  json_schema: {
                    name: "bug_diagnosis",
                    strict: true,
                    schema: {
                      type: "object",
                      properties: {
                        file: { type: "string" },
                        line: { type: "integer" },
                        severity: { type: "string", enum: ["low", "medium", "high"] },
                        fix_summary: { type: "string" },
                      },
                    },
                  },
                },
              },
              annotations: {
                response_format: "與情境 A 最大的不同：格式要求現在寫在 body 裡，而不是寫在提示詞裡。",
                "response_format.json_schema.strict": "true：所有欄位必填、不允許多餘欄位，輸出的形狀完全可預測。",
                temperature: "0.0：把內容層的隨機性也壓到最低，兩個維度同時收斂。",
              },
            },
          },
          {
            step_label: "B3：回應來了——content 從頭到尾就是 JSON",
            phase: "response",
            active_lines: [15],
            metrics: {
              prompt_tokens: 124,
              completion_tokens: 42,
              cumulative_tokens: 166,
              finish_reason: "stop",
            },
            stack_items: [
              {
                role: "user",
                preview: "分析 error.log：哪個檔案第幾行出錯？嚴重度？",
                status: "normal",
              },
            ],
            console_output:
              "[Host] finish_reason = stop\n[Host] content[0] = '{'（第一個字元就是左大括號）",
            explanation:
              "同一個模型、同一個問題，回應的形狀卻完全不同：content 的第一個字元就是 `{`，最後一個字元就是 `}`，中間沒有任何圍欄、前言或客套話。而且輸出只有 42 個 token——比情境 A 的 96 少了 54 個，因為那些用來寫客氣話的 token 根本沒有機會被生成。",
            wire_view: {
              direction: "Server Event / HTTP 200 OK",
              payload: {
                id: "chatcmpl-Ch2-b7Y5nE8vC3zD6g",
                object: "chat.completion",
                created: 1767225900,
                model: "gpt-4o-mini",
                choices: [
                  {
                    index: 0,
                    message: {
                      role: "assistant",
                      content:
                        '{"file":"app.py","line":2,"severity":"high","fix_summary":"在除法前檢查 nums 是否為空串列"}',
                    },
                    finish_reason: "stop",
                  },
                ],
                usage: { prompt_tokens: 124, completion_tokens: 42, total_tokens: 166 },
              },
              annotations: {
                content:
                  "注意這是一個「字串」，但字串的內容保證是合法 JSON。這正是 Structured Outputs 的契約：content 內部符合 schema。",
                finish_reason: "stop：正常結束，沒有被截斷。",
                usage:
                  "輸出 42 tokens，比情境 A 少了 54——省下來的都是格式保證帶來的直接效益。",
              },
            },
          },
          {
            step_label: "B4：先檢查 finish_reason，再解析——一次成功",
            phase: "response",
            active_lines: [16, 17],
            metrics: {
              prompt_tokens: 124,
              completion_tokens: 42,
              cumulative_tokens: 166,
              finish_reason: "stop",
            },
            stack_items: [
              {
                role: "user",
                preview: "分析 error.log：哪個檔案第幾行出錯？嚴重度？",
                status: "normal",
              },
            ],
            console_output:
              '>>> msg["finish_reason"]\n\'stop\'\n>>> data\n{\'file\': \'app.py\', \'line\': 2, \'severity\': \'high\', \'fix_summary\': \'在除法前檢查 nums 是否為空串列\'}\n[OK] json.loads() 成功，欄位型別完全符合 schema',
            explanation:
              "第 16 行先確認 finish_reason 是 stop，第 17 行才呼叫 json.loads。順序很重要：如果這輪是 length（被 max_tokens 砍斷），content 會是一段被截斷的 JSON 字串，解析器會在字串中間爆錯；而有了 finish_reason，你可以給出一個明確得多的錯誤訊息。第 18 行的資料已經可以直接寫進資料庫，不需要任何轉換或容錯程式碼。",
            wire_view: {
              direction: "Host 本機解析（成功）",
              payload: {
                finish_reason: "stop",
                parsed: {
                  file: "app.py",
                  line: 2,
                  severity: "high",
                  fix_summary: "在除法前檢查 nums 是否為空串列",
                },
                types: {
                  file: "str",
                  line: "int",
                  severity: "str",
                  fix_summary: "str",
                },
              },
              annotations: {
                finish_reason:
                  "先檢查這一項。它是判斷「這份回應可不可解析」最可靠的單一訊號。",
                parsed: "解析後的結果。line 是真正的整數 2，不是字串 \"2\"——這就是 schema 保證的價值。",
                types: "實際型別。schema 宣告的型別與 python 實際解析出的型別一致。",
              },
            },
          },
          {
            step_label: "B5：結論——契約保證的是形狀，不是內容",
            phase: "done",
            active_lines: [18],
            metrics: {
              prompt_tokens: 124,
              completion_tokens: 42,
              cumulative_tokens: 166,
              finish_reason: "stop",
            },
            stack_items: [
              {
                role: "user",
                preview: "分析 error.log：哪個檔案第幾行出錯？嚴重度？",
                status: "normal",
              },
            ],
            console_output:
              "Parsed OK -> file='app.py', line=2, severity='high'\n[Host] 可直接寫入 issue tracker，不需要任何轉換或容錯程式碼\n[Host] 剩餘風險：語意可能錯（severity=high 未必合理），需要第二層驗證",
            explanation:
              "流程結束，資料可以直接入庫。請把這條線的邊界記清楚：API 保證了 JSON 語法、欄位名稱、值型別與 enum 範圍，但沒有保證語意正確——它可能把一個無關的檔案判成 high 嚴重度。所謂「穩定解析」，指的是形狀穩定，不是內容可信。內容品質要靠第二層機制（驗證規則、信心門檻、人工覆核）來把關。",
            wire_view: {
              direction: "Host 本機結算（契約邊界）",
              payload: {
                requested_schema: "bug_diagnosis",
                guaranteed: [
                  "valid_json_syntax",
                  "exact_keys",
                  "value_types",
                  "enum_membership",
                  "all_properties_required",
                ],
                not_guaranteed: [
                  "semantic_correctness",
                  "factual_truthfulness",
                  "business_rule_validity",
                ],
                finish_reason: "stop",
              },
              annotations: {
                guaranteed: "API 層硬性保證的項目。落在這張清單裡的東西，你的程式可以放心假設。",
                not_guaranteed:
                  "不在保證範圍內的項目。severity 可能是錯的、檔名可能抓錯——這些需要你自己驗證。",
                finish_reason: "本輪正常結束。",
              },
            },
          },
        ],
      },
    ],
  },
};

export default { meta, blocks, debuggers };
