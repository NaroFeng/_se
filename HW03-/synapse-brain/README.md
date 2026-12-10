# SynapseBrain — Personal Context Compiler & Local Memory Graph

🔙 [HW3 完整中文說明與系統架構導覽](../README.md)

Single-user local knowledge-graph web app built with **FastAPI + SQLite + zero-build Vanilla ES Modules (`force-graph` v1.52.0)** and optional **Ollama** integration. It implements a three-step memory loop: store weighted nodes/edges in SQLite, compile top-weighted (or focus-pinned) nodes into an external system prompt for Gemini/Claude, and ingest ` ```brain-update ` JSON payloads back into the live graph with event-driven weight decay.

![SynapseBrain 記憶圖譜介面](../docs/screenshots/01-overview-graph.png)

---

## Directory structure

```text
synapse-brain/
├── main.py              # FastAPI server, REST/SSE endpoints, dynamic port, Ollama integration
├── database.py          # SQLite helpers (nodes/edges CRUD, event-driven decay, demo seed)
├── compiler.py          # compile_prompt + defensive brain-update parser & ingest engine
├── static/
│   ├── index.html       # Single-page UI (graph canvas + 3-tab right panel)
│   ├── app.js           # Zero-build ES module (Force-Graph rendering, roles, SSE, commands)
│   ├── style.css        # Dark theme layout & styles
│   └── force-graph.min.js # Bundled vasturiano/force-graph v1.52.0 (CDN fallback if missing)
├── tests/
│   ├── __init__.py
│   └── test_brain.py    # 38 pytest test cases (isolated via tmp_path)
├── requirements.txt
└── README.md
```

---

## Setup & run

```powershell
cd synapse-brain
python -m pip install -r requirements.txt
python main.py          # serves http://127.0.0.1:8800 (see "Dynamic port" below)
```

### Dynamic port

The server picks the first free port starting at **8800** and scanning up to
**8820** (without `SO_REUSEADDR` so Windows probes accurately), avoiding conflicts
with Ollama (`11434`), Docker, or WSL port relays. The bound port is printed on
startup and recorded in `.port`:

```powershell
python main.py
# [synapse] SynapseBrain 啟動於 http://127.0.0.1:8800  (port 記錄於 .port)

$port = Get-Content .port
Invoke-RestMethod "http://127.0.0.1:$port/api/graph"
```

Override the starting port with `$env:SYNAPSE_PORT` (e.g. `$env:SYNAPSE_PORT=9000`);
non-numeric values fall back to `8800`. Both `.port` and `synapse.db` are local runtime files.

### Optional: local LLM via Ollama

If Ollama is not running, the app stays fully usable for graph management, prompt compilation, ingest sync, and slash commands, and `/api/local-chat*` gracefully falls back to a Traditional Chinese mock reply.

```powershell
ollama serve
ollama pull llama3:8b
# $env:OLLAMA_MODEL="qwen2.5:1.5b"  # faster on CPU
```

DB file defaults to `./synapse.db` (override with `$env:SYNAPSE_DB="path\to\other.db"`).

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `SYNAPSE_PORT` | `8800` | First port to try; auto-increments up to `+20` (`8800–8820`) if busy |
| `SYNAPSE_DB` | `./synapse.db` | SQLite database file path |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama base URL |
| `OLLAMA_MODEL` | `llama3:8b` | Model tag |
| `OLLAMA_AUTOSTART` | `1` | Start `ollama serve` on boot if unreachable (`0` disables) |
| `OLLAMA_AUTOPULL` | `0` | Pull missing model in the background (`0` only logs instructions) |
| `OLLAMA_UNLOAD_AFTER_CHAT` | `0` | Unload the model from RAM (`keep_alive: 0`) after each chat |
| `OLLAMA_TEMPERATURE` | `0.3` | Sampling temperature (clamped to `0.0–2.0`) |
| `OLLAMA_SYSTEM` | Built-in zh-TW persona | Override default chat system persona |
| `CHAT_MEMORY_LIMIT` | `8` | Top-weighted nodes injected into each chat system prompt (max `20`) |
| `EXTRACT_TIMEOUT` | `180` | Seconds allowed for the post-chat memory extraction pass |
| `EXTRACT_MAX_TOKENS` | `400` | `num_predict` token cap for the extraction JSON pass |
| `EXTRACT_KEEPALIVE` | `10` | Seconds between `{"busy": "..."}` SSE frames while extraction runs |

---

## REST & SSE API

Interactive OpenAPI docs at `http://127.0.0.1:<port>/docs` (where `<port>` is recorded in `.port`).

