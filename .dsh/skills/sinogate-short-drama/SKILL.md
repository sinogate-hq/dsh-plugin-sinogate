---
name: sinogate-short-drama
description: Multi-shot AI short-film & storyboard pipeline using SinoGate (sinogate.ai) in DeepSeek Harness: break down scenes, lock character anchor sheets, fuse multi-reference keyframes, and chain continuous shots via from_last_frame_of with 2x2 QA grids.
---

# Multi-Shot Storyboard & Continuous Short-Film Pipeline

1. **Fetch live playbook first**: Call `sinogate_get_playbook(scene="short_drama")` once at the start of the session to fetch SinoGate's latest director SOP, recommended defaults, and complete live brand-grouped model pricing (do NOT also call `sinogate_list_models` in parallel — live pricing is already included).
2. Follow the returned `playbook_markdown` and `guardrails` strictly for storyboard planning, transparent model confirmation, sticky model selection, character locking, last-frame continuation, and inline 2x2 QA delivery.
