<div align="center">
  <img src="https://github.com/user-attachments/assets/2a01f4f4-6a15-4978-b01a-44b0a3c2c935" width="144" alt="Neighborly.EXE Logo" />
  <h1>Neighborly.EXE</h1>
  <p><strong>AI characters with lives of their own</strong></p>
  <p>A local-first, visual novel / Galgame-inspired AI companion app with native ComfyUI &amp; NovelAI image generation, shared memory, emotions, schedules, social feeds, and a playable 3D town.</p>
  <p>
    <a href="https://github.com/icecranberry/ai-visual-novel-comfyui/releases"><img src="https://img.shields.io/badge/Download-Windows_Package-e9826e?style=for-the-badge" alt="Download the Windows release package" /></a>
  </p>
  <p>
    <a href="#features">Features</a>
    · <a href="#quick-start">Quick Start</a>
    · <a href="#screenshots">Screenshots</a>
    · <a href="#development">Development</a>
    · <a href="./README_ZH.md">中文</a>
    · <a href="https://github.com/icecranberry/galgame-with-comfyUI">Chinese Edition (邻舍.EXE)</a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/License-MIT-786b63" alt="License: MIT" />
    <img src="https://img.shields.io/badge/Client-Web_%7C_Android-e9826e" alt="Client: Web / Android" />
    <img src="https://img.shields.io/badge/Images-ComfyUI_%7C_NovelAI-c3a477" alt="Images: ComfyUI / NovelAI" />
    <img src="https://img.shields.io/badge/Languages-7_Locales-5b8c7a" alt="Languages: 7 Locales" />
    <a href="https://www.paypal.com/ncp/payment/KYCYK85WHQ73U"><img src="https://img.shields.io/badge/Sponsor-PayPal-00457C?logo=paypal&logoColor=white" alt="Sponsor via PayPal" /></a>
  </p>
</div>

## About

