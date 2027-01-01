# Personal Network and People Graph

A project-centric relationship workspace for your pinned Personal network and focused campaigns. Every project has three rows (Messages, Calls and Contacts), grouped by company or sector, with searchable filters, reply dossiers, a three-card Pulse summary and an isolated chat.

The standalone edition grew out of the relationship workspace in the [Digital Brain Architecture](https://brain.mohammed-km.in).

[Try the live demo](https://people.mohammed-km.in) · [Mohammed KM Projects](https://www.mohammed-km.in/projects)

## Quickstart

```bash
git clone https://github.com/mohd-km/people-network.git
cd people-network
npm install
npm run build
npm run demo
```

Open the local address printed in the terminal (`http://127.0.0.1:3000`). Demo mode loads fictional sample data in `data/demo.json`. Run `npm start` for your own clean workspace in `data/crm.json`.

Run the test suite:

```bash
npm test
```

## Project-Centric Relationship Workspace

- **Pinned Personal workspace and campaign cards:** Start from an overview of your pinned `Personal` workspace plus any campaign or project cards (such as collaborators, mentors, founders, clients, or project partners). Create, edit, or delete campaign cards with custom in-app modals; the pinned `Personal` workspace stays protected.
- **Three rows per project:** Opening any project card scopes the workspace to **Messages**, **Calls** and **Contacts** (with CSV import). Switch the grouping between **All**, **Company** and **Sector**, then search or filter by company and sector. On mobile, swipe horizontally between rows.
- **Reply dossiers:** Open a dossier on any message to see who the person is, their organisation, the last contact, the last call and what was promised, before you answer. The same data is served at `GET /api/messages/:id/dossier`.
- **Pulse summary:** Three cards show replies waiting, calls ahead and organisations involved for the active project.
- **First-class scoped chats (`scopeKey`):** Every project owns an isolated chat history keyed by `scopeKey` (`personal` or `project:<slug>`). Clearing history removes only the active project's thread while keeping other projects and CRM records intact.
- **Input Engine routing:** The chat composer defaults to **Auto** and offers 2-tap opt-in overrides for **Mode** (`Fast` | `Think`) and **Node** (`Cloud` | `PC`), showing clean trigger labels (`Auto`, `Fast`, `Think`, `PC`, `Think · PC`).
- **Full chat controls:** Open full-screen **History**, **Reply** to quote a specific branch, **Edit** sent messages in place, attach up to 5 files (`.txt`, `.md`, `.csv`, `.json` included in prompts; PDFs and images attached as metadata), and run **Diagnose** before **Retry** on delivery errors.
- **Custom in-app modals:** All confirmations, forms, and notices run in accessible in-app `<dialog>` modals with zero native browser `confirm`, `alert`, or `prompt` popups.

Direct links work with `#<project-slug>/<row>` (for example `#personal/contacts`) or `?project=personal&view=messages`. The workspace API accepts `?group=company|sector`, `q`, `company` and `sector` query parameters.

## Interconnections

`people-network` runs standalone out of the box, and can be integrated with sibling tools using its local API:

| Connected Tool | Live Showcase | Open-Source Repo | How it connects to `people-network` |
|---|---|---|---|
| **Input Engine** | [input.mohammed-km.in](https://input.mohammed-km.in) | [mohd-km/input-engine](https://github.com/mohd-km/input-engine) | Shares the same composer conventions (`Auto`, `Fast` \| `Think`, `Cloud` \| `PC`), scoped `scopeKey` chat threads, quoted replies, attachments, and Diagnose-first retry. |
| **Memory Hub** | [hub.mohammed-km.in](https://hub.mohammed-km.in) | [mohd-km/memory-hub](https://github.com/mohd-km/memory-hub) | A host adapter can share selected project follow-ups with Memory Hub. |
| **Voice Agent Bridge** | [call.mohammed-km.in](https://call.mohammed-km.in) | [mohd-km/voice-agent-bridge](https://github.com/mohd-km/voice-agent-bridge) | A trusted host adapter can post selected call summaries to the project’s **Calls** API. |
| **Discord Agent** | [discord.mohammed-km.in](https://discord.mohammed-km.in) | [mohd-km/discord-agent](https://github.com/mohd-km/discord-agent) | A trusted host adapter can mirror a selected summary to a configured Discord project room. |

### How to connect them

1. **Shared data and API:** Implement a trusted adapter against People Network’s local HTTP API (`/api/projects`, `/api/projects/:id/workspace`, `/api/messages`, `/api/messages/:id/dossier`, `/api/calls`, `/api/contacts`, and `/api/chat` with `X-Chat-Scope-Key`).
2. **Shared providers and compute nodes:** Configure `PROVIDER_ORDER` and `NODES_CONFIG` for People Network’s own workers. The standalone Input Engine server uses `INPUT_ENGINE_BACKEND`.
3. **Portable local files:** Keep your workspace data inside a synced folder alongside your shared local knowledge base so every tool reads the same source of truth without vendor lock-in.

Telegram Agent is an optional standalone mobile control desk. Run it only if you want to check follow-ups or trigger notes from Telegram alongside or instead of Discord.

## Configuration

Run `npm run setup` or copy `.env.example` to `.env`. Every variable is optional in demo mode; with no provider configured, local rules answer immediately with zero API keys required.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port for the local server and API. |
| `PROVIDER_ORDER` | blank | Comma-separated failover order (for example `claude,codex,gemini,agy,openai,ollama`). |
| `LLM_CLI`, `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL` | blank | Single-provider override when not using `PROVIDER_ORDER`. |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | blank | OpenAI credentials and model override. |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | blank | Anthropic credentials and model override. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | blank | Gemini API credentials and model override. |
| `OLLAMA_MODEL`, `OLLAMA_URL` | `llama3.2`, `http://127.0.0.1:11434` | Local Ollama model and endpoint. |
| `NODES_CONFIG` | blank | Optional path to `nodes.json` for Cloud and PC remote workers. |
| `WORKER_TOKEN`, `WORKER_HOST`, `WORKER_PORT`, `WORKER_CONCURRENCY` | blank, `127.0.0.1`, `8787`, `1` | Remote worker authentication and server settings. |

## Providers and Failover

Run `npm run setup` or copy `.env.example` to `.env`. Set `PROVIDER_ORDER`, for example `claude,codex,gemini,agy,openai,ollama`. The app tries each provider in order and skips rate-limited providers until cooldown ends. Sign in to any CLI you choose (`claude`, `codex`, `gemini`, `agy`). Use `gemini-api` for the Gemini API key. With no provider or worker configured, local rules answer immediately with no API key required.

Keep `.env`, `data/`, and `nodes.json` private.

## Cloud and PC Worker

Copy `nodes.example.json` to `nodes.json` and set `NODES_CONFIG=nodes.json` in `.env`. Give each node an HTTPS URL, a token environment-variable name, minimum free bytes, and a concurrency limit. On the worker machine, configure `PROVIDER_ORDER` and the matching `WORKER_TOKEN`, then run `npm run worker`.

## Interactive Prototype and Architecture

Try the zero-setup browser showcase: [people.mohammed-km.in](https://people.mohammed-km.in)

![Desktop preview](docs/screenshot-desktop.png)

```mermaid
flowchart LR
  A[Personal & Campaign Cards] --> B[3 Rows: Messages, Calls, Contacts]
  B --> C[Group by Company or Sector + Search Filters]
  C --> D[Reply Dossier + Pulse Summary + Scoped Chat]
```

## Part of the Digital Brain Architecture

Start with the full system map: **[Digital Brain Architecture (brain.mohammed-km.in)](https://brain.mohammed-km.in)**

| Component | What it does in the system | Interactive Prototype | Open-Source Repo |
|---|---|---|---|
| **Digital Brain Architecture** | Core portable knowledge memory, routing, and dual-platform architecture | [brain.mohammed-km.in](https://brain.mohammed-km.in) | System architecture |
| **Input Engine** | Unified chat and routing composer with Auto, Fast/Think, Cloud/PC, and scoped threads | [input.mohammed-km.in](https://input.mohammed-km.in) | [mohd-km/input-engine](https://github.com/mohd-km/input-engine) |
| **Multi-Node Agent Engine** | Routes work across local CLIs, API failover, and PC + cloud compute nodes | [engine.mohammed-km.in](https://engine.mohammed-km.in) | [mohd-km/agent-engine](https://github.com/mohd-km/agent-engine) |
| **Personal Agent Memory Hub** | Daily one-page hub for tasks, 5-type inline approvals, and multi-agent job tracking | [hub.mohammed-km.in](https://hub.mohammed-km.in) | [mohd-km/memory-hub](https://github.com/mohd-km/memory-hub) |
| **Deep Research Report Desk** | Report-first research workspace with inline SVG charts to ingest new ideas into your brain | [desk.mohammed-km.in](https://desk.mohammed-km.in) | [mohd-km/research-desk](https://github.com/mohd-km/research-desk) |
| **Software Build Pipeline** | Staged Idea -> Spec -> Approve -> Build -> Verify cockpit for software projects | [builder.mohammed-km.in](https://builder.mohammed-km.in) | [mohd-km/build-pipeline](https://github.com/mohd-km/build-pipeline) |
| **Personal Network and People Graph** **(this repo)** | Project-centric relationship workspace with pinned Personal + campaigns, three rows grouped by company or sector, reply dossiers, and scoped chats | [people.mohammed-km.in](https://people.mohammed-km.in) | [mohd-km/people-network](https://github.com/mohd-km/people-network) |
| **Discord Agent** | Discord channel front door for project threads, notes, and alerts | [discord.mohammed-km.in](https://discord.mohammed-km.in) | [mohd-km/discord-agent](https://github.com/mohd-km/discord-agent) |
| **Telegram Agent Control Desk** | Optional standalone mobile chat front door with allowlist auth, inline Approve/Decline buttons, and briefings | [telegram.mohammed-km.in](https://telegram.mohammed-km.in) | [mohd-km/telegram-agent](https://github.com/mohd-km/telegram-agent) |
| **Call Agent (Voice Agent Bridge)** | Three-lane PSTN phone assistant with owner, guest, and outbound lanes plus unified contact memory | [call.mohammed-km.in](https://call.mohammed-km.in) | [mohd-km/voice-agent-bridge](https://github.com/mohd-km/voice-agent-bridge) |
| **Live Voice Assistant** | Direct browser-to-ElevenLabs WebRTC orb with standing token pool prefetch, hardware AEC barge-in, and warm workers | [talk.mohammed-km.in](https://talk.mohammed-km.in) | [mohd-km/live-voice-assistant](https://github.com/mohd-km/live-voice-assistant) |

MIT license.