| Method | Endpoint | Body / Query | Description |
|---|---|---|---|
| `GET` | `/` | — | Serves `static/index.html` |
| `GET` | `/api/health` | — | Service status + Ollama reachability / version / model presence |
| `GET` | `/api/graph` | — | `{ nodes, edges }` for the Force-Graph canvas |
| `POST` | `/api/nodes` | `{id, label?, category?, weight?, summary?}` | Create/update node (upsert, `201`) |
| `POST` | `/api/nodes/{node_id}/boost` | `?amount=0.5` | Increment weight (clamped `0.1–10.0`), then decay other `topic`/`skill` nodes |
| `DELETE` | `/api/nodes/{node_id}` | — | Remove node + cascade-delete adjacent edges |
| `POST` | `/api/edges` | `{source, target, relation?, strength?}` | Connect two existing nodes (`201`) |
| `POST` | `/api/seed-demo` | — | Idempotently write the 11-node / 12-edge sample graph |
| `POST` | `/api/compile-prompt` | `{focus_topic?, limit?}` | Compile external system prompt (pins focus + 1-hop neighbors) |
| `POST` | `/api/ingest` | `{text}` | Parse `brain-update` blocks / bare JSON and apply to SQLite |
| `POST` | `/api/local-chat` | `{message, remember?}` | Non-streaming proxy to Ollama `/api/generate` (mock fallback) |
| `POST` | `/api/local-chat-stream` | `{message, remember?}` | SSE token stream with `busy` keepalives and final `memory` summary |

### Automatic memory write-back & streaming frames

Both chat endpoints accept `remember` (default `true`). After the reply finishes, a second best-effort pass calls Ollama with `format: "json"` (`temperature: 0.1`, `num_predict: EXTRACT_MAX_TOKENS`) to extract memorable updates without ever breaking or discarding the user's reply.

| SSE Frame | Meaning |
|---|---|
| `{"token": "..."}` | A chunk of the reply (or offline fallback message) |
| `{"busy": "正在整理記憶…"}` | Reply finished; memory extraction still running |
| `{"done": true, "mock": false, "memory": {...}, "model": "..."}` | Final frame with write-back summary (`blocks_found`, `new_nodes`, `boosted_nodes`, `new_edges`, `decayed_nodes`, `errors` or `error`) |

Ollama errors are classified distinctly so troubleshooting advice is actionable:

| `memory.error` contains | Meaning |
|---|---|
| `（unreachable）` | Ollama isn't running or isn't reachable |
| `（timeout）` | Ollama is up but exceeded `EXTRACT_TIMEOUT` |
| `（model_missing）` | Ollama is up, but `OLLAMA_MODEL` isn't pulled (HTTP 404) |
| `（http_error）` | Other non-2xx HTTP responses from Ollama |

### Ingestion payload schema

`compiler.extract_brain_updates()` scans allowed fenced blocks (`""`, `json`, `brain-update`, `brainupdate`, `brain_update`) **and** the full response body (for Ollama `format: "json"` bare JSON or text with preamble), checks list value types, ignores unrelated code fences (e.g. ` ```python `), and deduplicates identical payloads:

```json
{
  "new_nodes": [{"id": "docker", "label": "Docker", "category": "skill", "summary": "...", "weight": 1.0}],
  "boost_nodes": ["python"],
  "new_edges": [{"source": "docker", "target": "python", "relation": "relates_to"}]
}
```

When nothing parses, the server prints the raw model output (`_dump_raw`) to the terminal for diagnostics.

---

## Verification

```powershell
python -m pytest -v
```

Latest verified result: **38 passed, 0 failed** (see screenshot below). All tests run against isolated `tmp_path` SQLite databases and mocked HTTP clients without mutating `synapse.db`.

![Pytest 38/38 passed](../docs/screenshots/06-test-results.png)

Smoke-test a running server without hardcoding the port:

```powershell
$port = Get-Content .port
curl.exe "http://127.0.0.1:$port/api/graph"
curl.exe -X POST "http://127.0.0.1:$port/api/compile-prompt" -H "Content-Type: application/json" -d '{"limit": 3}'
```

---

## Design notes

- **Zero-build frontend**: Native ES modules + locally bundled `static/force-graph.min.js` (`vasturiano/force-graph` v1.52.0, with unpkg CDN fallback). Talks to relative `/api/...` paths so dynamic ports require zero frontend changes.
- **Categories & clamping**: `topic | skill | persona | rule` (other strings default to `topic`); weights are clamped to `[0.1, 10.0]`.
- **Event-driven decay**: Whenever a node is boosted (via `/api/nodes/{id}/boost` or `/api/ingest`), every other `topic` / `skill` node has its weight multiplied by `0.98` (floored at `0.1`). `persona` and `rule` nodes never decay. One decay pass runs per ingest batch (`compiler.apply_ingest(..., decay_fn=...)`).
- **Local model speed**: On CPU with `llama3:8b`, a chat turn + extraction pass can take 1–3 minutes each; switch to a smaller model (e.g. `$env:OLLAMA_MODEL="qwen2.5:1.5b"`) for faster turnaround.
