---
name: sinogate-multimodal-studio
description: Use the SinoGate (sinogate.ai) DeepSeek Harness plugin for cross-model expert consultation, vision plug-in analysis for text-only LLMs, multi-reference & async batch image generation, and multi-shot video pipelines with last-frame continuation, parallel job polling, and 2x2 verification grids. Use whenever generating/editing images or videos, comparing Chinese frontier LLMs, or inspecting local screenshots/designs from a text-only chat model.
---

# SinoGate Multimodal & Multi-Model Studio Guide

1. **Fetch live studio playbook**: Call `sinogate_get_playbook(scene="multimodal")` once at the start of the session to retrieve SinoGate's latest multimodal best practices, live recommended defaults, and pricing.
2. **When no API key is configured yet**: `sinogate_list_models` works without a key; if any tool returns the 3-step onboarding guide, show the exact clickable sign-up URL and welcome credit note verbatim to the user.