**Neighborly.EXE** (international edition of [**邻舍.EXE**](https://github.com/icecranberry/galgame-with-comfyUI)) is a local-first AI character companion inspired by visual novels (Galgame). Create characters and worlds whose conversations, memories, emotions, daily schedules, social posts, and generated images evolve together in one living town.

Ordinary AI chatbots simply wait to answer prompts. Neighborly.EXE is built so characters feel like people living their own lives—what you talk about in chat can become a photo they post on their social feed, a letter they send you, or a memory that shapes your next encounter in town.

## Features

| Feature | Experience |
| --- | --- |
| **Character Companionship** | Private and group chats, relationships, emotions, and affinity—powered by recent context, rolling summaries, and long-term semantic memory. |
| **Daily Life** | Proactive messages, daily schedules, social feeds (Moments), letters, gifts, and inventory so characters stay active beyond direct chat. |
| **3D Town & Adventures** | Explore a 3D town, talk to residents on the map, accept invitations, and advance stories or building services through choices; includes coins, gifting, and trading. |
| **Native Image Generation** | Automatically generate scene illustrations and portraits from conversations and character appearances via **ComfyUI** or **NovelAI**, complete with a gallery and upscaling tools. |
| **Customization & Multi-Device** | Custom personas, world settings, lorebooks, mods, and model profiles; warm & dark themes with time-based switching; browser and Android WebView support. |
| **Multi-Language Support** | Internationalized UI and prompt pipelines supporting 7 locales. |

Chats, characters, and generated images are stored locally. When using cloud LLMs, image providers, embedding services, or rerankers, only the data required for those configured requests is sent to the respective providers.

## Quick Start

### Windows Release Package

1. Download and extract `Neighborly.EXE-vX.Y.Z.zip` from [Releases](https://github.com/icecranberry/ai-visual-novel-comfyui/releases), then run `Neighborly.exe`.
2. Click **Start** on the launcher's home page. Your browser will open automatically.
3. Open **Settings** in the web UI to configure your LLM API endpoint, key, and model (OpenAI-compatible endpoints are supported).
4. Configure image generation as needed:
   - **ComfyUI**: default address `http://localhost:8188` (install the models and custom nodes required by your workflows).
   - **NovelAI**: enter your endpoint and API key.
5. Create or import a character in **Tavern** and start chatting.

The release package bundles portable runtimes, dependencies, and the prebuilt frontend. Keep the service running on your PC to connect from Android over LAN or via an authenticated HTTPS tunnel (see [Android guide (Chinese)](./android-shell/README.md)).

### Run from Source

The commands below use **Windows PowerShell**. Align your environment with **Node.js 22.18+ (22.x)**, **Python 3.12 (with venv)**, and **Git**.

```powershell
git clone https://github.com/icecranberry/ai-visual-novel-comfyui.git
cd ai-visual-novel-comfyui

npm --prefix agent-core install
npm --prefix web-ui install

python -m venv vector-service/venv
./vector-service/venv/Scripts/python.exe -m pip install -r vector-service/requirements.txt
./vector-service/venv/Scripts/python.exe vector-service/download_model.py

npm run dev
```

- **Frontend (Dev)**: [http://localhost:5173](http://localhost:5173)
- **Backend**: defaults to `3099`; **Vector Service**: defaults to `8765` (if a port is busy or reserved, the launcher selects an available port and logs it).
- **ComfyUI**: start separately if using local image generation.

On macOS / Linux, create the virtual environment with `python3 -m venv vector-service/venv`, activate it with `source vector-service/venv/bin/activate`, install dependencies and download the embedding model with `python`, then run `npm run dev`. Desktop `.exe` and release packaging target Windows.

## Screenshots

### Media & Social Feeds

Browse newspapers, digital publications, and social feeds to discover character updates and town news across channels.

![Media and social feeds](https://github.com/user-attachments/assets/788b4841-2237-4a33-9bdd-e07ef924a011)

### Immersive Visual Novel Chat

Chat with scene backgrounds, character portraits, changing expressions, and typewriter dialogue. Review conversation history or type a reply directly.

![Immersive visual novel chat](https://github.com/user-attachments/assets/f5e7183c-f385-4e8b-b415-f6738b05b6e5)

### Town Interactions

Meet residents on the map, catch up through dialogue, accept adventure invitations, take on work, or trade.

![Town resident interactions](https://github.com/user-attachments/assets/5cd70530-a961-4770-84c7-bcc9d9aa7a09)

### More Screens

| Private Chat | Group Chat |
| --- | --- |
| Talk one-on-one as memories, emotions, and relationships evolve. | Chat with multiple characters and watch their distinct personalities interact. |
| ![Private chat](https://github.com/user-attachments/assets/73bb4cae-c191-41a0-a0fb-26c4ec2087fa) | ![Group chat](https://github.com/user-attachments/assets/c2c92fcb-d6f1-4be6-9e96-12d18157b58f) |

| Moments | Schedule |
| --- | --- |
| Browse characters' posts and discover their daily lives beyond chat. | View each character's plans and follow their daily rhythm. |
| ![Moments](https://github.com/user-attachments/assets/3d191b4e-2353-4440-ab36-990759ced1ea) | ![Schedule](https://github.com/user-attachments/assets/71c08460-5473-4d8f-a069-7fdf76532e85) |

| Character Tavern | Character Details |
| --- | --- |
| Create or import characters to begin a new companionship story. | View and edit character personas, appearances, and other settings. |
| ![Character tavern](https://github.com/user-attachments/assets/1711b6ee-b7df-4130-a192-d61ca783eb08) | ![Character details](https://github.com/user-attachments/assets/4cd732fa-1e98-4627-af87-5f7fc3b8cddc) |

| Gallery | Adventures |
| --- | --- |
| Browse generated images and revisit scenes from conversations and daily life. | Accept invitations and advance stories and town services through choices. |
| ![Gallery](https://github.com/user-attachments/assets/6b746150-7974-43fa-b2f5-677406f23bcd) | ![Adventures](https://github.com/user-attachments/assets/c2b80641-54c7-4c08-8d1a-661f14d8da9e) |

**Mobile**

Connect through a mobile browser or the Android WebView client to keep interacting with your characters anywhere on your network.

<p align="center">
  <img src="https://github.com/user-attachments/assets/c8d86580-94a5-4822-96bf-4dc9e459f201" alt="Mobile interface" width="260" />
</p>

## Mods & Local Customizations

Start with the [Mod Developer Guide (Chinese)](./docs/mod-development.md) for the full list of extension points, constraints, and examples, or run `node agent-core/scripts/mod.mjs points image.prompt` to inspect hooks offline.

Open **Settings → Mod Manager** on the host computer to install content packs (themes, outfits, studio backgrounds, lorebooks, chat prompts), resolve field conflicts, and undo changes. Place local mods in `mods/local/` for live editing and exportable ZIP sharing.

With project dependencies installed, run `node agent-core/scripts/mod.mjs sandbox` from the repository root to test your mods in a blank, in-memory workspace. See also: [Player Guide](./docs/mods.md) · [Full-Trust Extensions](./docs/mod-extensions.md) · [QuickJS Author Tools](./docs/mod-tools.md).

## Configuration & Data

- **Settings**: Manage LLMs, image providers, and feature switches in the web UI. Values are saved to the database or `agent-core/.env`. See [`.env.example`](./agent-core/.env.example) for environment variables.
- **Workflows**: Missing bundled ComfyUI templates are restored into `workflow/` on backend startup. Install their required models and custom nodes separately in ComfyUI.
- **Backups**: Stop all services, then copy `agent-core/data/`, `agent-core/.env`, and `vector-service/chroma_data/` (along with any modified workflows or custom data paths).

## Development

| Command (repository root) | Purpose |
| --- | --- |
| `npm run dev` / `npm run stop` | Start / stop development services |
| `npm run restart-core` | Restart the backend only |
| `npm --prefix web-ui run build` | Build the frontend into `agent-core/public/` |
| `npm --prefix web-ui test` | Run frontend tests |
| `npm --prefix web-ui run lint` | Run frontend static checks |
| `npm run i18n:check` | Validate 7-locale translation keys |
| `npm run build` | Build the frontend and Windows launcher |
| `npm run apk` | Build the Android WebView client |
| `npm run release` | Package the Windows release into `release/` |

Use an in-memory database for backend tests to protect local data (PowerShell):

```powershell
$env:DB_PATH = ':memory:'
npm --prefix agent-core test
Remove-Item Env:DB_PATH
```

| Directory | Purpose |
| --- | --- |
| `web-ui/` | Vue 3 + Pinia + Vite frontend, Three.js 3D town renderer |
| `agent-core/` | Node.js + Express backend, SQLite / FTS5, LLM calls, and scheduling |
| `vector-service/` | FastAPI + ChromaDB + ONNX semantic memory retrieval |
| `launcher/` / `android-shell/` | PySide6 launcher / Android WebView client |
| `scripts/` | Development, build, and release scripts |
| `international/` | Upstream sync tools and localization workflow |

Read [AGENTS.md](./AGENTS.md) before making changes; UI updates follow [docs/design-system.md](./docs/design-system.md).

## Support

If you enjoy **Neighborly.EXE** and would like to support ongoing development:

[![Sponsor via PayPal](https://img.shields.io/badge/Sponsor-PayPal-00457C?style=for-the-badge&logo=paypal&logoColor=white)](https://www.paypal.com/ncp/payment/KYCYK85WHQ73U)

## License

MIT
