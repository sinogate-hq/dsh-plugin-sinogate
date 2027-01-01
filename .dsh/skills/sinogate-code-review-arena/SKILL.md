---
name: sinogate-code-review-arena
description: Multi-model blind code review & architecture audit playbook using SinoGate (sinogate.ai): run DeepSeek, Qwen4-Max, GLM-5.4, and Kimi-K3.1-Pro in parallel on the same local code file or design doc, cross-check findings by severity (P0/P1/P2), and synthesize an actionable fix list.
---

# Multi-Model Cross Code Review Arena

1. **Parallel blind review**: Call `sinogate_compare_models` with:
   - `models`: `"deepseek-v4-1-flash-261214,qwen4-max,glm-5.4,kimi-k3.1-pro"`
   - `file_path`: target workspace file path (reads up to 24KB)
   - `system`: instruct each model to categorize only high-confidence findings into **P0 (security/billing/data loss)**, **P1 (edge-case/concurrency bugs)**, and **P2 (perf/maintainability)**.
2. **Synthesize & verify**: Flag issues spotted by ≥ 2 models as high-confidence must-fixes, verify unique single-model findings against the actual codebase, and present a concise prioritized checklist with latency, token usage, and estimated USD cost.
