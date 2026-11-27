/**
 * data/chapters/ch1.js — 第一章：API 的物理本質——無狀態協定與 Token 計費
 *
 * 結構：{ meta, blocks, debuggers }
 *   blocks   — 有序的語意化區塊陣列，由 js/book.js 的 block renderer 逐段渲染
 *   debuggers — 以 debuggerId 為 key 的除錯器腳本，被 { type:"debugger" } 區塊引用
 */

export const meta = {
  id: "ch1",
  title: "API 的物理本質——無狀態協定與 Token 計費",
  summary:
    "模型沒有記憶，記憶是你寫的 messages 陣列；每一輪重送歷史，讓長對話的成本呈平方級成長。",
};

export const blocks = [
  { type: "h2", text: "1.1 打破錯覺：為什麼模型其實沒有「記憶」" },

  {
    type: "p",
    text: "用過 ChatGPT 的人都有一個直覺：它記得我們聊過的內容，於是可以一路追問「那如果改成 Python 呢？」「第二段呢？」而不用重複交代背景。這個直覺在日常使用中完全合理，但成立的原因不在模型，而在產品的架構。",
  },
  {
    type: "p",
    text: "打開瀏覽器的 Network 面板，你會看到每次「繼續對話」都送出一個完整的 POST，**請求主體（Request Body）**裡的 messages 陣列包含 system 提示（Prompt）、以及你與它來回的所有訊息。ChatGPT 網頁版把這份歷史存在後端資料庫裡：每一輪你按下送出，伺服器就撈出這個**會話（Session）**的全部紀錄、拼進 request 丟給模型，再把新回覆寫回資料庫。模型本身沒有替任何一句話「記住」任何事。",
  },
  {
    type: "p",
    text: "一旦你改用原始的 `/v1/chat/completions` API，這層便利就消失了。HTTP 是**無狀態協定（Stateless Protocol）**：一次請求與回應彼此獨立，伺服器沒有「上一句話」的概念。你若只送 `{role: \"user\", content: \"那第二段呢？\"}`，模型看到的就是這一句，然後合理地回答「請問您指的是哪一段？」。所謂的記憶，其實全部由呼叫端（也就是你的程式）以 messages 陣列的形式手工維護。",
  },
  {
    type: "callout",
    variant: "rule",
    title: "把這句話記在牆上",
    text: "模型不會記得你說過什麼；**你的程式會**。每一個能「續聊」的產品，背後都有一份由呼叫端保存並重送的歷史。",
  },
  {
    type: "p",
    text: "這個差別在生產環境裡會直接變成成本與**延遲（Latency）**。因為 Host 每輪都要重送全部歷史，第 N 輪送出的**詞元（Token）**數是前 N 輪的累加。你以為模型「正在思考」的那幾秒，有一部分其實是在上傳你三十分鐘前的對話。本章要把這個機制拆到每一個詞元都能對帳的程度。",
  },

  { type: "h2", text: "1.2 拆解請求結構：messages 陣列與三種角色" },

  {
    type: "p",
    text: "一次 chat completion 呼叫，本質上就是「把一段對話紀錄交給模型，請它接著寫」。整個請求的語意都集中在 `messages` 這個陣列上，而陣列裡只有三種角色。每一則**訊息（Message）**都帶著 `role`（身分）與 `content`（內容）兩個欄位，兩者合起來決定模型如何解讀這段文字。",
  },
  {
    type: "table",
    caption: "messages 陣列中三種角色的分工與實務注意事項",
    headers: ["role", "誰寫的", "語意", "實務注意事項"],
    rows: [
      [
        "`system`",
        "開發者（你）",
        "行為契約：人設、規則、輸出格式",
        "每輪都重送；越長越貴，切勿塞整份日誌",
      ],
      [
        "`user`",
        "終端使用者",
        "本輪的輸入與提問",
        "隨對話輪次累積，通常是 token 大戶",
      ],
      [
        "`assistant`",
        "模型",
        "模型上一輪的回覆，被回饋成上下文",
        "必須原樣回送；只留 user 會失去脈絡",
      ],
    ],
  },
  {
    type: "p",
    text: "`assistant` 這個角色最容易被誤解。它不是一則新的提問，而是你把模型上一輪的回答原文塞回去，讓它看見自己說過什麼。常見的錯誤做法是只保留 user 訊息、把 assistant 丟掉——模型於是失去對話脈絡，開始重複自我糾纏。",
  },
  {
    type: "p",
    text: "另一個常見誤解是「system 只在第一輪送一次」。它不是。system 跟其他訊息一樣待在 messages 陣列裡，每一輪都要重送；而如果你把它放在陣列最後面，它就變成普通 user 訊息的一部分，語意完全不同。陣列順序就是對話的時間軸。",
  },
  {
    type: "code",
    lang: "python",
    caption: "最小可用的 chat completion 呼叫：組出 messages、送出、把回覆 append 回去",
    code: `import requests

API = "https://api.openai.com/v1/chat/completions"
MODEL = "gpt-4o-mini"

messages = [
    {"role": "system", "content": "你是嚴謹的 Python 除錯助手，回答用繁體中文。"},
    {"role": "user", "content": "跑測試出現 ZeroDivisionError，幫我看看原因。"},
]

resp = requests.post(
    API,
    headers={"Authorization": f"Bearer {API_KEY}"},
    json={"model": MODEL, "messages": messages},
    timeout=30,
)

reply = resp.json()["choices"][0]["message"]
messages.append(reply)          # ← 這一行是「記憶」的真正所在`,
  },
  {
    type: "p",
    text: "注意最後一行：`messages.append(reply)`。整個「對話記憶」不過就是呼叫端的一個 list。模型沒有 session、沒有 cookie、沒有任何跨請求的狀態；不把 reply 塞回去，下一次請求的模型看到的就永遠是空白。",
  },

  { type: "h2", text: "1.3 步進觀察：多輪對話背後的重傳與 Token 膨脹" },

  {
    type: "p",
    text: "接下來的除錯器會逐行跑一次兩輪除錯對話。請盯著三件事：messages 陣列如何逐輪變長；「重傳」的項目如何被原封不動再送一次；prompt_tokens 為什麼會在第二輪翻倍。",
  },
  {
    type: "debugger",
    id: "ch1_stateless",
  },
  {
    type: "p",
    text: "第 5 步是整個機制的樞紐。第二次 POST 的 body 裡有 4 則訊息，其中 3 則是模型早就看過的舊內容，但仍必須被**重傳（Resend）**——伺服器端沒有任何記憶可以代替這次重送。`prompt_tokens` 從 65 跳到 185，多出來的 120 個詞元沒有帶來任何新資訊，它們買到的只是「模型這次能接續**上下文（Context）**」這件事。",
  },
  {
    type: "p",
    text: "第 7 步的帳單更值得細看：兩輪對話花了 375 個詞元，而使用者若一開始就貼上程式碼、只問一次，只需 120 個。多出的 255 個詞元不是模型更聰明，而是你用重傳換來的上下文。",
  },

  { type: "h2", text: "1.4 工程視角：Token 計費的平方級陷阱與常見誤區" },

  {
    type: "p",
    text: "把上面的現象攤開算一次就會發現，長對話的 token 成本不是線性，而是**平方級（Quadratic）**。單次請求能塞進去的詞元上限，就是**上下文視窗（Context Window）**；在這個視窗被塞滿之前，成本曲線看起來還算溫和，過了之後才會突然失控。一個 token 其實是文字經過**詞元化（Tokenization）**後切出的單位，計費不按字元也不按單詞，所以同一句中文在不同分詞策略下帳單會差好幾倍。假設每一輪往返各 800 個詞元（輸入 500、輸出 300），第 1 輪送出 800、第 2 輪送出 1600、第 3 輪送出 2400，依此類推。第 N 輪送出的其實是前 N 輪的累加：800 × (1 + 2 + … + N) = 800 × N(N+1)/2。",
  },
  {
    type: "p",
    text: "20 輪就是 800 × 210 = 168,000 個詞元，扣掉真正的新內容（16,000），有 152,000 個詞元是重複的舊歷史——佔掉 90%。這不是 API 的缺陷，而是無狀態協定的必然結果。",
  },
  {
    type: "p",
    text: "想打破它只有三條路，每條都有代價。第一是截斷：只保留最近 N 輪，模型會忘事。第二是**摘要（Summarization）**：把舊對話壓成一段摘要，細節會失真，摘要本身也要花詞元。第三是檢索：把歷史存進**向量資料庫（Vector Database）**，每輪只召回最相關的片段，也就是**檢索增強生成（Retrieval-Augmented Generation, RAG）**，代價是額外的延遲與複雜度。",
  },
  {
    type: "callout",
    variant: "pitfall",
    title: "別把整份日誌無腦塞進 system prompt",
    text: "最常見的效能災難，是把整份 error.log、整個 repo 或十萬行的對話紀錄原封不動塞進 system，期待模型自己找出重點。代價有三：token 成本以百倍計；關鍵訊息被雜訊淹沒，模型反而抓錯重點；延遲上升讓人以為服務掛了。正確做法是先在程式端做結構化處理——篩出錯誤堆疊、抽出相關行、限制長度——再把精華送進模型。",
  },
  {
    type: "callout",
    variant: "concept",
    title: "原始 requests.post 與 openai SDK 是等價的",
    text: "很多人看到 SDK 的 `client.chat.completions.create(...)` 就以為多了一層魔法。實際上 SDK 只是送出同一份 JSON，順便處理重試、逾時與錯誤型別。理解 wire format 之後，你隨時能退回原始 HTTP，也永遠知道 SDK 底下發生了什麼。",
  },
  {
    type: "code",
    lang: "python",
    caption: "兩種寫法送出的是同一份 JSON",
    code: `# 原始 HTTP：自己組 body
requests.post(API, json={"model": MODEL, "messages": messages})

# openai SDK：同一份 body，只是換了傳遞方式
client.chat.completions.create(model=MODEL, messages=messages)`,
  },

  {
    type: "terms",
    title: "本章專有名詞與延伸搜尋地圖",
    items: [
      {
        term_zh: "無狀態協定",
        term_en: "Stateless Protocol",
        summary:
          "一次 HTTP 請求與回應彼此獨立，伺服器不保留任何跨請求的狀態。所謂「記憶」必須由呼叫端以 messages 陣列自行保存並重送。",
        angle:
          "往上看：無狀態如何反向推導出訊息重傳與平方級詞元成本；往旁看：與有狀態傳輸（gRPC streaming、HTTP/2 push）在連線管理上的取捨。",
        search_query: "stateless protocol api request independence server state",
      },
      {
        term_zh: "詞元化與 BPE",
        term_en: "Tokenization / Byte Pair Encoding",
        summary:
          "模型不是以字元或單詞為單位，而是先把文字切成詞元再預測。計費、上下文長度與延遲全部以詞元數計算，而非字元數。",
        angle:
          "往上看：同一段中文在不同切分策略下詞元數可差數倍，直接影響帳單；往旁看：詞表大小、上下文視窗與定價如何互相牽制。",
        search_query: "tokenization byte pair encoding bpe vocabulary size",
      },
      {
        term_zh: "提示快取與 KV 快取",
        term_en: "Prompt Caching / KV Cache",
        summary:
          "提示快取讓重複的前綴不必重算；KV 快取則在單次推論中保存注意力的鍵值，避免每產生一個新詞元就重算全部前綴。",
        angle:
          "往上看：重傳的詞元其實可以靠快取省下成本，但快取有壽命與命中率門檻；往旁看：把穩定規則放在提示最前面，如何直接改變帳單結構。",
        search_query: "prompt caching kv cache prefix reuse billing",
      },
      {
        term_zh: "上下文視窗",
        term_en: "Context Window",
        summary:
          "單次請求能送進去的詞元上限。超出就必須截斷、摘要或檢索，這是長對話成本失控與模型「失憶」共同的根源。",
        angle:
          "往上看：視窗大小如何決定成本曲線的斜率；往旁看：滑動視窗、摘要壓縮與 RAG 召回三種治理策略各自的失效模式。",
        search_query: "context window limit truncation summarization retrieval",
      },
    ],
  },

  { type: "h2", text: "1.5 本章小結與下一章銜接" },

  {
    type: "p",
    text: "本章確立了兩個事實。第一，模型沒有記憶；記憶是你寫的 messages 陣列，而每輪重送歷史讓長對話成本呈平方級成長。第二，Chat Completions 的真實介面只有三個角色與一組固定欄位，理解之後，任何 SDK 或框架都只是包裝。",
  },
  {
    type: "p",
    text: "但即使學會送出與接收文字，還有一個問題沒解決：模型的回覆到目前為止都只是一段自由文字。你要的是「哪個檔案、哪一行、嚴重度多高」，模型給的卻是客氣話夾帶 markdown 程式碼區塊。這種輸出對人友善，對程式卻是災難。",
  },
  {
    type: "p",
    text: "下一章處理的就是這道斷層：從「給人看的文字」走到「給程式讀的資料結構」，並搞清楚 temperature、max_tokens、finish_reason 究竟在決定什麼。",
  },
];

