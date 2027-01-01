---
name: sinogate-short-drama
description: Multi-shot AI short-film & storyboard pipeline using SinoGate (sinogate.ai) in DeepSeek Harness: break down scenes, lock character anchor sheets, fuse multi-reference keyframes, and chain continuous shots via from_last_frame_of with 2x2 QA grids.
---

# Multi-Shot Storyboard & Continuous Short-Film Pipeline

1. **Storyboard first**: Draft a 3–5 shot plan (framing, motion, lighting, duration, audio) and confirm with the user before rendering.
2. **Lock character anchor**: Use `sinogate_batch_generate_images` to generate 2–4 character sheets, pick 1 anchor image, and fuse subsequent keyframes with `sinogate_generate_image(image_urls=["<anchor>", "<scene>"])`.
3. **Render continuous shots**: Render Shot 1 with `sinogate_generate_video(image_url="<shot1>", resolution="720P")`. For Shot 2+, pass `from_last_frame_of="<prev_mp4_path>"` so the plugin extracts the exact last frame via `ffmpeg` for seamless continuity. For independent shots, submit with `wait: false` and poll together via `sinogate_check_video_status(id="vid_1,vid_2,vid_3")`.
4. **QA & deliver**: Inspect each `*_grid.jpg` 2×2 sheet and embed it inline (`![Shot N](<abs_path>)`) before delivering the local MP4 files.
