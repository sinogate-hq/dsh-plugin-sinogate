---
name: sinogate-short-drama
description: Multi-shot AI short-film & storyboard pipeline using SinoGate (sinogate.ai) in DeepSeek Harness: break down scenes, lock character anchor sheets, fuse multi-reference keyframes, and chain continuous shots via from_last_frame_of with 2x2 QA grids.
---

# Multi-Shot Storyboard & Continuous Short-Film Pipeline

1. **Storyboard & model selection first**: Call `sinogate_list_models` to check live image/video models and pricing. Draft a 3–5 shot plan (framing, motion, lighting, duration, audio) and **explicitly present a recommended video model plus 1–2 alternatives** (e.g., balanced Seedance, realistic/action Kling, or stylized HappyWan with per-second pricing) so the user can choose or approve before rendering. Never silently pick a video model without telling the user.
2. **Lock character anchor**: Use `sinogate_batch_generate_images` to generate 2–4 character sheets (default `dola-seedream-5-5-261028`, or the user's chosen model), pick 1 anchor image, and fuse subsequent keyframes with `sinogate_generate_image(image_urls=["<anchor>", "<scene>"])`.
3. **Render continuous shots (sticky model choice)**: Once the user chooses or approves the image/video models in Step 1, **keep using those exact models by default across all subsequent shots, retries, and iterations in this session without asking again**, unless the user explicitly asks to switch. Render Shot 1 with `sinogate_generate_video(model="<chosen_model>", image_url="<shot1>", resolution="720P")`. For Shot 2+, pass `from_last_frame_of="<prev_mp4_path>"` so the plugin extracts the exact last frame via `ffmpeg` for seamless continuity. For independent shots, submit with `wait: false` and poll together via `sinogate_check_video_status(id="vid_1,vid_2,vid_3")`.
4. **QA & deliver**: Inspect each `*_grid.jpg` 2×2 sheet and embed it inline (`![Shot N](<abs_path>)`) before delivering the local MP4 files. Always state the exact image & video model IDs used in the summary, and suggest an alternative model if the user wants a different look or motion quality.
