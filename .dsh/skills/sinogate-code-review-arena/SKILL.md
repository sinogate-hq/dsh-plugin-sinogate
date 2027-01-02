---
name: sinogate-code-review-arena
description: Multi-model blind code review & architecture audit playbook using SinoGate (sinogate.ai): run complementary Chinese frontier LLMs in parallel on the same local code file or design doc, cross-check findings by severity (P0/P1/P2), and synthesize an actionable fix list.
---

# Multi-Model Cross Code Review Arena

1. **Fetch live playbook first**: Call `sinogate_get_playbook(scene="code_review")` once at the start of the session to get SinoGate's live complementary model lineup, live pricing, and P0/P1/P2 cross-review rubric (do NOT also call `sinogate_list_models` in parallel).
2. Follow the returned `playbook_markdown` to run `sinogate_compare_models`, cross-verify findings, and present a prioritized action checklist.