export const debuggers = {
  ch1_stateless: {
    title: "除錯器：兩輪除錯對話的 Token 帳本",
    subtitle:
      "逐步執行一段 14 行的 Python，觀察 messages 如何累積、舊訊息如何被重傳，以及 prompt_tokens 為什麼會跳躍。",
    scenarios: [
      {
        id: "two_turns",
        label: "2 輪除錯對話",
        code_lines: [
          "import requests",
          "",
          'API = "https://api.openai.com/v1/chat/completions"',
          'MODEL = "gpt-4o-mini"',
          "messages = [",
          '    {"role": "system", "content": "你是嚴謹的 Python 除錯助手，回答用繁體中文。"},',
          '    {"role": "user", "content": "跑測試出現 ZeroDivisionError，幫我看看原因。"},',
          "]",
          'r1 = requests.post(API, json={"model": MODEL, "messages": messages}, timeout=30)',
          'messages.append(r1.json()["choices"][0]["message"])',
          'messages.append({"role": "user", "content": "這是 app.py：\\ndef get_avg(nums):\\n    return sum(nums) / len(nums)"})',
          'r2 = requests.post(API, json={"model": MODEL, "messages": messages}, timeout=30)',
          'messages.append(r2.json()["choices"][0]["message"])',
          'print(messages[-1]["content"])',
        ],
        steps: [
          {
            step_label: "第 1 步：初始化 messages，寫下行為契約與第一個提問",
            phase: "host",
            active_lines: [5, 6, 7, 8],
            metrics: {
              prompt_tokens: 0,
              completion_tokens: 0,
              cumulative_tokens: 0,
              finish_reason: null,
            },
            stack_items: [
              { role: "system", preview: "你是嚴謹的 Python 除錯助手，回答用繁體中文。", status: "new" },
              { role: "user", preview: "跑測試出現 ZeroDivisionError，幫我看看原因。", status: "new" },
            ],
            console_output: null,
            explanation:
              "控制權完全在你的程式裡。messages 是一個純粹的本機 list，此刻只有兩則：一則是你寫給模型看的行為契約（system），一則是使用者的第一個提問（user）。還沒有任何東西離開你的機器，也沒有任何 token 被計費。請注意陣列的順序——它就是對話的時間軸，之後每一輪都會原封不動地保留這個順序。",
            wire_view: {
              direction: "Host 本機組裝（尚未送出 HTTP）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "system",
                    content: "你是嚴謹的 Python 除錯助手，回答用繁體中文。",
                  },
                  { role: "user", content: "跑測試出現 ZeroDivisionError，幫我看看原因。" },
                ],
                temperature: 0.2,
                stream: false,
              },
              annotations: {
                model: "要使用的模型名稱。換模型不會改變無狀態特性。",
                messages: "整段對話歷史。這次請求裡的每一則訊息，就是模型能看到的全部記憶。",
                "messages[0]": "第 1 條：system。行為契約，每一輪都會被重送。",
                "messages[1]": "第 2 條：user(1)。第一個提問。此刻模型手上沒有你的程式碼。",
                role: "誰說的。system / user / assistant / tool 四選一。",
                content: "該角色說的內容。",
                temperature: "抽樣隨機性。0 最穩定；除錯與抽取任務通常設 0～0.2。",
                stream: "是否串流回應。false 是一次回傳完整 JSON。",
              },
            },
          },
          {
            step_label: "第 2 步：第一次 POST，messages 整包送出",
            phase: "request",
            active_lines: [9],
            metrics: {
              prompt_tokens: 65,
              completion_tokens: 0,
              cumulative_tokens: 65,
              finish_reason: null,
            },
            stack_items: [
              { role: "system", preview: "你是嚴謹的 Python 除錯助手，回答用繁體中文。", status: "normal" },
              { role: "user", preview: "跑測試出現 ZeroDivisionError，幫我看看原因。", status: "normal" },
            ],
            console_output:
              "[Host] POST /v1/chat/completions\n[Host] messages = 2 items -> prompt_tokens = 65",
            explanation:
              "request 離開你的機器。整份 request body 就是上面組好的 messages——模型收到的全部上下文只有這 2 則，合計 65 個 prompt tokens。注意這裡沒有任何「session id」或「對話編號」：伺服器收到這份 body、算完就丟掉，之後不會記得它。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "system",
                    content: "你是嚴謹的 Python 除錯助手，回答用繁體中文。",
                  },
                  { role: "user", content: "跑測試出現 ZeroDivisionError，幫我看看原因。" },
                ],
                temperature: 0.2,
                stream: false,
              },
              annotations: {
                messages: "這次送出的 body 與第 1 步在本機組裝的完全相同。差別只在於它有沒有離開機器。",
                "messages[0]": "第 1 條：system。",
                "messages[1]": "第 2 條：user(1)。模型此刻完全看不到你的本機檔案。",
              },
            },
          },
          {
            step_label: "第 3 步：收到 assistant 回覆，append 回 messages",
            phase: "response",
            active_lines: [10],
            metrics: {
              prompt_tokens: 65,
              completion_tokens: 55,
              cumulative_tokens: 120,
              finish_reason: "stop",
            },
            stack_items: [
              { role: "system", preview: "你是嚴謹的 Python 除錯助手，回答用繁體中文。", status: "normal" },
              { role: "user", preview: "跑測試出現 ZeroDivisionError，幫我看看原因。", status: "normal" },
              {
                role: "assistant",
                preview: "ZeroDivisionError 代表除數為 0……請先檢查除數是否可能為 0……",
                status: "new",
              },
            ],
            console_output: null,
            explanation:
              "回應回來了，模型給的是一段聽起來合理、實際上是瞎猜的答案：它猜是「除以了 0」，並建議檢查 len(nums) == 0。它沒有犯錯——它手上真的沒有 app.py。第 10 行的 append 是全章最重要的一行：記憶從這裡開始存在於你的 list 裡。累積計費來到 120 tokens（65 輸入 + 55 輸出）。",
            wire_view: {
              direction: "Server Event / HTTP 200 OK",
              payload: {
                id: "chatcmpl-Ch1-9f3aQ2mR7xT1b",
                object: "chat.completion",
                created: 1767225600,
                model: "gpt-4o-mini",
                choices: [
                  {
                    index: 0,
                    message: {
                      role: "assistant",
                      content:
                        "ZeroDivisionError 代表除數為 0。請確認你的程式是否把某個值當成除數，或先檢查除數是否可能為 0；例如可以在運算前先加上防禦：if len(nums) == 0: return 0。",
                    },
                    finish_reason: "stop",
                  },
                ],
                usage: { prompt_tokens: 65, completion_tokens: 55, total_tokens: 120 },
              },
              annotations: {
                id: "本次回應的唯一代碼。除錯時把它連同錯誤訊息一起給客服最有用。",
                object: "物件型別。chat.completion 代表這是一則聊天回應。",
                created: "伺服器產生的 Unix 時間戳（秒）。",
                choices: "候選答案陣列。n > 1 時會有多組，本書一律 n = 1。",
                message: "模型實際回傳的訊息物件。",
                role: "回應一律是 assistant。",
                content:
                  "模型生成的文字。它猜的方向大致正確，但沒有 app.py 就無法確認除的是 len(nums) 還是別的東西。",
                finish_reason: "結束原因。stop 代表自然說完；length 代表被 max_tokens 砍斷；tool_calls 代表它要求呼叫工具。",
                usage: "本次呼叫的 token 帳單。",
                prompt_tokens: "你送進去的 token 數。下一輪會更高，因為要重貼歷史。",
                completion_tokens: "模型生出來的 token 數。",
                total_tokens: "prompt + completion 的總和。",
              },
            },
          },
          {
            step_label: "第 4 步：使用者貼上 app.py，Host 再 append 一則 user",
            phase: "host",
            active_lines: [11],
            metrics: {
              prompt_tokens: 0,
              completion_tokens: 0,
              cumulative_tokens: 120,
              finish_reason: null,
            },
            stack_items: [
              { role: "system", preview: "你是嚴謹的 Python 除錯助手，回答用繁體中文。", status: "normal" },
              { role: "user", preview: "跑測試出現 ZeroDivisionError，幫我看看原因。", status: "normal" },
              {
                role: "assistant",
                preview: "ZeroDivisionError 代表除數為 0……請先檢查除數是否可能為 0……",
                status: "normal",
              },
              { role: "user", preview: "這是 app.py：def get_avg(nums): return sum(nums) / len(nums)", status: "new" },
            ],
            console_output: null,
            explanation:
              "此刻沒有任何網路活動，messages 卻已經變成 4 則。第 11 行把使用者的第二輪輸入（包含 app.py 的原始碼）直接 append 進去。請特別留意：模型並沒有主動要求看檔案，是使用者（或你的產品流程）主動把它塞進對話的。這個「誰決定要看什麼」的問題，到第四章會變得非常關鍵。",
            wire_view: {
              direction: "Host 本機組裝（第二輪尚未送出）",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "system",
                    content: "你是嚴謹的 Python 除錯助手，回答用繁體中文。",
                  },
                  { role: "user", content: "跑測試出現 ZeroDivisionError，幫我看看原因。" },
                  {
                    role: "assistant",
                    content:
                      "ZeroDivisionError 代表除數為 0。請確認你的程式是否把某個值當成除數，或先檢查除數是否可能為 0；例如可以在運算前先加上防禦：if len(nums) == 0: return 0。",
                  },
                  {
                    role: "user",
                    content:
                      "這是 app.py：\ndef get_avg(nums):\n    return sum(nums) / len(nums)",
                  },
                ],
                temperature: 0.2,
                stream: false,
              },
              annotations: {
                messages: "注意長度：已經 4 則了。下一個 POST 會把這 4 則全部送出去。",
                "messages[0]": "第 1 條：system。",
                "messages[1]": "第 2 條：user(1)。第一個提問。",
                "messages[2]": "第 3 條：assistant(1)。上一輪的回答——即使猜得不完全對，也必須照樣回送。",
                "messages[3]": "第 4 條：user(2)。這一輪新貼的程式碼，模型終於看得到除式。",
              },
            },
          },
          {
            step_label: "第 5 步（關鍵）：第二次 POST，前 3 則被重傳、第 4 則是新增",
            phase: "request",
            active_lines: [12],
            metrics: {
              prompt_tokens: 185,
              completion_tokens: 0,
              cumulative_tokens: 305,
              finish_reason: null,
            },
            stack_items: [
              { role: "system", preview: "你是嚴謹的 Python 除錯助手，回答用繁體中文。", status: "resent" },
              { role: "user", preview: "跑測試出現 ZeroDivisionError，幫我看看原因。", status: "resent" },
              {
                role: "assistant",
                preview: "ZeroDivisionError 代表除數為 0……請先檢查除數是否可能為 0……",
                status: "resent",
              },
              { role: "user", preview: "這是 app.py：def get_avg(nums): return sum(nums) / len(nums)", status: "new" },
            ],
            console_output:
              "[Host] POST /v1/chat/completions\n[Host] messages = 4 items -> prompt_tokens = 185\n[Host] 其中 120 tokens 是重傳的舊歷史",
            explanation:
              "這是整章的核心一步。request body 有 4 則訊息，但只有 4 則裡的第 4 則帶來新資訊。前 3 則被標成「重傳」——它們必須被再送一次，因為伺服器沒有任何記憶可以代替這次重送。prompt_tokens 從 65 跳到 185，多出來的 120 個 token 完全是重複內容的成本。累積計費來到 305。",
            wire_view: {
              direction: "Client Event / POST /v1/chat/completions",
              payload: {
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "system",
                    content: "你是嚴謹的 Python 除錯助手，回答用繁體中文。",
                  },
                  { role: "user", content: "跑測試出現 ZeroDivisionError，幫我看看原因。" },
                  {
                    role: "assistant",
                    content:
                      "ZeroDivisionError 代表除數為 0。請確認你的程式是否把某個值當成除數，或先檢查除數是否可能為 0；例如可以在運算前先加上防禦：if len(nums) == 0: return 0。",
                  },
                  {
                    role: "user",
                    content:
                      "這是 app.py：\ndef get_avg(nums):\n    return sum(nums) / len(nums)",
                  },
                ],
                temperature: 0.2,
                stream: false,
              },
              annotations: {
                messages:
                  "關鍵：4 則訊息，第 1～3 則與上一次 POST 的內容完全相同。這就是「重傳」的具體樣貌。",
                "messages[0]": "第 1 條：system（重傳）。",
                "messages[1]": "第 2 條：user(1)（重傳）。",
                "messages[2]": "第 3 條：assistant(1)（重傳）。模型必須看見自己上一輪說過什麼。",
                "messages[3]": "第 4 條：user(2)（新增）。這 2 行程式碼是本輪唯一的新資訊。",
                prompt_tokens:
                  "185 = 65 + 120。多出的 120 個 token 買到的不是新知識，而是「模型這次能接續上下文」這件事。",
              },
            },
          },
          {
            step_label: "第 6 步：收到精準修正，append 第二則 assistant",
            phase: "response",
            active_lines: [13],
            metrics: {
              prompt_tokens: 185,
              completion_tokens: 70,
              cumulative_tokens: 375,
              finish_reason: "stop",
            },
            stack_items: [
              { role: "system", preview: "你是嚴謹的 Python 除錯助手，回答用繁體中文。", status: "normal" },
              { role: "user", preview: "跑測試出現 ZeroDivisionError，幫我看看原因。", status: "normal" },
              {
                role: "assistant",
                preview: "ZeroDivisionError 代表除數為 0……請先檢查除數是否可能為 0……",
                status: "normal",
              },
              { role: "user", preview: "這是 app.py：def get_avg(nums): return sum(nums) / len(nums)", status: "normal" },
              {
                role: "assistant",
                preview: "找到原因了：nums 為空清單時 len(nums) 為 0……if not nums: return 0",
                status: "new",
              },
            ],
            console_output: null,
            explanation:
              "這次答案對了：它明確指出 `nums` 為空清單時 `len(nums)` 為 0，並給出 `if not nums: return 0`。和第 3 步的答案相比，唯一變的是模型的輸入裡多了一份程式碼。模型的能力沒有變，改變的是你的 Host 端餵給它的上下文。累積計費 375 tokens。",
            wire_view: {
              direction: "Server Event / HTTP 200 OK",
              payload: {
                id: "chatcmpl-Ch1-b7Y5nE8vC3zD6g",
                object: "chat.completion",
                created: 1767225700,
                model: "gpt-4o-mini",
                choices: [
                  {
                    index: 0,
                    message: {
                      role: "assistant",
                      content:
                        "找到原因了：`return sum(nums) / len(nums)` 當 `nums` 是空清單時，`len(nums)` 會是 0，因此拋出 ZeroDivisionError。\n\n修正方式：\ndef get_avg(nums):\n    if not nums:\n        return 0\n    return sum(nums) / len(nums)",
                    },
                    finish_reason: "stop",
                  },
                ],
                usage: { prompt_tokens: 185, completion_tokens: 70, total_tokens: 255 },
              },
              annotations: {
                content:
                  "這次它講的是 `nums` 為空，而不是上一輪猜的 `len(nums) == 0`——差別只在於它終於看得到程式碼了。",
                finish_reason: "stop：自然說完，沒有被截斷，也沒有要求呼叫工具。",
                usage: "prompt_tokens 是 185，比第 2 步的 65 多 120。那 120 個 token 買到的不是新資訊，而是重貼舊對話的錢。",
              },
            },
          },
          {
            step_label: "第 7 步：Host 印出最終答案並結算成本",
            phase: "done",
            active_lines: [14],
            metrics: {
              prompt_tokens: 0,
              completion_tokens: 0,
              cumulative_tokens: 375,
              finish_reason: "stop",
            },
            stack_items: [
              { role: "system", preview: "你是嚴謹的 Python 除錯助手，回答用繁體中文。", status: "normal" },
              { role: "user", preview: "跑測試出現 ZeroDivisionError，幫我看看原因。", status: "normal" },
              {
                role: "assistant",
                preview: "ZeroDivisionError 代表除數為 0……請先檢查除數是否可能為 0……",
                status: "normal",
              },
              { role: "user", preview: "這是 app.py：def get_avg(nums): return sum(nums) / len(nums)", status: "normal" },
              {
                role: "assistant",
                preview: "找到原因了：nums 為空清單時 len(nums) 為 0……if not nums: return 0",
                status: "normal",
              },
            ],
            console_output:
              "[Host] 第 2 次回應已收到，messages 共 5 則\n[Host] >>> messages[-1][\"content\"]\n找到原因了：nums 為空清單時 len(nums) 為 0，因此拋出 ZeroDivisionError。\n[Host] 成本結算：呼叫 2 次，累計 375 tokens\n[Host] 若使用者一開始就貼上程式碼：只需 120 tokens（省了 68%）",
            explanation:
              "流程結束，messages 停在 5 則。請把最後這行帳單和第 1 輪的 120 tokens 放在一起看：同一個問題、同一個模型，兩輪對話花了 375 tokens，一次到位只要 120。多出來的 255 個 token 不是模型變聰明，而是你為了「讓它接得上話」付出的重傳成本。這個取捨，下一章會換成另一種形式繼續出現——這次不是重傳，而是格式。",
            wire_view: {
              direction: "Host 本機結算（累計 Token 帳本）",
              payload: {
                model: "gpt-4o-mini",
                calls: [
                  { call: 1, prompt_tokens: 65, completion_tokens: 55, total_tokens: 120 },
                  { call: 2, prompt_tokens: 185, completion_tokens: 70, total_tokens: 255 },
                ],
                cumulative_tokens: 375,
                single_turn_cost: 120,
              },
              annotations: {
                calls: "每次 HTTP 呼叫的用量明細。注意第 2 次的 prompt_tokens 是第 1 次的近三倍。",
                "calls[0]": "第 1 次呼叫：2 則訊息，prompt 65。",
                "calls[1]": "第 2 次呼叫：4 則訊息，prompt 185，其中 120 是重傳。",
                cumulative_tokens: "整場對話的累計計費 tokens。",
                single_turn_cost: "如果使用者一開始就貼上程式碼，只需要 120 tokens。",
              },
            },
          },
        ],
      },
    ],
  },
};

export default { meta, blocks, debuggers };
