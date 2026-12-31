# Mascodex server (Cloudflare Worker)

One Worker serves the online gallery, the read-only REST API, the remote MCP server and the suggestion form.

- `build_worker.py`: builds `public/` from the repository (gallery, API docs, suggestion page, data split into small JSON and TSV files).
- `mxschema.py`: the shared normaliser and validator (standard card, schema mascodex-entry/2).
- `mxids.py`: the public ids MASCODEX_0000001... (registry: given once, never changed or reused).
- `src/index.js`: the Worker, single entry point. Routes: `/v1/*` (REST), `/e/`, `/c/`, `/t/`, `/collections`, `/search` (HTML pages), `/api/*` (deprecated old format), `/mcp` (MCP, Streamable HTTP, JSON-RPC 2.0, stateless), `/api/suggest` (form relay), everything else from static assets.
- `wrangler.toml`: configuration template (no account id, no secret).

Deploy your own copy:

```bash
python3 build_worker.py ..          # needs Pillow, writes public/ (about 4,000 files, a fixed number whatever the number of entries)
npx wrangler kv namespace create MASCODEX_KV   # optional, then uncomment the KV block in wrangler.toml
npx wrangler secret put SUGGEST_KEY             # optional, shared secret of your suggestion endpoint
npx wrangler deploy
```

Access keys: `ILOVEMASCOT` is built in and public. Add personal keys with the `MASCODEX_KEYS` variable or in KV
(`wrangler kv key put --binding MASCODEX_KV "key:MYKEY" "label"`). With KV, usage is counted per key and per day
(`usage:YYYY-MM-DD:KEY`). The REST API works without a key; the MCP endpoint requires one.
