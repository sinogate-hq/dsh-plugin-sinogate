---
name: sinogate-multimodal-studio
description: Use the SinoGate (sinogate.ai) DeepSeek Harness plugin for cross-model expert consultation, vision plug-in analysis for text-only LLMs, multi-reference & async batch image generation, and multi-shot video pipelines with last-frame continuation, parallel job polling, and 2x2 verification grids. Use whenever generating/editing images or videos, comparing Chinese frontier LLMs, or inspecting local screenshots/designs from a text-only chat model.
---

# SinoGate Multimodal & Multi-Model Studio Guide

This Agent Skill is bundled natively with `@sinogate/dsh-plugin` so agents use SinoGate's 8 tools safely, cost-effectively, and with deterministic local verification.

- **When no API key is configured yet**: `sinogate_list_models` works without a key; if any tool returns the 3-step onboarding guide, always show the exact clickable link (`https://sinogate.ai/app/keys?utm_source=dsh`) and the `$0.10` welcome credit note verbatim to the user without omitting the URL.

## 1. Cross-Model Consultation & Vision Plug-In (`sinogate_ask_model`)

- Keep your primary chat on fast, high-cache `deepseek-v4-1-flash-261214` (or text-only `deepseek-v4-pro-ga-260813`) and call `sinogate_ask_model` whenever you need a second opinion or need to **inspect local screenshots, UI designs, PDF renders, or 2x2 video grids**.
- Default to `qwen4-max` (or `glm-5.4` / `kimi-k3.1-pro`) and pass local paths in `image_paths` — the plugin verifies file magic bytes and base64-encodes them automatically.
- For side-by-side benchmarking or cross-model code reviews of a local file, use `sinogate_compare_models` with `system` and `file_path`.

## 2. Image Generation & Batch Exploration (`sinogate_generate_image` / `sinogate_batch_generate_images`)

- **Multi-reference editing**: Pass 2–6 local image paths or HTTPS URLs via `image_urls` in `sinogate_generate_image` (e.g., character sheet + background composition) and refer to them as "Image 1", "Image 2" in the prompt.
- **Batch storyboards & variants**: Use `sinogate_batch_generate_images` (`/v1/images/jobs`) to run 2–8 prompts (or 1 prompt × `count: 2..4`) concurrently. The plugin auto-saves all images and stitches a `*_grid.jpg` contact sheet so you can review and pick the strongest result first.
- **Never run shell `curl` downloads**: The plugin handles 45s downloads with automatic `upstream_url` fallback and magic-byte extension alignment.

## 3. Video Pipelines, Continuation & Verification (`sinogate_generate_video` / `sinogate_check_video_status`)

- **Cost hygiene**: Draft at **480P or 720P** first; only render **1080P / 4K** when explicitly requested (check live rates via `sinogate_list_models` before expensive 4K jobs).
- **Strong style transfer tip**: If you want dramatic visual restyling (e.g., live-action to hand-painted watercolor) with Seedance, restyle the first frame via `sinogate_generate_image` first and then animate it with `image_url`.
- **Multi-shot continuation**: Pass `from_last_frame_of: "<previous-local.mp4>"` to `sinogate_generate_video`. The plugin extracts the exact final frame via `ffmpeg` and anchors the next shot automatically.
- **Parallel rendering**: For 3–5 independent storyboard clips, submit each with `wait: false`, then call `sinogate_check_video_status(id="vid_1,vid_2,vid_3", wait_seconds=120)` to poll and auto-download all finished MP4s concurrently.
- **Single-read QA & inline chat preview**: Inspect the auto-generated `*_grid.jpg` (2x2 contact sheet) to verify motion continuity and style fidelity in one step. Whenever local images or `*_grid.jpg` previews are saved by the plugin, always embed them inline in your final reply using Markdown image syntax `![Preview](<absolute-local-path>)` (with the leading `!`, not a plain `[link](...)`), in addition to attaching the full-resolution image/MP4 via `present files`. Generated local MP4s also integrate cleanly with downstream deterministic timeline editors such as `dsh-timeline-studio-plugin`.
