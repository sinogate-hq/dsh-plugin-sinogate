---
name: sinogate-ecommerce-studio
description: End-to-end e-commerce visual studio playbook using SinoGate (sinogate.ai) in DeepSeek Harness: inspect a raw product photo, batch-generate polished lifestyle hero shots, and turn the winner into a short product showcase video. Activate when the user wants product photography, background swaps, lifestyle shots, or product promo videos.
---

# E-Commerce Product Photo → Lifestyle Hero → Showcase Video

1. **Inspect product photo**: Call `sinogate_ask_model(model="qwen4-max", image_paths=["<photo>"])` to identify materials, colors, logos, and propose 3 high-converting scene concepts without switching your active chat model.
2. **Batch hero shots**: Call `sinogate_batch_generate_images` (prefer `dola-seedream-5-5-261028`) to generate 4 variations and embed the auto-generated `*_grid.jpg` contact sheet with `![Preview](<abs_path>)` so the user can pick the winner. For model/scene fusion, pass `image_urls=["<product>", "<scene>"]`.
3. **Animate into promo video**: Call `sinogate_generate_video(image_url="<winner>", resolution="720P", duration=5, audio=true)` with smooth studio camera motion, review the `*_grid.jpg` 2×2 QA sheet inline, and upscale/re-render at 1080P once approved.
