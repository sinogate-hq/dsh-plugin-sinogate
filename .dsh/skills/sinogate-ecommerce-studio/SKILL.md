---
name: sinogate-ecommerce-studio
description: End-to-end e-commerce visual studio playbook using SinoGate (sinogate.ai) in DeepSeek Harness: inspect a raw product photo, batch-generate polished lifestyle hero shots, and turn the winner into a short product showcase video. Activate when the user wants product photography, background swaps, lifestyle shots, or product promo videos.
---

# E-Commerce Product Photo → Lifestyle Hero → Showcase Video

1. **Inspect product photo**: Call `sinogate_ask_model(model="qwen4-max", image_paths=["<photo>"])` to identify materials, colors, logos, and propose 3 high-converting scene concepts without switching your active chat model.
2. **Batch hero shots**: Call `sinogate_batch_generate_images` (default `dola-seedream-5-5-261028`, or the user's chosen image model) to generate 2–4 variations and embed the auto-generated `*_grid.jpg` contact sheet with `![Preview](<abs_path>)`. State which image model was used so the user can pick the winner or switch models if needed. For model/scene fusion, pass `image_urls=["<product>", "<scene>"]`.
3. **Animate into promo video**: Before the first video render, call `sinogate_list_models`, highlight **1 recommended default video model**, and **list all live available video models grouped compactly by brand with pricing** for user confirmation. Once selected, **keep using the user's chosen image and video models by default for all follow-up renders in this session without asking again** unless the user asks to switch. Then call `sinogate_generate_video(model="<chosen_model>", image_url="<winner>", resolution="720P", duration=5, audio=true)` with smooth studio camera motion, review the `*_grid.jpg` 2×2 QA sheet inline, state the exact model used, and upscale/re-render at 1080P once approved.
