/**
 * 書的章節資料（純資料層）。
 * 新增一章只需要：在此檔案新增一個 entry + 在 data/traces/ 放一個同名 JSON。
 * 引擎（js/player.js、js/inspector.js）不會讀取本檔的任何版面文字以外內容。
 */

export const CHAPTERS = [
  {
    id: "ch1",
    number: 1,
    title: "失憶的問答機",
    subtitle: "Stateless API 與 messages 陣列",
    lead: "用 6 個封包拆穿「AI 有記憶」的錯覺。",
    trace: "./data/traces/ch1.json",
    prose: [
      {
        heading: "1. 生活直覺",
        body: [
          "你跟它聊了十分鐘，問它記得剛才說了什麼，它都答得出來——但它其實什麼都不記得。你每次提問，它看到的都是一張全新的白紙。",
          "人類的「記得」來自你的腦子；AI 的「記得」來自你的程式幫它把舊對話重貼一次。這一點搞錯，後面的 token 成本與延遲就全都算錯了。"
        ]
      },
      {
        heading: "2. 核心機制",
        body: [
          "Chat Completions API 是無狀態（stateless）的：一次 HTTP 請求 = 一次獨立對話，伺服器不會替你保留任何東西。",
          "「記憶」其實存在你的 Host（你的程式）端，存成一個 messages 陣列。每一輪要送出時，Host 把 system 加上所有問答全部重新打包成一個 POST 再丟出去。代價是：聊得越久，prompt_tokens 越大、越慢、越貴。"
        ]
      },
      {
        heading: "3. 操作觀察重點",
        body: [
          "看第 5 步：messages 從 2 條變成 4 條，prompt_tokens 從 65 跳到 185——多出來的那一大段完全是在重貼舊對話。",
          "第 1 步只貼了錯誤訊息、第 4 步才貼程式碼，所以模型在第 3 步只能瞎猜。把同一份 payload 重送一次，答案一模一樣：它沒有記憶，只有上下文。"
        ]
      }
    ]
  },
  {
    id: "ch2",
    number: 2,
    title: "誰在按按鈕？",
    subtitle: "Function Calling 與控制權邊界",
    lead: "用 7 個封包拆解：真正動手的是你的程式，不是模型。",
    trace: "./data/traces/ch2.json",
    prose: [
      {
        heading: "1. 生活直覺",
        body: [
          "你跟朋友說「幫我看一下這張照片」，朋友會自己伸手去拿——那叫「執行」。",
          "你對語言模型說「幫我看一下這張照片」，它只能回你一段文字：「我看不到，請提供照片。」它沒有手。"
        ]
      },
      {
        heading: "2. 核心機制",
        body: [
          "Function Calling 把「你想要用什麼工具」變成一段結構化 JSON（tool_calls）交給你的 Host。Host 解析 JSON、自己去讀檔、自己執行，再把結果以 role: \"tool\" 的訊息塞回 messages 送回去。",
          "真正動手的是 Host，LLM 只負責決定「要動哪隻手」。而且 tool_call_id 必須完全對得上，模型才知道哪一段結果對應哪一個請求。"
        ]
      },
      {
        heading: "3. 操作觀察重點",
        body: [
          "第 3 步的 content 是 null——模型沒有回答任何文字，它只交出一張「工具請示單」。第 4、5 步整段沒有任何 HTTP 請求，LLM 完全閒置，只有你的程式在動。",
          "第 6 步 Host 把「請示單」與「執行結果」一起送回去，prompt_tokens 從 160 升到 245。整個流程是 Host 在跑迴圈，LLM 只是迴圈裡的一個函式呼叫。"
        ]
      }
    ]
  }
];

export default CHAPTERS;
