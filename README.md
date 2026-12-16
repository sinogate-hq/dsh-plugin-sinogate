# @sinogate/dsh-plugin

Official [DeepSeek Harness (`dsh`)](https://github.com/deepseek-ai/deepseek-harness) plugin for **SinoGate ([sinogate.ai](https://sinogate.ai))**.

Adds a dedicated **SinoGate** provider card to DeepSeek Harness plus built-in image/video generation, live balance & model comparison tools:

- **One key for China's frontier LLMs**: Pre-configured with `DeepSeek-V4.1-Flash`, `DeepSeek-V4.1-Flash Economy`, `DeepSeek-V4-Pro`, `Qwen4-Max`, `Qwen3.8-Max`, `Qwen3.6-Flash`, `GLM-5.4`, `Kimi-K3.1-Pro`, `MiniMax-M2.5`, and `Xing4.1-Preview (Free)`—with native multimodal vision input enabled.
- **Direct USD billing & better-than-official pricing**: Pay via Stripe in USD (no Chinese entity or Alipay needed), enjoy discounts below official list rates, automatic upstream failover, and upstream off-peak pass-through.
- **6 Built-in Agent tools (v0.2.0)**:
  - `sinogate_list_models`: Browse live SinoGate chat, image, and video models
  - `sinogate_generate_image`: Generate images via Seedream 5.5 / Qwen-Image 3.0, or pass `image_url` for reference-image editing
  - `sinogate_generate_video`: Generate text-to-video or image-to-video clips via Seedance 2.0 / 2.5 & Wan 3.0 (auto-polls and returns the MP4 URL)
  - `sinogate_check_video_status`: Check or wait on an in-progress video job
  - `sinogate_get_balance`: Inspect live available balance, voucher balance, and current API key spend/cap
  - `sinogate_compare_models`: Run side-by-side latency & output comparisons across 2–4 Chinese frontier LLMs

## Quick Install

```bash
dsh plugin --profile web add @sinogate/dsh-plugin
```

Or add the official SinoGate plugin index in DSH (**Plugins → Discover → Add Index Source**):

```text
https://sinogate.ai/dsh/index.json
```

## Setup API Key

1. Create an API key at [sinogate.ai/app/keys](https://sinogate.ai/app/keys) (includes `$0.10` welcome credit on sign-up).
2. Open **Settings → Models → SinoGate** in DeepSeek Harness, paste your `sk-sg-...` key, and click **Save** (or set `SINOGATE_API_KEY` in your environment).
3. Select any SinoGate model from the model picker and start coding.

## Docs & Links

- Setup Guide: [https://sinogate.ai/docs/use-cases/deepseek-harness](https://sinogate.ai/docs/use-cases/deepseek-harness)
- Models & Pricing: [https://sinogate.ai/models](https://sinogate.ai/models)
- License: MIT
