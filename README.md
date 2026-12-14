# Personal Network and People Graph

A space to keep track of conversations, circles and opportunities, and find a path to a warm introduction.

The standalone edition grew out of the relationship workspace in the [Digital Brain project](https://brain.mohammed-km.in).

[Try the demo](https://people.mohammed-km.in) · [Mohammed KM Projects](https://www.mohammed-km.in/projects)

## Get started

```bash
npm install
npm run build
npm run demo
```

Open the local address printed in the terminal. Demo mode uses fictional data. Run `npm start` for your own data. The app listens on loopback and stores its data in `data/`.

Use the three equal-width tabs (Communication, Opportunities, and People) to manage conversations, roles, and contacts. On a phone, you can swipe horizontally to switch tabs, and the header stays sticky with a button to collapse all open sections at once. Import a CSV with a `name` column and optional `role` and `note` columns. Edit a person to enter the IDs of their connections. The warm-path tool finds the shortest recorded path.

Under Communication, the notes assistant uses the unified Input Engine:
- Open **History** to browse messages in full screen, and tap the trash icon twice to clear only this browser's chat while keeping CRM records intact.
- Select **Reply** on any message to quote it and continue that thread. Sending without a quote starts a fresh thread.
- Attach up to five files with the **+** button. Text files (`.txt`, `.md`, `.csv`, `.json`) are included in the prompt, while images and PDFs are attached by name and size.
- Select **Edit** on any sent message to revise it and regenerate its answer in place.
- Each sent message shows a delivery tick (sending, delivered, or not delivered). If a provider fails, select **Diagnose** to check CLI availability, API keys, Ollama, and cooldowns before tapping **Retry**.

The notes assistant uses local rules by default. With a provider or worker configured, it sends the current message, any attached text files, and the quoted thread context to that service.

Link directly to a tab with `#communication`, `#opportunities`, or `#people`. You can also use `?tab=people`.

## Providers and failover

Run `npm run setup` or copy `.env.example` to `.env`. Set `PROVIDER_ORDER`, for example `claude,codex,gemini,agy,openai,ollama`. The app tries each in order and moves on after an error. Rate-limited providers cool down before they are tried again. Cooldowns reset when the server restarts. Sign in to any CLI you choose to use (`claude`, `codex`, `gemini`, `agy`). `gemini` means the CLI; use `gemini-api` for its API. Set the corresponding API keys in `.env`, or set `OLLAMA_MODEL` and `OLLAMA_URL` for Ollama. With no provider or node configured, local rules need no key.

Notes are sent to the selected provider or remote worker. Only use services you trust with those notes. Keep `.env`, `data/` and node configuration private.

## Cloud worker

Copy `nodes.example.json` to `nodes.json` on the app machine and set `NODES_CONFIG=nodes.json` in `.env`. Give each node an HTTPS URL, a token environment-variable name, minimum free bytes and a concurrency limit. Set that token variable in the app environment or `.env`.

On the worker machine, install the project, configure `PROVIDER_ORDER` and the matching `WORKER_TOKEN`, then run `npm run worker`. `WORKER_HOST`, `WORKER_PORT` and `WORKER_CONCURRENCY` control its listener and capacity. The app checks `/health` for memory and available slots before sending a job to `/run`. Both endpoints require the bearer token. Use a private network or an HTTPS reverse proxy. The worker defaults to loopback and does not provide TLS itself. A dispatched job is not retried on another node if its result is uncertain.

## Test

```bash
npm test
```

MIT license.

## Interactive prototype, screenshots & visual flow

Try the live browser prototype (zero setup, runs in your browser): [people.mohammed-km.in](https://people.mohammed-km.in)

![Desktop preview](docs/screenshot-desktop.png)

```mermaid
flowchart LR
  A[Contacts CSV & Meeting Notes] --> B[Personal Network & People Graph]
  B --> C[Warm-Path Graph & Follow-up Prep]
  C --> D[Opportunities & Circles Tracker]
```

## Part of the Digital Brain Architecture

Start with the full system map: **[Digital Brain Architecture (brain.mohammed-km.in)](https://brain.mohammed-km.in)**

Think of the Digital Brain as the **DNA of your information**: a portable Markdown folder of memory, rules, and project context synced across your local PC and optional cloud servers, orchestrated by your coding agents (Claude Code, Codex, Gemini, Antigravity). Every repository below installs standalone on your PC in two minutes, and connects cleanly around a shared Digital Brain folder:

| Component | What it does in the system | Interactive Prototype | Open-Source Repo |
|---|---|---|---|
| **Digital Brain Architecture** | Core portable Markdown memory, routing, and dual-platform architecture | [brain.mohammed-km.in](https://brain.mohammed-km.in) | System architecture |
| **Multi-Node Agent Engine** | Routes work across local CLIs, API failover, and PC + cloud compute nodes | [engine.mohammed-km.in](https://engine.mohammed-km.in) | [mohd-km/agent-engine](https://github.com/mohd-km/agent-engine) |
| **Personal Agent Memory Hub** | Daily one-page hub for tasks, 5-type inline approvals, and multi-agent job tracking | [hub.mohammed-km.in](https://hub.mohammed-km.in) | [mohd-km/memory-hub](https://github.com/mohd-km/memory-hub) |
| **Deep Research Report Desk** | Report-first research workspace with inline SVG charts to ingest new ideas into your brain | [desk.mohammed-km.in](https://desk.mohammed-km.in) | [mohd-km/research-desk](https://github.com/mohd-km/research-desk) |
| **Software Build Pipeline** | Staged Idea -> Spec -> Approve -> Build -> Verify cockpit for software projects | [builder.mohammed-km.in](https://builder.mohammed-km.in) | [mohd-km/build-pipeline](https://github.com/mohd-km/build-pipeline) |
| **Personal Network and People Graph** **(this repo)** | Human-first personal CRM for circles, warm intro paths, meeting prep, and opportunities | [people.mohammed-km.in](https://people.mohammed-km.in) | [mohd-km/people-network](https://github.com/mohd-km/people-network) |
| **Telegram Agent Control Desk** | Mobile chat front door with allowlist auth, inline Approve/Decline buttons, and briefings | [telegram.mohammed-km.in](https://telegram.mohammed-km.in) | [mohd-km/telegram-agent](https://github.com/mohd-km/telegram-agent) |
| **Call Agent (Voice Agent Bridge)** | Three-lane PSTN phone assistant with owner, guest, and outbound lanes plus unified call + WhatsApp contact memory | [call.mohammed-km.in](https://call.mohammed-km.in) | [mohd-km/voice-agent-bridge](https://github.com/mohd-km/voice-agent-bridge) |
| **Live Voice Assistant** | Direct browser-to-ElevenLabs WebRTC orb with standing token pool prefetch, hardware AEC barge-in, and warm workers | [talk.mohammed-km.in](https://talk.mohammed-km.in) | [mohd-km/live-voice-assistant](https://github.com/mohd-km/live-voice-assistant) |
