# @sinogate/dsh-plugin

Official [DeepSeek Harness (`dsh`)](https://github.com/deepseek-ai/deepseek-harness) plugin for **SinoGate ([sinogate.ai](https://sinogate.ai))**.

> **Quick Start**: [Get your SinoGate API Key ($0.10 free welcome credit · top up from $1 via Stripe or 0%-fee USDT/USDC)](https://sinogate.ai/app/keys?utm_source=dsh) → paste into DSH **Settings → Models → SinoGate** to unlock all frontier models & 8 tools.

## Highlights (v0.3)

- **One key for China's frontier LLMs**: Pre-configured with `DeepSeek-V4.1-Flash-1214`, `DeepSeek-V4.1-Flash Economy`, `DeepSeek-V4-Pro`, `Qwen4-Max`, `Qwen3.8-Max`, `Qwen3.6-Flash`, `GLM-5.4`, `Kimi-K3.1-Pro`, and `MiniMax-M3`—with native multimodal vision input enabled.
- **Direct USD billing (Stripe & 0%-fee Crypto)**: Pay via Stripe or on-chain **USDT / USDC from $1** (TRC20, BEP20, Polygon, Ethereum ERC20, Base), with discounts below official list rates, automatic upstream failover, and off-peak pass-through.
- **10 Built-in Agent Tools + 4 Cloud-Synced Scenario Skills**:
  - `sinogate_get_playbook`: Fetch live server-managed workflow SOPs, recommended defaults, and brand-grouped model pricing for short-drama, e-commerce, multimodal studio, and cross-model code review
  - `sinogate_list_models`: Query live SinoGate chat, image, video, and audio models, authoritative USD pricing & latest release notes (no API key required)
  - `sinogate_ask_model`: **Cross-model expert consultation & vision plug-in** — consult `qwen4-max` / `glm-5.4` / `kimi-k3.1-pro` with local `image_paths` without switching your main session model
  - `sinogate_generate_image`: Seedream 5.5 / Qwen-Image 3.0 / Wan 2.7 generation & **multi-reference editing (`image_urls`)**, with `Idempotency-Key` protection and automatic fallback saving
  - `sinogate_batch_generate_images`: Run **2–8 async image jobs concurrently** via `/v1/images/jobs`, auto-save locally, and stitch a `*_grid.jpg` contact sheet for one-glance selection
  - `sinogate_generate_video`: Seedance 2.0–2.6 & Wan 3.0 text-to-video, image-to-video, reference-video editing, and **multi-shot last-frame continuation (`from_last_frame_of`)**, auto-saving MP4 + **2×2 four-frame verification grid**
  - `sinogate_check_video_status`: **Single or comma-separated multi-ID parallel polling** with automatic MP4 download & 2×2 grid generation
  - `sinogate_get_balance`: Inspect live available balance, voucher balance, and current API key spend/cap
  - `sinogate_compare_models`: Run side-by-side latency, token usage, and output comparisons across 2–4 frontier LLMs (supports `system` and local `file_path`)
  - **Bundled Native Agent Skill (`sinogate-multimodal-studio`)**: Equips agents out of the box with model-selection heuristics, multi-shot chaining, and contact-sheet QA practices.

## Setup API Key

1. Create an API key at [sinogate.ai/app/keys](https://sinogate.ai/app/keys?utm_source=dsh) (includes `$0.10` welcome credit; top up from `$1` via USDT/USDC or Stripe).
2. Open **Settings → Models → SinoGate** in DeepSeek Harness, paste your `sk-sg-...` key, and click **Save** (or set `SINOGATE_API_KEY`).
3. Pick any SinoGate model or try a prompt right away:
   - **Cross-model vision**: "Without switching models, ask `qwen4-max` via `sinogate_ask_model` to inspect this local screenshot and suggest layout fixes."
   - **Batch image generation**: "Use `sinogate_batch_generate_images` to generate 4 seasonal variations in parallel and stitch a contact sheet."
   - **Multi-shot continuation**: "Extend the previous local MP4 clip into a 4s follow-up shot using `from_last_frame_of` and inspect the 2×2 grid."

## Installation

- **DSH Desktop (Recommended)**: Open **Plugins** on the left sidebar → click **+ Add Plugin** → enter `@sinogate/dsh-plugin` and install.
- **DSH CLI (Optional)**:

```bash
dsh plugin add @sinogate/dsh-plugin
```

## Docs & Links

- Setup Guide: [https://sinogate.ai/docs/use-cases/deepseek-harness](https://sinogate.ai/docs/use-cases/deepseek-harness)
- Changelog: [https://sinogate.ai/docs/changelog](https://sinogate.ai/docs/changelog)
- Models & Pricing: [https://sinogate.ai/models](https://sinogate.ai/models)
- License: MIT
