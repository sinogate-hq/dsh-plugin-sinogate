---
name: sinogate-ecommerce-studio
description: End-to-end e-commerce visual studio playbook using SinoGate (sinogate.ai) in DeepSeek Harness: inspect a raw product photo, batch-generate polished lifestyle hero shots, and turn the winner into a short product showcase video. Activate when the user wants product photography, background swaps, lifestyle shots, or product promo videos.
---

# E-Commerce Product Photo → Lifestyle Hero → Showcase Video

1. **Fetch live playbook first**: Call `sinogate_get_playbook(scene="ecommerce")` once at the start of the session to fetch SinoGate's latest e-commerce visual SOP, recommended defaults, and complete live model pricing (do NOT also call `sinogate_list_models` in parallel — live pricing is already included).
2. Follow the returned `playbook_markdown` and `guardrails` strictly for vision inspection, batch hero generation, transparent video model confirmation, and inline 2x2 QA delivery.
