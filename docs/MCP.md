# Mascodex MCP server

The Model Context Protocol (MCP) is an open standard that lets AI assistants call external tools. With the Mascodex MCP server,
Claude, ChatGPT, Cursor or VS Code can search 1,027,643 mascots and characters for you.

- Endpoint: `https://mascodex-api.shy-truth-5cb7.workers.dev/mcp`
- Transport: Streamable HTTP (JSON-RPC 2.0 over `POST`, JSON responses, stateless; no server-sent events)
- Protocol versions: `2025-11-25`, `2025-06-18`, `2025-03-26`, `2024-11-05`
- Key: your **personal key** `mxk_...`: create an account, buy credits (**€5 = 2,000 requests**) and create the key at
  https://mascodex-api.shy-truth-5cb7.workers.dev/account (pricing: https://mascodex-api.shy-truth-5cb7.workers.dev/pricing). Each `tools/call` uses one request;
  `initialize` and `tools/list` are free. During the launch the public key `ILOVEMASCOT` still works; it stops when paid access is switched on.
  Without a valid key the server answers `401`, without credits `402` (JSON-RPC error `-32002` with the pricing link).
- Server version: `serverInfo.version` in the `initialize` answer is the Mascodex release (`vYYYY.MM.DD.N`, see the [CHANGELOG](../CHANGELOG.md)).
- Fair use: 120 requests per minute per IP (HTTP 429 with `Retry-After` above), see [Limits](API.md#limits).

See also the [REST API documentation](API.md) and the live API page: https://mascodex-api.shy-truth-5cb7.workers.dev/api/ (REST under `/v1` on the same host)

## Authentication

Send the key in one of these forms:

| Form | Example |
|---|---|
| Header | `X-Mascodex-Key: mxk_your_key` |
| Bearer token | `Authorization: Bearer mxk_your_key` |
| URL | `https://mascodex-api.shy-truth-5cb7.workers.dev/mcp?key=mxk_your_key` |

Use the URL form for clients that only accept a URL (Claude Desktop and claude.ai custom connectors, ChatGPT connectors).

## Setup

### Claude Code

```bash
claude mcp add --transport http mascodex https://mascodex-api.shy-truth-5cb7.workers.dev/mcp --header "X-Mascodex-Key: mxk_your_key"
claude mcp list   # should show: mascodex ... Connected
```

### Claude Desktop and claude.ai

Settings, Connectors, Add custom connector. Name: `Mascodex`. URL:

```
https://mascodex-api.shy-truth-5cb7.workers.dev/mcp?key=mxk_your_key
```

### ChatGPT

Settings, Apps and Connectors, Advanced settings: turn on developer mode. Then create a connector:
name `Mascodex`, MCP server URL `https://mascodex-api.shy-truth-5cb7.workers.dev/mcp?key=mxk_your_key`, authentication: none (the key is in the URL).

### Cursor

`~/.cursor/mcp.json` (all projects) or `.cursor/mcp.json` (one project):

```json
{
  "mcpServers": {
    "mascodex": {
      "url": "https://mascodex-api.shy-truth-5cb7.workers.dev/mcp",
      "headers": { "X-Mascodex-Key": "mxk_your_key" }
    }
  }
}
```

### VS Code (GitHub Copilot agent mode)

`.vscode/mcp.json`:

```json
{
  "servers": {
    "mascodex": {
      "type": "http",
      "url": "https://mascodex-api.shy-truth-5cb7.workers.dev/mcp",
      "headers": { "X-Mascodex-Key": "mxk_your_key" }
    }
  }
}
```

### Any client (curl)

```bash
curl -s https://mascodex-api.shy-truth-5cb7.workers.dev/mcp \
  -H "X-Mascodex-Key: mxk_your_key" -H "content-type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Supported methods: `initialize`, `ping`, `tools/list`, `tools/call` (plus empty `resources/list` and `prompts/list`).
Notifications such as `notifications/initialized` get `202 Accepted`.

## Tools

Same host as the REST API: one entry point for the whole catalogue. The tools return the same standard cards as `/v1` and the
pages `/e/{id}` (schema [mascodex-entry/2](SCHEMA.md)): the JSON is in `structuredContent` and, as text, in `content`.
Every card has its public id `MASCODEX_0000001` in `id`, the former `mx_` id in `legacy_id`, and its page in `url`.

| Tool | Arguments | Returns (same as) |
|---|---|---|
| `search_characters` | `query` (2+ characters, or an id), `page`, `collection`, `type` | `GET /v1/search` (compact cards) |
| `get_entry` | `id` (`MASCODEX_0000001`; old `mx_` ids accepted). The card has `available_for_purchase` (0/1) and, when it is 1, `purchase` (shops selling it as a mascot costume) and `mascot_product` | `GET /v1/entries/{id}` |
| `get_character` | same as `get_entry` (kept for existing clients) | `GET /v1/entries/{id}` |
| `list_entries` | `collection`, `series` (needs `collection`), `type`, `page` | `GET /v1/entries` |
| `list_collections` | none | `GET /v1/collections` |
| `get_collection` | `slug`, `page` | `GET /v1/collections/{slug}` |
| `get_schema` | none | `GET /v1/schema` |
| `suggest_source` | `type`, `url`, `name`, `message` | sends a suggestion |
| `get_mascot_quote_link` | `language` | `GET /v1/quote` |

Example call:

```bash
curl -s https://mascodex-api.shy-truth-5cb7.workers.dev/mcp -H "X-Mascodex-Key: mxk_your_key" -H "content-type: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_characters","arguments":{"query":"kumamon"}}}'
```

### suggest_source

Suggest a collection, website or GitHub repository to add. Sends a message to the Mascodex team (30 suggestions a day at most).

```json
{"type": "object", "properties": {"type": {"type": "string", "enum": ["collection", "website", "GitHub repo"]}, "url": {"type": "string"}, "name": {"type": "string"}, "message": {"type": "string"}}, "required": ["type", "url", "name"]}
```

Output: `Thank you, the suggestion has been sent to the Mascodex team.`

### get_mascot_quote_link

Link to request a free quote for a custom, original mascot costume made to order, from the sponsor shop that fits the language.

```json
{"type": "object", "properties": {"language": {"type": "string", "description": "BCP 47 tag, e.g. en-US, fr-FR, en-GB, fr-CA"}}}
```

Example: `{"language": "en-GB"}`

```
{
 "shop": "SPOTSOUND.CO.UK",
 "quote_url": "https://www.spotsound.co.uk/form/quote-spotsoundcouk-g1.html?utm_source=mascodex&utm_medium=mcp&utm_campaign=sponsor",
 "note": "Free quote for your own original mascot costume, made to order from your brand, logo or sketch."
}
```

## Errors

| Case | Response |
|---|---|
| Missing or wrong key | HTTP 401, JSON-RPC error `-32001` with a message pointing to this page |
| Invalid JSON | HTTP 400, error `-32700` (Parse error) |
| Unknown method | error `-32601` |
| Unknown tool | error `-32602` |
| Bad tool input (unknown id, short query…) | normal result with `isError: true` and a message |

## Troubleshooting

- **401 Unauthorized**: the key is missing, unknown or revoked. **402**: no credits left, buy a pack in your account.
  For a missing key: Add the `X-Mascodex-Key` header, or use the URL with `?key=mxk_your_key`.
- **The client asks for OAuth or a login**: use the URL with `?key=mxk_your_key`; the server has no OAuth.
- **SSE or `GET` errors**: the server only answers `POST` with JSON (Streamable HTTP without streaming). Clients that only
  support the old SSE transport cannot connect; update the client.
- **No results**: search works on names only, with words of 2 characters or more. Try a shorter part of the name, or browse with
  `get_collection`.
- **Images do not load**: images are links to their original sites, which may block or remove them.

Usage is counted per key and per day. The source code of the server is in [`mcp-server/`](../mcp-server/).
