# @sinogate/dsh-plugin

Official [DeepSeek Harness (`dsh`)](https://github.com/deepseek-ai/deepseek-harness) plugin for **SinoGate ([sinogate.ai](https://sinogate.ai))**.

> **Quick Start**: [Get your SinoGate API Key ($0.10 free welcome credit · top up from $1 via Stripe or 0%-fee USDT/USDC)](https://sinogate.ai/app/keys?utm_source=dsh) → paste into DSH **Settings → Models → SinoGate** to unlock all frontier models & 8 tools.

Adds a dedicated **SinoGate** provider card to DeepSeek Harness plus **8 multimodal / multi-model studio tools** and a **bundled native Agent Skill (`sinogate-multimodal-studio`)**:

- **One key for China's frontier LLMs**: Pre-configured with `DeepSeek-V4.1-Flash-1214`, `DeepSeek-V4.1-Flash Economy`, `DeepSeek-V4-Pro`, `Qwen4-Max`, `Qwen3.8-Max`, `Qwen3.6-Flash`, `GLM-5.4`, `Kimi-K3.1-Pro`, and `MiniMax-M3`—with native multimodal vision input enabled.
- **Direct USD billing (Stripe & 0%-fee Crypto)**: Pay via Stripe or direct on-chain **USDT / USDC from $1** (TRC20, BEP20, Polygon, Ethereum ERC20, Base), with discounts below official list rates, automatic upstream failover, and off-peak pass-through.
- **8 Built-in Agent tools (v0.3.0)**:
  - `sinogate_list_models`: Browse live SinoGate chat, image, and video models with live USD pricing & latest release notes
  - `sinogate_ask_model`: **Cross-model expert consultation & vision plug-in** — consult `qwen4-max` / `glm-5.4` / `kimi-k3.1-pro` with local `image_paths` without switching your main session model
  - `sinogate_generate_image`: Seedream 5.5 / Qwen-Image 3.0 / Wan 2.7 generation & **multi-reference editing (`image_urls`)**, with `Idempotency-Key` protection and `upstream_url` download fallback
  - `sinogate_batch_generate_images`: Run **2–8 async image jobs concurrently** via `/v1/images/jobs`, auto-save locally, and stitch a `*_grid.jpg` contact sheet for one-glance selection
  - `sinogate_generate_video`: Seedance 2.0–2.6 & Wan 3.0 text-to-video, image-to-video, reference-video editing, and **multi-shot last-frame continuation (`from_last_frame_of`)**, auto-saving MP4 + **2×2 four-frame verification grid**
  - `sinogate_check_video_status`: **Single or comma-separated multi-ID parallel polling** with automatic MP4 download & 2×2 grid generation
  - `sinogate_get_balance`: Inspect live available balance, voucher balance, and current API key spend/cap
  - `sinogate_compare_models`: Run side-by-side latency, token usage, and output comparisons across 2–4 frontier LLMs (supports `system` and local `file_path`)
- **Bundled Native Agent Skill**: Ships `.dsh/skills/sinogate-multimodal-studio/SKILL.md` out of the box with model-selection heuristics, multi-shot chaining, and contact-sheet QA practices.

## Quick Install

```bash
dsh plugin --profile web add @sinogate/dsh-plugin
```

Or add the official SinoGate plugin index in DSH (**Plugins → Discover → Add Index Source**):

```text
https://sinogate.ai/dsh/index.json
```

## Setup API Key

1. Create an API key at [sinogate.ai/app/keys](https://sinogate.ai/app/keys?utm_source=dsh) (includes `$0.10` welcome credit; top up from `$1` via USDT/USDC or Stripe).
2. Open **Settings → Models → SinoGate** in DeepSeek Harness, paste your `sk-sg-...` key, and click **Save** (or set `SINOGATE_API_KEY` in your environment).
3. Select any SinoGate model from the model picker, or ask your DSH agent to generate/edit images, chain video shots, or consult another frontier model.

## Docs & Links

- Setup Guide: [https://sinogate.ai/docs/use-cases/deepseek-harness](https://sinogate.ai/docs/use-cases/deepseek-harness)
- Changelog: [https://sinogate.ai/docs/changelog](https://sinogate.ai/docs/changelog)
- Models & Pricing: [https://sinogate.ai/models](https://sinogate.ai/models)
- License: MIT
