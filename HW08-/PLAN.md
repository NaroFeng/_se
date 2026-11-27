# PLAN.md - Phase 1: Core PWA Engine + Ch 1 & Ch 2

## 1. Scope & Non-Goals
- **IN SCOPE (Phase 1)**:
  - Complete PWA shell (`index.html`, `manifest.json`, `sw.js`, PNG icons).
  - Interactive Book UI (chapter switcher, concise prose section, embedded trace player, dual-view inspector, Token/Context meter).
  - Virtual Project Inspector modal/drawer showing the 3 fixed files (`app.py`, `test_app.py`, `error.log`).
  - Complete prose and trace JSON for **Ch 1** and **Ch 2**.
- **OUT OF SCOPE (Defer to Phase 2)**:
  - Ch 3 (Agent Loop), Ch 4 (Context Overflow & Search), Ch 5 (LLM vs Workflow vs Agent Sandbox).
  - Real HTTP calls to external LLM APIs (strictly offline deterministic replay).

## 2. Shared Virtual Scenario (貫穿全書的極簡案例)
All chapters reference the same 3 tiny files:
1. `app.py`:
   ```python
   def get_avg(nums):
       return sum(nums) / len(nums)
   ```
2. `test_app.py`:
   ```python
   from app import get_avg
   assert get_avg([80, 90]) == 85
   assert get_avg([]) == 0  # Triggers ZeroDivisionError
   ```
3. `error.log`:
   `ZeroDivisionError: division by zero at app.py line 2`

## 3. UI Layout Specification
Vertical stack inside `<main>`:
1. **Top Bar**: Book title + Chapter selector drawer/pills + button to peek at the 3 Virtual Files.
2. **Chapter Prose Card**: Max 3 short blocks (`1. 生活直覺`, `2. 核心機制`, `3. 操作觀察重點`) — readable in under 2 minutes.
3. **Interactive Trace Stage (SVG + Controls)**:
   - 4 fixed SVG nodes arranged cleanly for mobile (2x2 grid or diamond layout): `User (使用者)`, `Host (你的程式)`, `LLM API (雲端模型)`, `Local Tool (本地工具)`.
   - Inactive nodes for a chapter appear dimmed (e.g., `Local Tool` is dimmed/disabled in Ch 1).
   - Animated packet dot moves along the SVG path from `step.from` to `step.to`, showing `packet_label`.
   - **Token / Payload Meter**: Visual progress bar showing `prompt_tokens` and `completion_tokens` growing across steps.
   - Controls: `上一步`, `播放 / 暫停`, `下一步`, `重播`, plus step progress indicator (`Step 2 / 6`).
4. **Dual-View I/O Inspector**:
   - Segmented toggle: `[ 科普白話 ]` / `[ 真實 API JSON ]` (synced globally via `localStorage`).
   - Beginner view shows: `title`, `summary`, `takeaway`, plus a compact visual list of current `messages[]` array items so users see memory accumulating.
   - Real API view shows: HTTP direction badge (`POST /v1/chat/completions` or `HTTP 200 OK`), formatted JSON payload strictly following **OpenAI Chat Completions format**, with highlighted clickable keys that display explanations from `annotations`.

## 4. Standardized Trace JSON Schema (`data/traces/ch*.json`)
Each trace file must follow this exact schema:
```json
{
  "chapter_id": "ch1",
  "active_nodes": ["user", "host", "llm"],
  "context_limit": 2000,
  "steps": [
    {
      "step_id": 1,
      "from": "user",
      "to": "host",
      "packet_label": "貼上報錯訊息",
      "token_usage": { "prompt": 0, "completion": 0 },
      "messages_snapshot": ["system", "user(1)"],
      "beginner_view": {
        "title": "...",
        "summary": "...",
        "takeaway": "..."
      },
      "real_api_view": {
        "direction": "Client Event / POST /v1/chat/completions / HTTP 200",
        "payload": {},
        "annotations": {
          "key_name": "Plain Chinese explanation of this OpenAI API field"
        }
      }
    }
  ]
}
```

## 5. Chapter Content & Exact Trace Scripts

### Ch 1: 失憶的問答機（Stateless API 與 messages 陣列）
- **Learning Goal**: Destroy the illusion that LLM "remembers" past turns. Show that every HTTP call is stateless, and multi-turn chat works only because `Host` resends the entire `messages[]` array each time, causing `prompt_tokens` to grow.
- **Required 6 Steps in `data/traces/ch1.json`**:
  1. `user -> host`: User asks "程式報 `ZeroDivisionError`，幫我修" (without attaching `app.py`).
  2. `host -> llm`: `POST /v1/chat/completions` with `messages`: `[system, user(1)]`. (`prompt: 65`)
  3. `llm -> host`: `HTTP 200` returning `role: "assistant"` guessing blindly because it cannot see local files. (`prompt: 65, completion: 55`)
  4. `user -> host`: User copies and pastes `app.py` content manually ("這是程式碼...").
  5. `host -> llm`: **Crucial Step** — `POST /v1/chat/completions` resending ALL 4 messages `[system, user(1), assistant(1), user(2)]`. Highlight in both views that `Host` had to re-ship previous history! (`prompt: 185`)
  6. `llm -> host`: `HTTP 200` returning exact fix (`if not nums: return 0`). (`prompt: 185, completion: 70`)

### Ch 2: 誰在按按鈕？（Function Calling 與控制權邊界）
- **Learning Goal**: Show that LLM still has ZERO execution permission. It outputs a structured `tool_calls` JSON request; `Host` parses it, runs `read_file` locally, and sends the file content back as `role: "tool"` with matching `tool_call_id`.
- **Required 7 Steps in `data/traces/ch2.json`**:
  1. `user -> host`: User asks "執行測試出現 `ZeroDivisionError at app.py line 2`，幫我查原因".
  2. `host -> llm`: `POST /v1/chat/completions` containing `messages` AND `tools: [{ type: "function", function: { name: "read_file", parameters: { path: string } } }]`. Annotate `tools` schema. (`prompt: 160`)
  3. `llm -> host`: **Crucial Step** — `HTTP 200` with `role: "assistant"`, `content: null`, and `tool_calls: [{ id: "call_read_01", type: "function", function: { name: "read_file", arguments: "{\"path\":\"app.py\"}" } }]`. Annotate `content: null`, `id`, and stringified `arguments`. (`prompt: 160, completion: 28`)
  4. `host -> tool`: `Host` parses JSON, executes local `read_file("app.py")`. Show clearly that LLM is idle here.
  5. `tool -> host`: Local filesystem returns the 2 lines of `app.py`.
  6. `host -> llm`: **Crucial Step** — `POST /v1/chat/completions` appending BOTH the assistant's `tool_calls` message AND `{ role: "tool", tool_call_id: "call_read_01", content: "def get_avg(nums):\n    return sum(nums) / len(nums)" }`. Annotate why `tool_call_id` must match `call_read_01`. (`prompt: 245`)
  7. `llm -> host`: `HTTP 200` returning final text explanation (`role: "assistant"`, `content: "..."`) pinpointing the empty list bug. (`prompt: 245, completion: 80`)

## 6. PWA & Verification Checklist
- `manifest.json`: `start_url: "./"`, `scope: "./"`, `display: "standalone"`, valid `icon-192.png` and `icon-512.png` (generate simple clean geometric PNG icons programmatically using Python or Node during build so no broken links exist).
- `sw.js`: Precaches all HTML, CSS, JS, JSON, and icon files using relative paths (`./index.html`, etc.).
- Verify no console errors when served via `python -m http.server 8000` and responsive layout holds at `375px` width.